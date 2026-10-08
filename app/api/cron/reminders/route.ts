import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { sendAlert } from "@/lib/alert";

// Scheduled job: always run live. Without this, Next.js test-runs the route while
// building the site; it reads request headers, which throws Next's internal
// "dynamic" signal, and our error handler mistook that for a crash and sent an alert.
export const dynamic = "force-dynamic";

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseServiceKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is required");
}
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function GET(request: Request) {
  // Optional: check for a secret to prevent unauthorized access
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    console.warn("Cron secret mismatch or missing.");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 1. Get today's date boundaries in UTC (or local timezone if preferred)
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

    // 2. Fetch sessions happening today
    const { data: sessions, error: sessionsError } = await supabase
      .from("sessions")
      .select("*")
      .gte("session_date", startOfDay)
      .lt("session_date", endOfDay);

    if (sessionsError) throw sessionsError;
    if (!sessions || sessions.length === 0) {
      return NextResponse.json({ message: "No sessions today." }, { status: 200 });
    }

    let emailsSent = 0;

    // 3. For each session, find students in that level and email them
    for (const session of sessions) {
      const level = session.level;
      if (!level) continue;

      const { data: students, error: studentsError } = await supabase
        .from("students")
        .select("email, name")
        .eq("level", level)
        .not("email", "is", null);

      if (studentsError) {
        console.error("Error fetching students for level:", level, studentsError);
        continue;
      }

      if (!students || students.length === 0) continue;

      const sessionTime = new Date(session.session_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const emails = students.map(s => s.email).filter(Boolean) as string[];

      if (emails.length === 0) continue;

      // Group emails in batches of 50 (Resend limit)
      const chunkSize = 50;
      for (let i = 0; i < emails.length; i += chunkSize) {
        const batch = emails.slice(i, i + chunkSize);
        
        const { data, error } = await resend.emails.send({
          from: "CPClub <noreply@cpclub.dev>",
          to: ["noreply@cpclub.dev"], // Send to self
          bcc: batch, // Bcc all students for privacy
          subject: `Reminder: ${session.title} is today!`,
          html: `
            <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #0071BC;">CPClub Session Reminder</h2>
              <p>Hello!</p>
              <p>This is a friendly reminder that you have a session today.</p>
              <div style="background-color: #f4f4f4; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p><strong>Topic:</strong> ${escapeHtml(session.title)}</p>
                <p><strong>Type:</strong> ${escapeHtml(session.session_type)}</p>
                <p><strong>Time:</strong> ${sessionTime}</p>
              </div>
              <p>Make sure to come prepared and on time!</p>
              <p>Best regards,<br/>CPClub Team</p>
              <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 28px 0 14px;" />
              <p style="color: #999; font-size: 12px; line-height: 1.6; margin: 0;">
                You're receiving this because you're a member of the Competitive Programming Club at AAST.
                To stop receiving session reminders, email
                <a href="mailto:cpclub@aast.edu?subject=Unsubscribe%20from%20reminders" style="color: #0071BC;">cpclub@aast.edu</a>.
                <br/>&copy; ${new Date().getFullYear()} Competitive Programming Club &middot; Arab Academy for Science &amp; Technology
              </p>
            </div>
          `
        });

        if (error) {
          console.error("Resend API Error:", error);
          await sendAlert("reminders-send", "Session reminder emails failed to send", `${session.title}: ${error.message}`);
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        emailsSent += batch.length;
      }
    }

    return NextResponse.json({ message: `Successfully sent ${emailsSent} reminders.` }, { status: 200 });
  } catch (error: any) {
    console.error("Reminders cron error:", error);
    await sendAlert("reminders-crash", "Daily session reminders crashed", String(error?.stack || error?.message || error));
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

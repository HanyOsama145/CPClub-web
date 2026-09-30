import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { passedEmail } from "@/lib/registrationEmails";

// Admin-only: email a Level 1/2 applicant who passed the qualification contest
// with the fee and the AAST student portal payment steps.
export async function POST(req: Request) {
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim());
    const { data: { user }, error: authErr } = await anon.auth.getUser(token);
    if (authErr || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!.trim());
    const { data: me } = await db.from("users").select("role").eq("id", user.id).single();
    if (me?.role !== "admin") return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 200) : "";
    const level = String(body.level || "");
    if (!name) return NextResponse.json({ error: "Enter the student's name." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (level !== "1" && level !== "2") return NextResponse.json({ error: "Level must be 1 or 2." }, { status: 400 });

    if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Email service not configured" }, { status: 500 });
    const msg = passedEmail({ name, level });
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "CPClub <notifications@cpclub.dev>",
      to: email,
      replyTo: "cpclub@aast.edu",
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    });
    if (error) return NextResponse.json({ error: "Could not send the email: " + error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}

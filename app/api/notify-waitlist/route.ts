import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

// Emails everyone on the season waitlist that registration is now open.
// Super-admin only. Idempotent: only rows with notified = false are sent, then
// flipped to true, so nobody is emailed twice for the same opening.
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
const anon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function requireSuperAdmin(req: Request): Promise<{ ok: true } | { ok: false; res: NextResponse }> {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) return { ok: false, res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: { user }, error } = await anon.auth.getUser(token);
  if (error || !user) return { ok: false, res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: row } = await admin.from("users").select("is_super_admin").eq("id", user.id).maybeSingle();
  if (!row?.is_super_admin) return { ok: false, res: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { ok: true };
}

// GET → how many people are waiting to be notified.
export async function GET(req: Request) {
  const gate = await requireSuperAdmin(req);
  if (!gate.ok) return gate.res;
  const { count } = await admin
    .from("season_waitlist")
    .select("id", { count: "exact", head: true })
    .eq("notified", false);
  return NextResponse.json({ pending: count ?? 0 });
}

function emailHtml(): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#333;max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:linear-gradient(135deg,#0071BC 0%,#2E3192 100%);color:#fff;padding:32px;border-radius:10px 10px 0 0;text-align:center;">
      <h1 style="margin:0;font-size:26px;">Registration is open 🎉</h1>
    </div>
    <div style="background:#f9f9f9;padding:32px;border:1px solid #e0e0e0;border-top:none;border-radius:0 0 10px 10px;">
      <p>Hi,</p>
      <p>You asked us to let you know when the Competitive Programming Club opened registration for the next season — it's <strong>open now</strong>.</p>
      <p>Pick your level, fill in your details, and we'll take it from there. Spots are limited and reviewed on a rolling basis, so it's worth joining early.</p>
      <center>
        <a href="https://cpclub.dev/join" style="display:inline-block;background:linear-gradient(135deg,#0071BC 0%,#2E3192 100%);color:#fff;padding:14px 32px;text-decoration:none;border-radius:8px;font-weight:600;margin:24px 0;">
          Register now →
        </a>
      </center>
      <p style="margin-top:24px;color:#666;font-size:14px;">See you in the club,<br>The CPClub team</p>
    </div>
    <div style="text-align:center;color:#999;font-size:12px;margin-top:24px;">
      <p>You're receiving this because you signed up to be notified at cpclub.dev.</p>
      <p>© ${new Date().getFullYear()} Competitive Programming Club · AAST Alexandria</p>
    </div>
  </body></html>`;
}

// POST → send the announcement to all un-notified addresses.
export async function POST(req: Request) {
  try {
    const gate = await requireSuperAdmin(req);
    if (!gate.ok) return gate.res;

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) return NextResponse.json({ error: "Email is not configured." }, { status: 500 });

    const { data: rows } = await admin
      .from("season_waitlist")
      .select("id,email")
      .eq("notified", false);

    if (!rows || rows.length === 0) {
      return NextResponse.json({ sent: 0, message: "No one is waiting to be notified." });
    }

    const resend = new Resend(resendApiKey);
    const html = emailHtml();
    const text =
      "Registration is open!\n\nYou asked us to let you know when the Competitive Programming Club opened registration — it's open now.\n\nRegister: https://cpclub.dev/join\n\n— The CPClub team";

    // Resend batch send caps at 100 messages per call.
    const chunk = <T,>(arr: T[], n: number) =>
      Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

    let sent = 0;
    const notifiedIds: string[] = [];
    for (const group of chunk(rows, 100)) {
      const { error } = await resend.batch.send(
        group.map((r) => ({
          from: "CPClub <notifications@cpclub.dev>",
          to: r.email,
          subject: "Registration is now open — CPClub",
          html,
          text,
        }))
      );
      if (!error) {
        sent += group.length;
        notifiedIds.push(...group.map((r) => r.id));
      }
    }

    // Mark the ones we actually sent so they aren't emailed again.
    if (notifiedIds.length > 0) {
      await admin.from("season_waitlist").update({ notified: true }).in("id", notifiedIds);
    }

    return NextResponse.json({ sent });
  } catch {
    return NextResponse.json({ error: "Something went wrong sending the announcement." }, { status: 500 });
  }
}

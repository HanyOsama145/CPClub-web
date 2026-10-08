// Server-only: email the club when something important fails (a registration
// couldn't be saved, the nightly sync crashed, ...), so problems are noticed
// before a student complains. Vercel's logs aren't always available to us.
//
// Recipient: ALERT_EMAIL (Vercel setting), falling back to cpcaast@gmail.com.
// Each alert type is sent at most once an hour per server instance, so a
// recurring failure can't flood the inbox. Never throws.
import { Resend } from "resend";

const lastSent = new Map<string, number>();
const HOUR = 60 * 60 * 1000;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendAlert(key: string, subject: string, details: string): Promise<void> {
  try {
    const now = Date.now();
    if ((lastSent.get(key) ?? 0) > now - HOUR) return;
    lastSent.set(key, now);
    if (!process.env.RESEND_API_KEY) return;
    const to = (process.env.ALERT_EMAIL || "cpcaast@gmail.com").trim();
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "CPClub Alerts <notifications@cpclub.dev>",
      to,
      subject: `[CPClub alert] ${subject}`,
      text: `${subject}\n\n${details}\n\nTime: ${new Date().toISOString()}\nThis alert is sent at most once an hour per type.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6">
        <h2 style="margin:0 0 8px;color:#F85858">${esc(subject)}</h2>
        <pre style="white-space:pre-wrap;background:#f6f6f6;padding:12px;border-radius:8px">${esc(details)}</pre>
        <p style="color:#888;font-size:12px">Time: ${new Date().toISOString()}. Sent at most once an hour per alert type.</p></div>`,
    });
  } catch (e) {
    console.error("sendAlert failed:", e);
  }
}

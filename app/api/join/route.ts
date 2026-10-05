import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { registrationEmail } from "@/lib/registrationEmails";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
// Many students share one public IP on campus WiFi, so this is a loose
// abuse-only cap — the captcha is the real spam gate. 60/min per IP easily
// covers a whole room registering at once without blocking legitimate students.
const RATE_LIMIT = 60;
const RATE_WINDOW = 60_000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(',')[0].trim() || "127.0.0.1";
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }

    // Check if registration is open
    const { data: config } = await supabase.from("site_config").select("*").eq("id", 1).single();
    
    if (!config?.registration_open) {
      return NextResponse.json({ error: "Registration is currently closed" }, { status: 403 });
    }

    const body = await req.json();
    const { name, email, phone, college, year, registration, level, participation, captchaToken } = body;



    // Type + presence validation
    if (!name || !email || !phone || !college || !year || !registration || !level || !participation ||
        typeof name !== "string" || typeof email !== "string" || typeof phone !== "string" ||
        typeof college !== "string" || typeof year !== "string" || typeof registration !== "string" ||
        typeof level !== "string" || typeof participation !== "string") {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // participation must be one of the known values
    if (participation !== "new" && participation !== "returning") {
      return NextResponse.json({ error: "Invalid participation type" }, { status: 400 });
    }

    if (level !== "0" && level !== "1" && level !== "2") {
      return NextResponse.json({ error: "Invalid level" }, { status: 400 });
    }

    // Per-level closing (Admin → Settings). Enforced here too, not just by the
    // disabled button, so an old tab or a crafted request can't get through.
    if (Array.isArray(config.closed_levels) && config.closed_levels.includes(level)) {
      return NextResponse.json({ error: `Registration for Level ${level} is closed.` }, { status: 403 });
    }

    // Length validation
    if (name.length > 200 || email.length > 200 || phone.length > 30 ||
        college.length > 200 || year.length > 50 || registration.length > 50 || level.length > 20) {
      return NextResponse.json({ error: "Input too long" }, { status: 400 });
    }

    // Email format validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    // Validate captcha AFTER basic validation but before expensive operations
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      if (!captchaToken) {
        return NextResponse.json({ error: "Captcha verification required" }, { status: 400 });
      }
      const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `secret=${process.env.TURNSTILE_SECRET_KEY}&response=${captchaToken}`,
      });
      const verifyData = await verifyRes.json();
      if (!verifyData.success) {
        return NextResponse.json({ error: "Captcha verification failed" }, { status: 403 });
      }
    }

    const SHEET_URL = process.env.GOOGLE_SHEET_WEBHOOK;

    if (!SHEET_URL) {
      console.error("GOOGLE_SHEET_WEBHOOK env var not set");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const SHEET_SECRET = process.env.GOOGLE_SHEET_SECRET;

    const data = {
      name: name.slice(0, 200),
      email: email.slice(0, 200),
      phone: phone.slice(0, 30),
      college: college.slice(0, 200),
      year: year.slice(0, 50),
      registration: registration.slice(0, 50),
      level: level.slice(0, 20),
      participation,
    };

    // Send to Google Apps Script webhook with season info
    const sheetResponse = await fetch(SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: SHEET_SECRET,
        season: config.season,
        timestamp: new Date().toISOString(),
        ...data,
      }),
    });

    // Apps Script answers HTTP 200 even when it fails (wrong secret, lock timeout,
    // or a script error page), so only an explicit {"success": true} counts as
    // saved. Anything else is reported as a failure so the student retries
    // instead of being told they're registered when no row was written.
    // The error response stays generic so it doesn't leak sheet details.
    const sheetRaw = await sheetResponse.text();
    let sheetResult: { success?: boolean } | null = null;
    try { sheetResult = JSON.parse(sheetRaw); } catch { /* not JSON: script error page */ }
    if (!sheetResponse.ok || sheetResult?.success !== true) {
      console.error("Google Sheets Webhook Failed", sheetResponse.status, sheetRaw.slice(0, 500));
      return NextResponse.json(
        { error: "We couldn't save your registration. Please try again in a minute." },
        { status: 500 }
      );
    }

    // Confirmation email. The registration is already saved, so a failed email
    // is logged but never turns the submission into an error.
    let emailed = false;
    if (process.env.RESEND_API_KEY) {
      try {
        const msg = registrationEmail({ name: data.name, level: data.level, participation: data.participation });
        const { error: mailErr } = await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: "CPClub <notifications@cpclub.dev>",
          to: data.email,
          replyTo: "cpclub@aast.edu",
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
        });
        if (mailErr) console.error("Join confirmation email failed:", mailErr);
        else emailed = true;
      } catch (e) {
        console.error("Join confirmation email failed:", e);
      }
    }

    return NextResponse.json({ success: true, emailed });
  } catch (error) {
    console.error("Join form error:", error);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}

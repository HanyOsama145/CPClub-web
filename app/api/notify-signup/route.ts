import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Captures an email for the "notify me when registration opens" waitlist.
// Writes with the service role (the table is otherwise locked), validates the
// address, and only accepts same-origin requests to blunt spam.
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Light in-memory rate limit per instance.
const hits = new Map<string, number[]>();

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin") || "";
  const referer = req.headers.get("referer") || "";
  const host = (val: string) => { try { return new URL(val).host; } catch { return ""; } };
  const h = host(origin) || host(referer);
  if (!h) return false;
  return h === "cpclub.dev" || h.endsWith(".cpclub.dev") || h.startsWith("localhost") || h.startsWith("127.0.0.1");
}

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

    // Max 5 submissions / 10 min per rate-limit bucket (coarse, per instance).
    const bucket = req.headers.get("x-forwarded-for") || "anon";
    const now = Date.now();
    const recent = (hits.get(bucket) || []).filter((t) => now - t < 600_000);
    if (recent.length >= 5) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    recent.push(now);
    hits.set(bucket, recent);

    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    // Insert; ignore duplicates so re-submitting the same email is a no-op success.
    const { error } = await admin
      .from("season_waitlist")
      .upsert({ email, source: "join_page" }, { onConflict: "email", ignoreDuplicates: true });

    if (error) return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

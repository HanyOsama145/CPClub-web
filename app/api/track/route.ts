import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

// Records one page view. Privacy-respecting: no IP stored, just a random
// per-browser cookie id, coarse country, path, and referrer.
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora|pinterest|vercel|monitor|preview|headless|lighthouse/i;

// Light in-memory rate limit per visitor id (per instance).
const seen = new Map<string, number>();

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
    // Only accept pings from our own site — blocks off-site/curl count inflation.
    if (!sameOrigin(req)) return NextResponse.json({ ok: true });

    const ua = req.headers.get("user-agent") || "";
    if (BOT.test(ua)) return NextResponse.json({ ok: true }); // ignore crawlers

    const body = await req.json().catch(() => ({}));
    let path = typeof body?.path === "string" ? body.path.slice(0, 300) : "/";
    if (!path.startsWith("/")) path = "/";

    const jar = cookies();
    let vid = jar.get("cpc_vid")?.value;
    const res = NextResponse.json({ ok: true });
    if (!vid) {
      vid = crypto.randomUUID();
      res.cookies.set("cpc_vid", vid, {
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        maxAge: 60 * 60 * 24 * 365,
        path: "/",
      });
    }

    // De-dupe rapid repeats of the same path by the same visitor (10s window).
    const key = `${vid}:${path}`;
    const now = Date.now();
    const last = seen.get(key);
    if (last && now - last < 10_000) return res;
    seen.set(key, now);

    const referrer = (req.headers.get("referer") || "").slice(0, 300) || null;
    const country = req.headers.get("x-vercel-ip-country") || null;

    await admin.from("page_views").insert({ path, referrer, visitor_id: vid, country });
    return res;
  } catch {
    return NextResponse.json({ ok: true }); // never break the page over analytics
  }
}

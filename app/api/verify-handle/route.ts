import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { vjFetchJson, readSignedVjudge, VJudgeBlockedError } from "@/lib/vjudge";
import { vjStatusUrl } from "@/lib/vjudgeShared";

// Proves a student owns a Codeforces / VJudge account:
//   start  -> we record a challenge (a specific problem + timestamp)
//   check  -> the student submits ANYTHING to that problem; we look for a
//             submission by that handle after the challenge started.
// Only this route (service role) can stamp `cf_verified_at` / `vj_verified_at`.

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const CHALLENGE_MINUTES = 15;
const CHALLENGES = {
  codeforces: { label: "Codeforces 4A — Watermelon", url: "https://codeforces.com/problemset/problem/4/A", contestId: 4, index: "A" },
  vjudge: { label: "VJudge CodeForces-4A — Watermelon", url: "https://vjudge.net/problem/CodeForces-4A", oj: "CodeForces", probNum: "4A" },
} as const;
type Platform = keyof typeof CHALLENGES;

const HEADERS = {
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
  referer: "https://vjudge.net/",
};
const HANDLE_RE = /^[A-Za-z0-9_.-]{2,30}$/;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Light per-IP rate limit (in-memory, per instance).
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) { hits.set(ip, { n: 1, reset: now + 60_000 }); return false; }
  h.n++;
  return h.n > 15;
}

async function cfCanonicalHandle(handle: string): Promise<string | null> {
  const r = await fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`);
  const j = await r.json();
  return j?.status === "OK" && j.result?.[0]?.handle ? String(j.result[0].handle) : null;
}

// Best-effort existence check. VJudge frequently rate-limits / blocks requests
// coming from datacenter IPs (like Vercel's), which used to make this return a
// false "no account" for handles that clearly exist. So: try two endpoints with
// a couple of retries, and treat an INCONCLUSIVE result (network/blocked/parse
// error) as "assume it exists" — the submit-a-problem challenge below is the
// real proof of ownership, so a wrong handle simply fails there instead.
// Returns: true = exists or unknown (proceed), false = VJudge said not found.
async function vjHandleExists(handle: string): Promise<boolean> {
  const h = encodeURIComponent(handle);
  const endpoints = [
    `https://vjudge.net/user/solveDetail/${h}`,
    `https://vjudge.net/status/data?draw=1&start=0&length=1&un=${h}`,
  ];
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const url of endpoints) {
      try {
        const r = await fetch(url, { headers: HEADERS });
        if (!r.ok) continue; // blocked/rate-limited — try the next source
        const j = await r.json();
        if (j && typeof j === "object" &&
            ("acRecords" in j || "failRecords" in j || Array.isArray((j as { data?: unknown }).data))) {
          return true; // reached VJudge and got a real user payload
        }
      } catch {
        // HTML challenge page / parse error — inconclusive, try the next source
      }
    }
    if (attempt === 0) await sleep(500);
  }
  // Could not get a definitive answer from VJudge — don't block the student on
  // our server's inability to reach it. The ownership challenge is the real gate.
  return true;
}

async function cfSubmittedSince(handle: string, sinceMs: number): Promise<boolean> {
  const c = CHALLENGES.codeforces;
  const r = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=30`);
  const j = await r.json();
  if (j?.status !== "OK") return false;
  return (j.result as any[]).some(s =>
    s?.problem?.contestId === c.contestId &&
    s?.problem?.index === c.index &&
    Number(s.creationTimeSeconds) * 1000 >= sinceMs - 60_000
  );
}

// `signed` is the Worker-signed status page the student's browser fetched (VJudge
// blocks our server). It's only used if its signature, URL and age check out;
// otherwise we fall back to fetching it ourselves.
async function vjSubmittedSince(handle: string, sinceMs: number, signed?: unknown): Promise<boolean> {
  const c = CHALLENGES.vjudge;
  const url = vjStatusUrl(handle, 30);
  const j = readSignedVjudge(signed, url) ?? (await vjFetchJson(url));
  const rows: any[] = Array.isArray(j?.data) ? j.data : [];
  const probRe = new RegExp(`\\b${c.probNum}\\b`, "i");
  return rows.some(row => {
    const t = Number(row?.time) || 0;
    const ojOk = String(row?.oj ?? "").toLowerCase() === c.oj.toLowerCase();
    const probOk = probRe.test(String(row?.probNum ?? "")) || (!row?.probNum && probRe.test(JSON.stringify(row)));
    return ojOk && probOk && t >= sinceMs - 60_000;
  });
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (limited(ip)) return NextResponse.json({ error: "Too many requests, slow down." }, { status: 429 });

    // Auth — the caller verifies their own account only.
    const auth = request.headers.get("Authorization") || "";
    const token = auth.replace("Bearer ", "").trim();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const anon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { data: { user }, error: authError } = await anon.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const platform = body?.platform as Platform;
    const action = body?.action as "start" | "check";
    if (!(platform in CHALLENGES)) return NextResponse.json({ error: "Unknown platform" }, { status: 400 });
    if (action !== "start" && action !== "check") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    const challenge = CHALLENGES[platform];

    if (action === "start") {
      const raw = String(body?.handle ?? "").trim();
      if (!HANDLE_RE.test(raw)) return NextResponse.json({ error: "That doesn't look like a valid handle." }, { status: 400 });

      let handle = raw;
      if (platform === "codeforces") {
        const canonical = await cfCanonicalHandle(raw);
        if (!canonical) return NextResponse.json({ error: "No Codeforces account with that handle." }, { status: 404 });
        handle = canonical;
      } else if (!(await vjHandleExists(raw))) {
        return NextResponse.json({ error: "No VJudge account with that username." }, { status: 404 });
      }

      const { error } = await admin.from("handle_verifications").upsert(
        { student_id: user.id, platform, handle, problem: challenge.label, started_at: new Date().toISOString() },
        { onConflict: "student_id,platform" }
      );
      if (error) return NextResponse.json({ error: "Could not start verification." }, { status: 500 });
      return NextResponse.json({ ok: true, handle, problem: challenge.label, url: challenge.url, expiresInMin: CHALLENGE_MINUTES });
    }

    // action === "check"
    const { data: row } = await admin.from("handle_verifications")
      .select("handle, started_at").eq("student_id", user.id).eq("platform", platform).maybeSingle();
    if (!row) return NextResponse.json({ error: "Start verification first." }, { status: 400 });

    const startedMs = new Date(row.started_at).getTime();
    if (Date.now() - startedMs > CHALLENGE_MINUTES * 60_000) {
      await admin.from("handle_verifications").delete().eq("student_id", user.id).eq("platform", platform);
      return NextResponse.json({ verified: false, expired: true, message: "That challenge expired — start again." }, { status: 410 });
    }

    let found: boolean;
    try {
      found = platform === "codeforces"
        ? await cfSubmittedSince(row.handle, startedMs)
        : await vjSubmittedSince(row.handle, startedMs, body?.signed);
    } catch (e) {
      // VJudge sometimes blocks our server. Say so, so the student retries
      // (their challenge stays open) instead of seeing a generic error.
      if (e instanceof VJudgeBlockedError) {
        console.error("verify-handle: VJudge blocked the request:", e.message);
        return NextResponse.json({ verified: false, message: "VJudge isn't answering our server right now. Your submission still counts, so wait a minute and press Check again." }, { status: 503 });
      }
      throw e;
    }

    if (!found) {
      return NextResponse.json({ verified: false, message: "No submission found yet. Submit anything to the problem, wait a few seconds, then check again." });
    }

    const patch = platform === "codeforces"
      ? { codeforces_handle: row.handle, cf_verified_at: new Date().toISOString() }
      : { vjudge_handle: row.handle, vj_verified_at: new Date().toISOString() };
    const { error: updErr } = await admin.from("students").update(patch).eq("id", user.id);
    if (updErr) return NextResponse.json({ error: "Verified, but could not save. Try again." }, { status: 500 });
    await admin.from("handle_verifications").delete().eq("student_id", user.id).eq("platform", platform);

    return NextResponse.json({ verified: true, handle: row.handle });
  } catch (err) {
    console.error("verify-handle error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

// Always run live (it reads request headers); stops Next from test-running it at build time.
export const dynamic = "force-dynamic";

const CF_API_KEY = process.env.CODEFORCES_API_KEY?.trim();
const CF_API_SECRET = process.env.CODEFORCES_API_SECRET?.trim();

const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

// Only staff may look up contest metadata — it uses the manager API key and can
// otherwise leak private group contest titles / problem counts to anyone.
async function requireStaff(request: Request): Promise<boolean> {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return false;
  const { data: { user }, error } = await anon.auth.getUser(token);
  if (error || !user) return false;
  const { data: row } = await admin.from("users").select("role").eq("id", user.id).maybeSingle();
  return row?.role === "admin" || row?.role === "coach";
}

function generateCFAuthUrl(methodName: string, params: Record<string, string>): string {
  if (!CF_API_KEY || !CF_API_SECRET) {
    const searchParams = new URLSearchParams(params);
    return `https://codeforces.com/api/${methodName}?${searchParams.toString()}`;
  }

  const time = Math.floor(Date.now() / 1000).toString();
  const rand = Math.floor(Math.random() * 900000 + 100000).toString();

  const allParams: Record<string, string> = {
    ...params,
    apiKey: CF_API_KEY,
    time: time,
  };

  const sortedKeys = Object.keys(allParams).sort();
  const sortedParamsArr = sortedKeys.map(k => `${k}=${encodeURIComponent(allParams[k])}`);
  const queryString = sortedParamsArr.join('&');

  const textToHash = `${rand}/${methodName}?${queryString}#${CF_API_SECRET}`;
  const hash = crypto.createHash('sha512').update(textToHash).digest('hex');
  const apiSig = `${rand}${hash}`;

  return `https://codeforces.com/api/${methodName}?${queryString}&apiSig=${apiSig}`;
}

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 20;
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

export async function GET(request: Request) {
  try {
    const ip = request.headers?.get("x-real-ip") || request.headers?.get("x-forwarded-for")?.split(',')[0].trim() || "127.0.0.1";
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }

    if (!(await requireStaff(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform");
    const contestId = searchParams.get("id");
    const isGroup = searchParams.get("group") === "1"; // private CF group contest

    if (!platform || !contestId) {
      return NextResponse.json({ error: "Missing platform or contest ID" }, { status: 400 });
    }

    if (!/^\d+$/.test(contestId)) {
      return NextResponse.json({ error: "Invalid contest ID format" }, { status: 400 });
    }

    if (platform === "codeforces") {
      const stParams: Record<string, string> = { contestId, from: "1", count: "1" };
      if (isGroup) stParams.asManager = "true"; // manager access for private groups
      const standingsUrl = generateCFAuthUrl("contest.standings", stParams);
      const res = await fetch(standingsUrl);
      const data = await res.json();

      if (data.status === "OK") {
        return NextResponse.json({
          title: data.result.contest.name,
          totalProblems: data.result.problems.length
        });
      } else {
        return NextResponse.json({ error: data.comment || "Failed to fetch CF contest" }, { status: 400 });
      }
    } else if (platform === "vjudge") {
      const vjUrl = `https://vjudge.net/contest/rank/single/${contestId}`;
      const res = await fetch(vjUrl);
      const data = await res.json();

      // Estimate total problems based on the max problem index in submissions
      let totalProblems = 0;
      if (data.submissions && data.submissions.length > 0) {
        let maxIndex = 0;
        for (const sub of data.submissions) {
          const probIndex = sub[1];
          if (probIndex > maxIndex) maxIndex = probIndex;
        }
        totalProblems = maxIndex + 1;
      }

      return NextResponse.json({
        title: data.title || `VJudge Contest ${contestId}`,
        totalProblems: totalProblems
      });
    }

    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  } catch (err: any) {
    console.error("Contest info fetch error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

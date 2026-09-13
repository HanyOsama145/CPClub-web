import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ── Server-only helpers for PvP duels (Codeforces judging). ────────────────

const CF_API_KEY = process.env.CODEFORCES_API_KEY?.trim();
const CF_API_SECRET = process.env.CODEFORCES_API_SECRET?.trim();

export function service(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

/** Verify a Bearer token and return the caller's user id (or null). */
export async function callerId(request: Request): Promise<string | null> {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

function cfAuthUrl(method: string, params: Record<string, string>): string {
  if (!CF_API_KEY || !CF_API_SECRET) {
    return `https://codeforces.com/api/${method}?${new URLSearchParams(params).toString()}`;
  }
  const time = Math.floor(Date.now() / 1000).toString();
  const rand = Math.floor(Math.random() * 900000 + 100000).toString();
  const all: Record<string, string> = { ...params, apiKey: CF_API_KEY, time };
  const qs = Object.keys(all).sort().map((k) => `${k}=${encodeURIComponent(all[k])}`).join("&");
  const hash = crypto.createHash("sha512").update(`${rand}/${method}?${qs}#${CF_API_SECRET}`).digest("hex");
  return `https://codeforces.com/api/${method}?${qs}&apiSig=${rand}${hash}`;
}

async function cf(method: string, params: Record<string, string>): Promise<any> {
  const res = await fetch(cfAuthUrl(method, params));
  return res.json();
}

export const pkey = (contestId: number | string, index: string) => `${contestId}${index}`;

export interface PvpProblem { contestId: number; index: string; rating: number; name: string; }

// ── Problemset cache (refreshed hourly) ────────────────────────────────────
let problemCache: { at: number; problems: PvpProblem[] } | null = null;
async function allRatedProblems(): Promise<PvpProblem[]> {
  if (problemCache && Date.now() - problemCache.at < 60 * 60 * 1000) return problemCache.problems;
  const data = await cf("problemset.problems", {});
  if (data.status !== "OK") throw new Error("Could not load Codeforces problemset");
  const problems: PvpProblem[] = (data.result.problems as any[])
    .filter((p) => typeof p.rating === "number" && typeof p.contestId === "number" && p.index)
    .map((p) => ({ contestId: p.contestId, index: p.index, rating: p.rating, name: p.name }));
  problemCache = { at: Date.now(), problems };
  return problems;
}

/** The set of problem keys a handle has ever solved (verdict OK). */
export async function solvedKeys(handle: string): Promise<Set<string>> {
  const data = await cf("user.status", { handle, from: "1", count: "10000" });
  const set = new Set<string>();
  if (data.status === "OK") {
    for (const s of data.result as any[]) {
      if (s.verdict === "OK" && s.problem?.contestId && s.problem?.index) set.add(pkey(s.problem.contestId, s.problem.index));
    }
  }
  return set;
}

/** Pick N random rated problems in [min,max] that NONE of the excluded sets contain. */
export async function pickProblems(min: number, max: number, n: number, exclude: Set<string>[]): Promise<PvpProblem[]> {
  const banned = new Set<string>();
  for (const s of exclude) for (const k of s) banned.add(k);
  const pool = (await allRatedProblems()).filter(
    (p) => p.rating >= min && p.rating <= max && !banned.has(pkey(p.contestId, p.index))
  );
  // shuffle (Fisher–Yates) and take up to n, preferring distinct contests
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const picked: PvpProblem[] = [];
  const usedContests = new Set<number>();
  for (const p of pool) {
    if (picked.length >= n) break;
    if (usedContests.has(p.contestId)) continue;
    picked.push(p); usedContests.add(p.contestId);
  }
  if (picked.length < n) for (const p of pool) { if (picked.length >= n) break; if (!picked.includes(p)) picked.push(p); }
  return picked;
}

const WRONG = (v: string | undefined) => !!v && v !== "OK" && v !== "TESTING" && v !== "COMPILATION_ERROR" && v !== "SKIPPED";

export interface Score { solved: number; penalty: number; progress: Record<string, { ac_at: string; wrong: number }>; }

/** ICPC-style score for a handle over the match problems, between start and end. */
export async function scoreHandle(handle: string, problems: PvpProblem[], startMs: number, endMs: number): Promise<Score> {
  const keys = new Set(problems.map((p) => pkey(p.contestId, p.index)));
  const data = await cf("user.status", { handle, from: "1", count: "500" });
  // per problem: collect in-window submissions sorted by time
  const subs: Record<string, { t: number; ok: boolean }[]> = {};
  if (data.status === "OK") {
    for (const s of data.result as any[]) {
      const k = s.problem?.contestId && s.problem?.index ? pkey(s.problem.contestId, s.problem.index) : "";
      if (!keys.has(k)) continue;
      const t = Number(s.creationTimeSeconds) * 1000;
      if (t < startMs || t > endMs) continue;
      (subs[k] ||= []).push({ t, ok: s.verdict === "OK", wrong: WRONG(s.verdict) } as any);
    }
  }
  let solved = 0, penalty = 0;
  const progress: Score["progress"] = {};
  for (const k of Object.keys(subs)) {
    const arr = subs[k].sort((a, b) => a.t - b.t);
    let wrong = 0; let acAt: number | null = null;
    for (const s of arr) {
      if (s.ok) { acAt = s.t; break; }
      if ((s as any).wrong) wrong++;
    }
    if (acAt !== null) {
      solved++;
      penalty += Math.floor((acAt - startMs) / 60000) + 20 * wrong;
      progress[k] = { ac_at: new Date(acAt).toISOString(), wrong };
    }
  }
  return { solved, penalty, progress };
}

/** Winner reward. */
export const WIN_POINTS = 25;

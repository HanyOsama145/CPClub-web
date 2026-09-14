// Client-side Codeforces practice logic (CORS-open API, no backend).
// Shared by the Practice tab and the Overview preview so they use ONE cache.

export interface Rec { contestId: number; index: string; name: string; rating: number; tags: string[]; }
export interface PracticeResult { recs: Rec[]; tagCounts: Record<string, number>; target: number; solvedCount: number; }

export const CORE_TAGS = [
  "implementation", "greedy", "math", "dp", "graphs", "data structures",
  "binary search", "two pointers", "strings", "number theory",
  "dfs and similar", "constructive algorithms", "sortings", "brute force",
];
export const prettyTag = (t: string) => t.replace(/\b\w/g, (c) => c.toUpperCase());
const key = (c: number | string, i: string) => `${c}-${i}`;

// Problemset cache (1h) + per-handle computed-result cache (5min).
let PROB_CACHE: { at: number; problems: Rec[] } | null = null;
const RESULT_CACHE = new Map<string, { at: number; data: PracticeResult }>();

async function loadProblemset(): Promise<Rec[]> {
  if (PROB_CACHE && Date.now() - PROB_CACHE.at < 3600_000) return PROB_CACHE.problems;
  const r = await fetch("https://codeforces.com/api/problemset.problems");
  const j = await r.json();
  if (j.status !== "OK") throw new Error("problemset");
  const problems: Rec[] = (j.result.problems as Array<{ contestId?: number; index?: string; name: string; rating?: number; tags: string[] }>)
    .filter((p) => p.contestId && p.index && typeof p.rating === "number")
    .map((p) => ({ contestId: p.contestId!, index: p.index!, name: p.name, rating: p.rating!, tags: p.tags || [] }));
  PROB_CACHE = { at: Date.now(), problems };
  return problems;
}

export async function getPractice(handle: string, cfRating?: number): Promise<PracticeResult> {
  const cacheKey = `${handle}|${cfRating || 0}`;
  const cached = RESULT_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.data;

  const [statusRes, problems] = await Promise.all([
    fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=100000`).then((r) => r.json()),
    loadProblemset(),
  ]);
  if (statusRes.status !== "OK") throw new Error("status");

  const solved = new Set<string>();
  const tagCounts: Record<string, number> = {};
  const solvedRatings: number[] = [];
  for (const s of statusRes.result as Array<{ verdict: string; problem: { contestId?: number; index?: string; rating?: number; tags?: string[] } }>) {
    if (s.verdict !== "OK" || !s.problem?.contestId || !s.problem?.index) continue;
    const k = key(s.problem.contestId, s.problem.index);
    if (solved.has(k)) continue;
    solved.add(k);
    if (typeof s.problem.rating === "number") solvedRatings.push(s.problem.rating);
    for (const t of s.problem.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
  }

  let target = cfRating && cfRating > 0 ? cfRating : 800;
  if ((!cfRating || cfRating <= 0) && solvedRatings.length) {
    const sorted = [...solvedRatings].sort((a, b) => a - b);
    target = sorted[Math.floor(sorted.length * 0.7)] || 800;
  }
  target = Math.max(800, Math.round(target / 100) * 100);

  const weak = new Set([...CORE_TAGS].sort((a, b) => (tagCounts[a] || 0) - (tagCounts[b] || 0)).slice(0, 5));
  const pool = problems.filter((p) => p.rating >= target && p.rating <= target + 200 && !solved.has(key(p.contestId, p.index)));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  pool.sort((a, b) => (b.tags.some((t) => weak.has(t)) ? 1 : 0) - (a.tags.some((t) => weak.has(t)) ? 1 : 0));
  const recs: Rec[] = []; const usedContest = new Set<number>();
  for (const p of pool) { if (recs.length >= 5) break; if (usedContest.has(p.contestId)) continue; recs.push(p); usedContest.add(p.contestId); }
  for (const p of pool) { if (recs.length >= 5) break; if (!recs.includes(p)) recs.push(p); }

  const data: PracticeResult = { recs, tagCounts, target, solvedCount: solved.size };
  RESULT_CACHE.set(cacheKey, { at: Date.now(), data });
  return data;
}

/** Weakest core tag the student has touched least (for the preview headline). */
export function weakestTag(tagCounts: Record<string, number>): string {
  return [...CORE_TAGS].sort((a, b) => (tagCounts[a] || 0) - (tagCounts[b] || 0))[0];
}

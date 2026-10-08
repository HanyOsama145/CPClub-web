// VJudge helpers shared by the browser and the server. No secrets here.
//
// VJudge's bot check blocks requests that come from servers (Vercel, Google,
// even a Cloudflare Worker called by a server), but lets through requests that
// start in a real person's browser. So the student's browser asks the club's
// Worker to fetch VJudge, the Worker signs the answer (HMAC with a secret only
// the Worker and our server know), and the browser hands that signed answer to
// our API. The server checks the signature, so the data can't be faked.

export const VJUDGE_WORKER_URL = "https://vjudge-proxy.hanyosama13-com.workers.dev";

/** A student's recent submissions. Built the same way on both sides so the URLs match exactly. */
export const vjStatusUrl = (handle: string, length = 30) =>
  `https://vjudge.net/status/data?draw=1&start=0&length=${length}&un=${encodeURIComponent(handle)}`;

/** Everything a user has solved on VJudge, grouped by judge ({ acRecords: { CodeForces: [...], ... } }). */
export const vjSolveDetailUrl = (handle: string) => `https://vjudge.net/user/solveDetail/${encodeURIComponent(handle)}`;

/** A contest's ranking (participants and accepted submissions). */
export const vjRankUrl = (contestId: string | number) => `https://vjudge.net/contest/rank/single/${contestId}`;

/** What the Worker returns: the VJudge response plus a signature over it. */
export type SignedVjudge = { url: string; status: number; ts: number; body: string; sig: string };

/** Browser only: ask the Worker for a signed copy of a VJudge page. Returns null on any failure. */
export async function fetchSignedVjudge(url: string): Promise<SignedVjudge | null> {
  try {
    const r = await fetch(`${VJUDGE_WORKER_URL}?action=vjudge&url=${encodeURIComponent(url)}`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.sig === "string" && typeof j.body === "string" ? (j as SignedVjudge) : null;
  } catch {
    return null;
  }
}

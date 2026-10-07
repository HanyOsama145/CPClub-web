// Shared VJudge access for server routes.
// VJudge sits behind Cloudflare and often challenges requests from datacenter
// IPs (like Vercel's) with an HTML page instead of JSON. Sending browser-like
// headers helps, and when it still happens we throw VJudgeBlockedError so callers
// can tell "VJudge blocked us" apart from "no data".

export const VJUDGE_HEADERS: Record<string, string> = {
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
  referer: "https://vjudge.net/",
};

export class VJudgeBlockedError extends Error {
  constructor(public status: number, snippet: string) {
    super(`VJudge did not return data (HTTP ${status}): ${snippet}`);
    this.name = "VJudgeBlockedError";
  }
}

/** GET a VJudge JSON endpoint. Retries once on a block or network error. */
export async function vjFetchJson(url: string): Promise<any> {
  let last: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: VJUDGE_HEADERS, cache: "no-store" });
      const text = await r.text();
      try {
        return JSON.parse(text);
      } catch {
        last = new VJudgeBlockedError(r.status, text.replace(/\s+/g, " ").slice(0, 120));
      }
    } catch (e) {
      last = e;
    }
    if (attempt === 0) await new Promise((res) => setTimeout(res, 600));
  }
  throw last;
}

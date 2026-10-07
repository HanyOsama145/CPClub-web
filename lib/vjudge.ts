// Shared VJudge access for server routes.
//
// VJudge sits behind Cloudflare and blocks requests from Vercel's servers
// (it returns an HTML challenge page instead of JSON). So we fetch VJudge
// through the club's Google Apps Script (GOOGLE_SHEET_WEBHOOK), which runs on
// Google's servers. The script's doGet() only fetches allow-listed VJudge
// URLs and needs the shared secret. Requests go to doGet, never doPost, so an
// older script without the proxy just refuses them and can't write a sheet row.
// If the proxy isn't available we try VJudge directly as a fallback.

const PROXY_URL = process.env.VJUDGE_PROXY_URL || process.env.GOOGLE_SHEET_WEBHOOK;
const PROXY_SECRET = process.env.VJUDGE_PROXY_SECRET || process.env.GOOGLE_SHEET_SECRET;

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

const squash = (s: string) => s.replace(/\s+/g, " ").slice(0, 120);

async function viaProxy(url: string): Promise<any> {
  const q = new URLSearchParams({ action: "vjudge", secret: PROXY_SECRET!, url });
  const r = await fetch(`${PROXY_URL}?${q}`, { cache: "no-store" });
  const text = await r.text();
  let wrap: { status?: number; body?: string; error?: string } | null = null;
  try { wrap = JSON.parse(text); } catch { /* script without doGet returns an HTML error page */ }
  if (!wrap || typeof wrap.body !== "string") {
    throw new VJudgeBlockedError(r.status, "proxy: " + (wrap?.error || squash(text)));
  }
  try {
    return JSON.parse(wrap.body);
  } catch {
    throw new VJudgeBlockedError(wrap.status ?? 0, "via proxy: " + squash(wrap.body));
  }
}

async function direct(url: string): Promise<any> {
  const r = await fetch(url, { headers: VJUDGE_HEADERS, cache: "no-store" });
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new VJudgeBlockedError(r.status, squash(text));
  }
}

/** GET a VJudge JSON endpoint: through the Apps Script proxy first, then directly. */
export async function vjFetchJson(url: string): Promise<any> {
  let last: unknown = null;
  if (PROXY_URL && PROXY_SECRET) {
    try {
      return await viaProxy(url);
    } catch (e) {
      last = e;
      console.warn("VJudge proxy failed, trying direct:", e instanceof Error ? e.message : e);
    }
  }
  try {
    return await direct(url);
  } catch (e) {
    throw last instanceof VJudgeBlockedError ? last : e;
  }
}

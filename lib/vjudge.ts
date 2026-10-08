// Shared VJudge access for server routes.
//
// VJudge sits behind Cloudflare and blocks requests from datacenter servers
// (Vercel's and Google's both get a "Just a moment..." challenge). So we fetch
// VJudge through the club's Cloudflare Worker ("vjudge-proxy"), which runs
// inside Cloudflare's network and gets real data. The Worker only fetches
// allow-listed VJudge status/ranking URLs and requires the shared secret (the
// same value as GOOGLE_SHEET_SECRET). If the Worker is unavailable we try
// VJudge directly as a fallback.

import crypto from "crypto";
import { VJUDGE_WORKER_URL } from "./vjudgeShared";

const PROXY_URL = (process.env.VJUDGE_PROXY_URL || VJUDGE_WORKER_URL).trim();
// Trimmed: a stray space or newline pasted into the Vercel setting would
// otherwise make every request "Unauthorized".
const PROXY_SECRET = (process.env.VJUDGE_PROXY_SECRET || process.env.GOOGLE_SHEET_SECRET || "").trim() || undefined;

/** For the admin check page: what the server sees, without revealing the secret. */
export async function diagnoseVjudge() {
  const source = process.env.VJUDGE_PROXY_SECRET ? "VJUDGE_PROXY_SECRET" : process.env.GOOGLE_SHEET_SECRET ? "GOOGLE_SHEET_SECRET (fallback)" : "none";
  const raw = process.env.VJUDGE_PROXY_SECRET || process.env.GOOGLE_SHEET_SECRET || "";
  const sample = "https://vjudge.net/contest/rank/single/856365";
  const attempt = async (fn: () => Promise<any>) => {
    try { const j = await fn(); return { ok: true, title: j?.title ?? null }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  };
  return {
    proxyUrl: PROXY_URL,
    secretSource: source,
    secretLength: raw.length,
    secretHadExtraSpaces: raw.length !== raw.trim().length,
    secretStartsWith: PROXY_SECRET ? PROXY_SECRET.slice(0, 4) + "…" : null,
    viaWorker: await attempt(() => viaProxy(sample)),
    direct: await attempt(() => direct(sample)),
  };
}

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

/**
 * Check a signed VJudge answer that the student's browser got from the Worker.
 * Returns the parsed VJudge JSON, or null if the signature, URL or age is wrong
 * (never trust it then). Throws VJudgeBlockedError if VJudge itself refused.
 */
export function readSignedVjudge(signed: unknown, expectedUrl: string, maxAgeMs = 10 * 60_000): any | null {
  if (!PROXY_SECRET || !signed || typeof signed !== "object") return null;
  const { url, status, ts, body, sig } = signed as Record<string, unknown>;
  if (url !== expectedUrl || typeof body !== "string" || typeof sig !== "string" || typeof ts !== "number" || typeof status !== "number") return null;
  if (Math.abs(Date.now() - ts) > maxAgeMs) return null;
  const want = crypto.createHmac("sha256", PROXY_SECRET).update(`${url}\n${ts}\n${status}\n${body}`).digest("hex");
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try {
    return JSON.parse(body);
  } catch {
    throw new VJudgeBlockedError(status, "signed: " + squash(body));
  }
}

/** GET a VJudge JSON endpoint: through the Worker first, then directly. */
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

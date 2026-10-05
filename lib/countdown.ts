// ─────────────────────────────────────────────────────────────
// Launch countdown gate — full control lives here.
//
// • enabled      → turn the whole gate on/off (set to false to open the site)
// • targetISO    → the exact moment the site unlocks (ISO 8601 WITH timezone)
// • unlockSecret → visit  https://cpclub.dev/?unlock=<secret>  once to bypass
//                  the gate on your device (saved locally so you stay in).
//
// Any of these can also be overridden with env vars on Vercel WITHOUT editing
// code (NEXT_PUBLIC_COUNTDOWN_ENABLED / _TARGET / _SECRET), then redeploy.
// Egypt is UTC+3 in September (DST), so "+03:00" below = local Cairo time.
// ─────────────────────────────────────────────────────────────
export const COUNTDOWN = {
  // The site launched, so the gate is switched off here regardless of the env var.
  // For a future launch, set this back to:
  //   (process.env.NEXT_PUBLIC_COUNTDOWN_ENABLED ?? "true") !== "false"
  enabled: false,
  targetISO: process.env.NEXT_PUBLIC_COUNTDOWN_TARGET || "2026-09-30T16:00:00+03:00",
  unlockSecret: process.env.NEXT_PUBLIC_COUNTDOWN_SECRET || "cpc-preview-2026",
};

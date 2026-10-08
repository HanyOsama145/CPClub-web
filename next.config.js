/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production';

// script-src: dev needs 'unsafe-eval' for React Fast Refresh (HMR). In
// production we drop plain 'unsafe-eval' (no arbitrary JS eval) and allow only
// 'wasm-unsafe-eval', which Cloudflare Turnstile's WebAssembly needs.
// 'unsafe-inline' stays because Next injects inline hydration scripts; removing
// it safely would require a per-request nonce.
const scriptSrc = isDev
  ? "'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com"
  : "'self' 'unsafe-inline' 'wasm-unsafe-eval' https://challenges.cloudflare.com";

const csp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  // vjudge-proxy: the club's Cloudflare Worker the browser uses to reach VJudge (lib/vjudgeShared.ts).
  "connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://codeforces.com https://kontests.net https://vjudge-proxy.hanyosama13-com.workers.dev",
  "frame-src 'self' https://challenges.cloudflare.com",
  "font-src 'self' https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ') + ';';

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Content-Security-Policy', value: csp },
];

const nextConfig = {
  reactStrictMode: true,
  // F-05: don't advertise the framework via the X-Powered-By header.
  poweredByHeader: false,
  // Strip all console.* from the production bundle at build time so no debug
  // output (or logged data) ever reaches a visitor's browser console. We keep
  // console.error only so genuine crash reporting in error boundaries survives.
  compiler: {
    removeConsole: isDev ? false : { exclude: ['error'] },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      // F-01: keep private/auth areas out of search indexes without relying on
      // robots.txt to enumerate them. Access control is still enforced by
      // middleware + Supabase RLS; this only stops indexing.
      {
        source: '/dashboard/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        source: '/signin',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        source: '/reset-password',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};
module.exports = nextConfig;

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
  "connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://codeforces.com https://kontests.net",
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

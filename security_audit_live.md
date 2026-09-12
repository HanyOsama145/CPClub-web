# CPClub.dev — Live Security Assessment

**Target:** https://www.cpclub.dev + Supabase backend (`amkosdjjshardvmsqnxk`)
**Date:** 2026-09-12
**Type:** Authorized black-box + authenticated grey-box testing (non-destructive)
**Assessor:** Claude (on behalf of the site owner)

---

## Executive summary

The application is in **good security shape**. Transport, security headers, API
authorization, and database Row-Level Security (RLS) are all correctly enforced,
PII is protected, and no server secrets leak to the client.

Authenticated privilege-escalation testing uncovered **two real vulnerabilities**,
both **now fixed** (database triggers, applied live) and **re-verified** — including
an independent verification run by the site owner from the browser console.

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | High | Student could escalate their own `role` to `admin` and edit `points`/`level` | **Fixed & verified** |
| 2 | High | Coach/admin could set their own `is_super_admin = true` | **Fixed & verified** |
| — | Low | Leaked-password protection disabled (Supabase Auth) | Owner action required |

---

## 1. Transport & security headers — PASS

- HTTPS enforced; `cpclub.dev → www.cpclub.dev` (canonical 307). HSTS with
  `includeSubDomains; preload`.
- Response headers present and correct:
  - `Content-Security-Policy` (no `unsafe-eval` in prod; `object-src 'none'`,
    `base-uri 'self'`, `form-action 'self'`)
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
- `X-Powered-By` removed (no framework fingerprint).
- *(The plain-HTTP redirect to `tedata.net` observed from the owner's network is
  ISP port-80 interception, not a site issue.)*

## 2. API authorization — PASS

All 15 API routes were probed unauthenticated; every protected endpoint rejected
the request:

| Endpoint | Unauthenticated result |
|---|---|
| `events`, `notify-waitlist`, `sync-student`, `email/assign`, `cron/reminders`, `sync-stats` | **401** |
| `contest-info` | **403** (staff-only — hardened this session) |
| `join`, `contact` | captcha + rate-limit |
| `notify-signup`, `track` | same-origin + rate-limit, no PII |

- `sync-student` enforces object-level authorization (a caller may only sync their
  own `studentId` unless they are an admin) — no IDOR.
- The service-role key is used only inside server routes; no `NEXT_PUBLIC_` secret
  leaks; no hardcoded keys in the repo.

## 3. Data exposure / RLS — PASS

Tested directly against the Supabase REST API with the **public anon key**:

| Table / view | Anon read | Anon write |
|---|---|---|
| `users` (email/phone/bio) | 0 rows | — |
| `students` | `[]` | — |
| `tasks` | 0 rows | — |
| `page_views`, `season_waitlist`, `student_memberships`, `student_achievements`, `student_stats` | permission denied | — |
| `leaderboard` view | permission denied (anon) | — |
| `season_waitlist`, `tasks` (INSERT) | — | **401** |

No PII, analytics, or waitlist emails are reachable without authentication.
The `leaderboard` view (flagged "SECURITY DEFINER" by the linter) exposes only safe
columns (name, handles, points, level, photo) for current-season members — intentional.

## 4. Secret leakage / exposed files — PASS

- `/.env`, `/.env.local`, `/.git/config`, `/package.json`, `/next.config.js`,
  `/.vercel` → all **404**.
- No `service_role` JWT or `RESEND` / `CODEFORCES` / `GOOGLE_SHEET` secrets in the
  HTML or sampled JS bundle. Only the anon key is present (public by design).

## 5. Info disclosure — PASS

- 404 responses reveal no stack traces. `robots.txt` does not enumerate private
  paths. Dashboard/auth pages carry `X-Robots-Tag: noindex`.

---

## 6. Privilege escalation (authenticated) — 2 findings, FIXED

Simulated a logged-in **student** and a logged-in **coach** against the live
database (identical RLS + triggers the app enforces).

### Finding 1 — Student → admin / rating manipulation (High)

**Before:** the `students` table's "update own profile" policy had no column
restriction and there was no immutability trigger, so a student could run:

```
UPDATE students SET role='admin', points=99999, level='Level 2' WHERE id = <self>;
-- role->admin: 1 row, points->9999: 1 row   (SUCCEEDED)
```

Impact: student could show themselves the admin UI, fake their Codeforces rating,
self-trigger Climber badges, and top the leaderboard.

**Fix:** `BEFORE UPDATE` trigger `students_guard_protected` — for non-admin callers
it freezes `role`, `points`, `level`, `registration_number`, and the verification
timestamps, and resets handle verification if a handle changes. The server sync
(service_role) and admins are unaffected.

**Verified after fix** (as the student, attack rolled back):
```
BEFORE  role=student points=0 level=Level 0
AFTER   role=student points=0 level=Level 0   ← attack ignored
NAME edit still works                          ← normal editing intact
```
Server sync (service_role) can still update `points`; admins can still manage
students — both confirmed.

**Owner-verified** from the browser console on production, logged in as a real
student (`hanyabouelella20@gmail.com`): PATCH `role=admin, points=99999` returned
`200` but the read-back stayed `{role:'student', points:0, level:'Level 0'}`.

### Finding 2 — Coach → super-admin (High)

**Before:** the `users.prevent_role_update` trigger protected only `role`, so a
coach could run `UPDATE users SET is_super_admin=true WHERE id=<self>` and gain
super-admin (analytics, events endpoint, waitlist emails).

**Fix:** extended `enforce_role_immutability()` to also freeze `is_super_admin`
for signed-in users (service_role and direct DB admin can still set it).

**Verified after fix** (as the coach): `role=coach, is_super_admin=false` — unchanged.

### Confirmed NOT vulnerable
- Self-awarding badges (`student_achievements` INSERT) → permission denied
- `admin_analytics()` RPC as a student → `forbidden`
- Editing `site_config` as a student → 0 rows
- Reading other students / staff rows → 0 rows (own row only)

---

## Recommendations (hardening)

1. **Enable Leaked-Password Protection** — Supabase → Authentication → Policies
   (blocks compromised passwords via HaveIBeenPwned). *Owner action.*
2. CSP still allows `'unsafe-inline'` for scripts (Next.js hydration requirement
   without per-request nonces). Residual, low risk; nonce-based CSP is a future step.
3. API rate limits are in-memory per serverless instance (reset on cold start).
   Fine for now; a shared store (e.g. Upstash Redis) would strengthen abuse control.
4. The launch **countdown gate is a client-side cover, not a security control** —
   bypassing it only reveals public marketing pages; the dashboard still requires
   login and RLS still applies.

---

## Notes

- The two escalation fixes are **database triggers applied directly to production**
  — they are live now and do **not** require a code deploy.
- All escalation tests were run inside transactions that were rolled back; no test
  data persisted.

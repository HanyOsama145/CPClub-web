# CPC · AAST Abu Qir

Next.js + Tailwind site for the Competitive Programming Club at the Arab Academy for Science & Technology, Abu Qir branch.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Stack

- Next.js 14 (App Router)
- Tailwind CSS 3
- TypeScript
- Rubik + DM Mono (Google Fonts via `next/font`)

## Structure

- `app/` — routes: `/`, `/events`, `/team`, `/join`, `/contact`
- `components/` — `Nav`, `Footer`, `Logo`, `JoinForm`, `ContactForm`
- Brand tokens live in `tailwind.config.ts`

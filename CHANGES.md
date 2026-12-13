# PiGigs — change list (local only, awaiting Mwila approval)

**Nothing has been pushed to GitHub, Vercel, or Netlify.**

## What was built

New local app at `/workspace/pigigs` for **Pi Next Hackathon 2026**.

### Stack
- Next.js 16.5 + TypeScript + Tailwind CSS v4
- Vitest (19 tests, all passing)
- Persistence: Netlify Blobs (@netlify/blobs, store "pigigs-data", strong consistency) on Netlify; JSON file fallback under /tmp/pigigs-data locally and in tests (seeded demo gigs)
- Pi SDK v2.0 client + Platform API approve/complete server routes
- Sandbox Demo Mode when `PI_API_KEY` is absent (desktop-judge friendly)

### Features
1. Browse / search / filter micro-gigs (Design, Local Errands, Translation, Reviews, Tech Quick-Fixes)
2. Post a gig → Pi payment escrow (U2A) via `Pi.createPayment` + `/api/pi/approve` + `/api/pi/complete`
3. Claim → submit proof → release π payout + reputation/badges
4. Daily Pioneer Check-In streak
5. Shareable gig links
6. Pi Mainnet Readiness checklist tab
7. Distinct violet/white/gold consumer mobile UI (not OrbitPay / not Kwacha Check)

### Verification
- `npm test` → **19/19 passed**
- `npm run build` → **success** (0 TS errors)
- Screenshots:
  - `docs/desktop-preview.png` (1280×800)
  - `docs/mobile-preview.png` (390×844)

### Files of note
- `README.md` — architecture, Pi Console setup, local run
- `.env.example` — `PI_API_KEY`, sandbox flags (no secrets committed)
- `netlify.toml` — ready for later Netlify deploy (not deployed)
- `src/hooks/usePi.ts` — SDK load + auth + payment
- `src/lib/pi.ts` — server approve/complete
- `src/lib/store.ts` — marketplace persistence
- `tests/*` — store, Pi helpers, API routes

## What Mwila still needs to do before submit
1. Register at https://developers.minepi.com/hackathon/register
2. Open **develop.pi** in Pi Browser → register app **PiGigs** → set sandbox/prod URLs → copy Server API Key
3. Approve this change list → then we can push to GitHub + deploy Netlify (free) + set `PI_API_KEY`
4. Complete Mainnet listing / SoloHost requirements and submit by **6 Jan 2027 09:59 CAT**

## Explicitly NOT done (per standing rules)
- No GitHub push
- No Netlify/Vercel deploy
- No secrets committed
- No spend

## Fix: /api/gigs and /api/streak hang on Netlify (awaiting Mwila approval, not pushed)

**Root cause:** Next.js patches globalThis.fetch inside route handlers. @netlify/blobs captured that patched fetch, and its requests to Netlify Blobs never settled, so readState() hung until the 30s function limit (pages that never touch state kept returning 200). Reproduced locally against the real Blobs API with the previous code (requests hung >25s); reproduced as fixed with the new code (0.5-2s). The Netlify Next.js runtime avoids the same problem by stashing the original fetch under Symbol.for("nf-not-patched-fetch").

**Fix (src/lib/storage.ts):** Blobs now uses the unpatched fetch; each Blobs call has a 3s hard deadline with request abort; a 15s circuit breaker serves from in-memory/\/tmp fallback if Blobs ever stalls, then returns to Blobs automatically. Tests expanded (tests/storage.test.ts, 24 tests total).

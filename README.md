# PiGigs

**Micro-tasks & local services marketplace paid in π** — built for the [Pi Next Hackathon 2026](https://developers.minepi.com/hackathon/register).

Bright, mobile-first consumer UI (warm violet + crisp white + gold accents) with real **Pi SDK v2.0** auth & payments, a daily Pioneer retention loop, and a clearly labeled **Sandbox Demo Mode** so judges can test end-to-end on desktop without Pi Browser.

## Hackathon fit

| Item | Detail |
|------|--------|
| Deadline | 5 Jan 2027, 23:59 PST (6 Jan 2027 ~09:59 CAT) |
| Prize pool | 200,000 USDT (Judges' Pick 50K + Community Engagement 150K) |
| Submit | Up to 3 Mainnet Pi apps / SoloHost apps |
| Focus | Real utility + **retention / engagement** (Community Awards) |

PiGigs is designed around daily check-ins, claim → prove → payout loops, shareable gig links, and solver reputation — the behaviors Pi Next's community prize explicitly rewards.

## Features

1. **Pi SDK v2.0** — loads `https://sdk.minepi.com/pi-sdk.js`, `Pi.init({ version: "2.0", sandbox })`, `Pi.authenticate(['username','payments'], …)`, `Pi.createPayment`.
2. **Server payment routes**
   - `POST /api/pi/approve` → Pi Platform `POST /v2/payments/{id}/approve` (or Sandbox Demo Mode)
   - `POST /api/pi/complete` → Pi Platform `POST /v2/payments/{id}/complete` + marks gig **funded**
3. **Marketplace** — browse/filter/search, post & fund gig in π, claim, submit proof, release payout
4. **Retention loop** — Daily Pioneer Check-In streak, badge ladder, 1-tap shareable gig link
5. **Pi Mainnet Readiness** tab — SDK / Pi Browser / auth / payment webhook status + Developer Console steps

## Local run

```bash
cd pigigs
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000

Without `PI_API_KEY`, the app runs in **Sandbox Demo Mode** (banner on every screen). Sign in creates a demo Pioneer; funding a gig simulates approve → complete and marks the gig funded.

### Scripts

```bash
npm test        # Vitest unit + API route tests
npm run build   # Production build
npm run dev     # Local Next.js server
```

## Architecture

```
src/
  app/                 # Next.js App Router pages + API routes
  components/          # Mobile-first UI
  hooks/usePi.ts       # Pi SDK loader + auth/payment helpers
  lib/
    store.ts           # marketplace state logic (async)
    storage.ts         # Netlify Blobs (unpatched fetch, 3s deadline, circuit-breaker fallback); JSON file locally (/tmp/pigigs-data)
    pi.ts              # Server-side Pi Platform approve/complete
    seed.ts            # Realistic starter gigs
    types.ts
```

**Payment flow (U2A gig funding)**

1. Frontend `Pi.createPayment({ amount, memo, metadata: { gigId } })`
2. `onReadyForServerApproval` → `POST /api/pi/approve`
3. User signs in Pi Wallet (or sandbox simulation)
4. `onReadyForServerCompletion` → `POST /api/pi/complete` with `txid`
5. Server marks payment completed and sets gig status to `funded`

## Pi Developer Web Console setup (Mwila)

1. Open **develop.pi** inside **Pi Browser**
2. Register app **PiGigs**
3. Set **Sandbox URL** (e.g. local tunnel or Netlify preview) and **Production URL**
4. Copy **Server API Key** into hosting env as `PI_API_KEY` (server-only)
5. Request scopes: `username`, `payments`
6. Host on Netlify or SoloHost and complete **Mainnet Listing Requirements**
7. Register for Pi Next at https://developers.minepi.com/hackathon/register (each teammate)

### Mainnet Listing Requirements (app-side checklist)

- App registered on Developer Portal
- Uses **Pi Authentication**
- Uses **Pi Payments** (U2A funding implemented; A2U solver payout can be added with funded app wallet)
- Hosted publicly (Netlify / SoloHost)
- No secrets in client bundles

## Env

See `.env.example`. Never commit real `PI_API_KEY` values.

## Visual identity

Distinct from OrbitPay (dark indigo) and Kwacha Check (dark amber):

- Canvas `#FAF9FC`
- Royal violet `#5B21B6` / `#7C3AED`
- Warm gold `#F59E0B`
- Bottom mobile nav, rounded cards, tactile type

## Status

Local-only build. **Do not push to GitHub / Netlify until Mwila approves the change list.**

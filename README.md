# Brand Wrapped

A 2026 year-in-review for brands and advertisers on Meta. You connect an ad account, a Facebook Page and an Instagram professional account through Facebook Login for Business, and get back:

- **Ads:** total spend and what it bought, a monthly cost-per-result trend, your top 5 ads and the 5 biggest money-wasters, the creative styles, hooks, ages and placements that won, and a 2027 budget plan (scale, stop, test next).
- **Organic:** top Facebook and Instagram posts, reach and engagement, posting habits, and which content worked.
- **Both:** paid vs organic, a roast-and-toast recap, a "marketing persona", a public share page and a PNG share card.

There is a full **demo mode** with three fictional brands: Café Lumière (a café in Lyon), Dewdrop Skin (a DTC skincare brand in Austin) and Ironclad Studio (a fitness studio in Manchester). Each has a year of campaigns, ad sets, ads with copy and generated creatives, daily insights, audience breakdowns, and Facebook/Instagram posts.

## Demo

Video walkthrough (demo data only): [docs/demo/brand-wrapped-demo.mp4](docs/demo/brand-wrapped-demo.mp4)

| | |
|---|---|
| ![Home](docs/screenshots/01-desktop-light-home.png) | ![Spend story](docs/screenshots/02-desktop-light-story-spend.png) |
| ![Money-wasters](docs/screenshots/12-desktop-dark-story-waste.png) | ![Dashboard](docs/screenshots/04-desktop-light-dashboard-overview.png) |
| ![2027 plan](docs/screenshots/13-desktop-dark-story-plan.png) | ![Share page](docs/screenshots/08-desktop-light-share-page.png) |

More screenshots are in [docs/screenshots](docs/screenshots), and share cards are in [docs/cards](docs/cards).

## Stack

- React 19 + Vite 8, Fraunces + Inter, light and dark mode
- Netlify Server (Node 24) running a Hono API at `/api/*` (`netlify/server/index.ts` → `server/app.ts`)
- Netlify Database (Postgres) for encrypted tokens, sessions, synced wraps, shares, AI runs and deletion requests (`netlify/database/migrations`)
- Netlify AI Gateway with `gpt-4.1-mini`, which is **off by default** (`AI_MODE=mock`)
- Share cards: SVG built in `shared/share.ts`, rendered to PNG with `@resvg/resvg-wasm` and embedded OFL fonts

## How it works

`shared/types.ts` defines one `Dataset` shape. Demo data (`shared/demo.ts`) and synced Meta data (`server/meta/sync.ts`) both produce it. `shared/digest.ts` computes every number in plain code. `shared/recap.ts` builds the 2027 plan numbers and the mock copy. With `AI_MODE=live`, `server/ai.ts` replaces only the words, never the numbers.

## Run locally

```bash
npm install
npm test               # vitest: digest, crypto, Meta client/sync (mocked fetch), API with a local Postgres
npm run build          # tsc + vite build
npm run serve:local    # dist + API + throwaway local Postgres on http://127.0.0.1:8888 (AI forced to mock)
npx playwright install chromium && npm run test:e2e
```

`netlify dev` also works (it proxies non-API requests to Vite on :5173).

## Environment

See `.env.example`. Without `META_APP_ID`, `META_APP_SECRET` and `TOKEN_ENC_KEY`, the app runs in demo-only mode and the Connect page explains why.

## Meta

- Login uses `config_id` + `response_type=code` (Facebook Login for Business). The code is exchanged on the server, and the token is encrypted with AES-256-GCM before storage. Every Graph call carries `appsecret_proof`.
- Sync reads `act_{id}/insights` at `level=ad`, `time_increment=1` (async report run); breakdowns `age,gender` and `publisher_platform,platform_position`; ads, ad sets and campaigns via multi-ID reads; Page posts with `post_media_view` / `post_total_media_view_unique`; and Instagram media with `views,reach,saved,shares`.
- `POST /api/meta/deauthorize` and `POST /api/meta/data-deletion` verify Meta's `signed_request` and delete everything for that user. `/data-deletion?code=` shows the status.
- Setup checklist and API notes: see `docs/PLAN.md`.

## Safety switches

- `AI_MODE=mock` by default. Live calls are also blocked whenever `VITEST` or `PLAYWRIGHT_TEST=1` is set.
- `AI_KILL_SWITCH=1` forces template copy.
- Live caps: `AI_DAILY_CAP` (global per day), `AI_IP_HOURLY_CAP`, `AI_SUBJECT_DAILY_CAP` (per wrap). Results are cached by an input hash.
- Public share pages never include money-wasters, audiences or the plan. Live wraps hide spend unless the owner opts in.

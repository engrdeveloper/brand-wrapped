# Brand Wrapped: plan, Meta verdict and setup

_Updated Thu 10 Dec 2026 (Paris). Submissions close Mon 14 Dec, 11:59pm PT, which is Tue 15 Dec, 08:59 Paris._
_The earlier multi-platform "Social Wrapped" plan is archived at `research/PLAN-social-wrapped-v1.md`._

## 1. Product

A year in review for **brands and advertisers on Meta**. A business logs in with **Facebook Login for Business** and picks one ad account, one Facebook Page, and the Instagram professional account linked to that Page. It gets back:

| Area | What it shows |
|---|---|
| Ads | Total spend and what it bought (results, cost per result, ROAS or CPM, reach, clicks). A monthly cost-per-result trend with the best and worst month. **Top 5 ads** and **5 biggest money-wasters**, with how much each cost above average. Best creative styles, formats, **hooks** (the first line of the ad copy), and age, gender and placement. |
| Organic | Top Facebook and Instagram posts, reach, views, engagement rate, follower growth (Facebook only, see §2), posting-habit heatmap, and which topics and formats worked. |
| Cross | Paid vs organic views. What your organic views would have cost at your CPM. Boosted posts vs normal posts. Posts worth boosting next. |
| Recap | Roast and toast, a "marketing persona", and a **2027 plan** (scale, stop, test next, plus a monthly budget split). |
| Share | A public `/s/:slug` page and a 1200×630 OG card plus a 1080×1350 portrait PNG. These never show wasters, audiences or the plan, and only show spend if the owner opts in. |

**Positioning:** a real product for every Meta advertiser. Until Meta App Review, only accounts with a role on the app can connect, so judges use the full **demo mode** (three fictional brands).

### Name ideas (the working name lives in `app/shared/brand.ts`)
1. **Brand Wrapped**: clear, and matches "Wrapped" search intent (current).
2. **Spent & Sent**: ads (spent) plus posts (sent).
3. **Year in Ads**: plain and searchable.
4. **Boosted**: short; also a nod to "boost post".
5. **Paid & Posted**: says exactly what it covers.
6. **Ad Recap**, **Adwrapped**: short-domain friendly.

## 2. Meta API verdict (checked against current docs on 10 Dec 2026)

### What works in development mode (before App Review)
Apps start at the **Limited access** tier (formerly "Standard"). People with a role on the app (admin, developer or tester) can authorize it and read **their own** ad accounts, Pages and IG accounts. Every call hits **production data** at every access level. That is enough for a live demo with Sohaib's own assets or a tester's.

| Need | Endpoint / field | Permission | Dev mode? | Source |
|---|---|---|---|---|
| Login | `facebook.com/{v}/dialog/oauth?client_id&redirect_uri&config_id&response_type=code`, then `GET /oauth/access_token?client_id&client_secret&code` | FBLfB configuration | ✅ role-holders only | [FBLfB](https://developers.facebook.com/documentation/facebook-login/facebook-login-for-business) |
| Ad accounts | `/me/adaccounts` | ads_read (+business_management) | ✅ own accounts | [Authorization](https://developers.facebook.com/docs/marketing-api/overview/authorization) |
| Daily ad results | `/act_{id}/insights?level=ad&time_range&time_increment=1` (async `report_run_id`) | ads_read | ✅ | [Insights](https://developers.facebook.com/docs/marketing-api/insights), [Ad account insights ref](https://developers.facebook.com/docs/marketing-api/reference/ad-account/insights) |
| Fields | spend, impressions, reach, inline_link_clicks, actions, action_values, cost_per_action_type, purchase_roas, video_p25_watched_actions, objective | ads_read | ✅ | same |
| Audiences | `breakdowns=age,gender` and `publisher_platform,platform_position` | ads_read | ✅ | same |
| History | `date_preset=maximum` gives at most **37 months**; error 3018 if the start is older | n/a | ✅ (2026 is fine) | same |
| Creatives | `creative{body,title,thumbnail_url,image_url,call_to_action_type,object_type,video_id}` | ads_read | ✅ | [Ad creative](https://developers.facebook.com/docs/marketing-api/reference/ad-creative) |
| Page posts | `/{page}/posts` + `post_media_view`, `post_total_media_view_unique` | pages_read_engagement, read_insights, pages_show_list | ✅ | [Page insights](https://developers.facebook.com/docs/graph-api/reference/insights) |
| IG media | `/{ig-user}/media` + insights `views,reach,saved,shares` | instagram_basic, instagram_manage_insights | ✅ | `research/ig-media-insights.md` |
| Deletion | POST signed_request → `{url, confirmation_code}` | n/a | ✅ | [Data deletion callback](https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback) |

### What needs App Review (to open it to the public)
- **Advanced / "Full" access** for `ads_read`, `pages_read_engagement`, `read_insights`, `instagram_basic`, `instagram_manage_insights`, `business_management` and `pages_show_list`. Serving businesses you don't own needs Advanced Access ([FBLfB](https://developers.facebook.com/documentation/facebook-login/facebook-login-for-business)).
- The **Marketing API Full access tier** needs 500 Marketing API calls in 15 days with under 15% errors ([Authorization](https://developers.facebook.com/docs/marketing-api/overview/authorization)).
- **Business Verification** of the business portfolio that owns the app.
- A screencast per permission, plus privacy policy, terms and data-deletion URLs (built: `/privacy`, `/terms`, `/data-deletion`, `/api/meta/data-deletion`).

### Limits and gotchas (all handled or shown in the app)
- **Rate limits** ([doc](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)): Ads Insights at the dev/Limited tier is about `600 + 400 × active ads − 0.001 × user errors` calls per hour; Full access is `190000 + 400 × active ads`. Page calls with page tokens use `4800 × impressions` per 24 h. In a multi-ID request, each ID counts as one call. The client reads `X-Business-Use-Case-Usage` and `X-App-Usage`, slows down above 75%, backs off on error codes 4, 17, 32, 613 and 80000–80014, and has a per-sync call budget (`META_SYNC_MAX_CALLS`, default 1500).
- **Page Insights deprecations (June 2026):** `page_impressions*` and `post_impressions*` are "deprecated above v25". The app uses `post_media_view` and `post_total_media_view_unique` only. Page insights need 100+ likes, keep 2 years, allow at most 90 days per since/until query, and **exclude Reels interactions** (shown as a note).
- **Instagram:** `impressions` is deprecated for media; use `views`. Account-level `follower_count` covers only about 30 days, so **IG follower growth for the year isn't available**. The app shows "n/a" for live data, and only demo data has it.
- **Ad reach isn't additive across days.** Year reach comes from one account-level call with the yearly `time_range`.
- **Attribution:** `use_unified_attribution_setting=true`. iOS 14.5 modelled conversions are noted in the UI.
- **Thumbnails:** `thumbnail_url` is a signed CDN URL that expires. It's fine for the AI call and the dashboard; the share snapshot stores it but it may stop loading later (§6).
- **Token type and deletion:** a FBLfB configuration can issue a **User access token** (about 60 days after exchange) or a **Business Integration System User token** (never expires). Meta's deletion callback sends the person's app-scoped user ID. With a system-user token, `/me` returns the system user's ID, which won't match that callback ID. **Recommendation: use the "User access token" configuration for v1**, so deletion callbacks match `connections.meta_user_id`.

### Not confirmed (flagged)
- The exact App Review screencast requirements for `read_insights` in 2026 (not re-read).
- Whether `/{page}/posts` with `since`/`until` still returns posts older than about 2 years. Not an issue for 2026.
- Whether Instagram's media `since` filter is honoured. The code pages backwards and stops at 1 Jan instead.
- `client_business_id` is only on system-user tokens. The code treats it as optional.
- Netlify Server bundling of the `@resvg/resvg-wasm` `.wasm` file. If it isn't bundled, the PNG card route **falls back to SVG** automatically. Test on a deploy preview.

## 3. Architecture (as built: `app/`)

```
React 19 + Vite 8 (Fraunces + Inter, light/dark)
   │  /, /demo, /wrap/:source/:id (story), /dashboard/:source/:id, /s/:slug, /connect, /privacy, /terms, /data-deletion
   ▼
Netlify Server (Node 24) → Hono  /api/*
   ├─ /api/demo[/:id][/card.png|svg]      demo wraps (in-memory, deterministic)
   ├─ /api/share, /api/share/:slug[/card.png]   snapshots in Postgres
   ├─ /api/meta/login|callback|assets|sync|status   FBLfB + Graph sync
   ├─ /api/wraps/:id[/recap]               owner-only (session cookie)
   ├─ /api/meta/deauthorize, /api/meta/data-deletion, /api/deletion/:code, DELETE /api/me
   └─ /api/health, /api/ai/status
Netlify Database: oauth_states, connections(token_enc), sessions, wraps(dataset, digest, recap), shares, ai_runs, deletion_requests
AI Gateway (gpt-4.1-mini, JSON schema, low-detail thumbnails)   OFF unless AI_MODE=live
```

- **One data shape** (`shared/types.ts → Dataset`) for demo and live. `shared/digest.ts` is pure code, and every number comes from it. AI writes only words (`RecapWords`), and the plan's numbers come from `computePlan`.
- **Security:** AES-256-GCM tokens (`TOKEN_ENC_KEY`). `appsecret_proof` on every call. The OAuth state lives in both the DB and an httpOnly cookie, is single-use and lasts 10 minutes. Sessions are 7-day httpOnly cookies. Signed_request uses an HMAC with a timing-safe compare. Live shares hide spend by default.
- **AI safety:** `AI_MODE=mock` by default. `AI_KILL_SWITCH=1`. Caps: `AI_DAILY_CAP` 150, `AI_IP_HOURLY_CAP` 6, `AI_SUBJECT_DAILY_CAP` 3. A slot is reserved before each call, results are cached by input hash, and live calls are blocked under VITEST or `PLAYWRIGHT_TEST=1`. On any failure the app falls back to template copy.

## 4. Sohaib's setup checklist (nothing has been created yet)

1. **Business portfolio:** business.facebook.com → create or choose a portfolio (needed for FBLfB and later verification).
2. **Developer app:** developers.facebook.com → My Apps → Create app → use case **"Other"** → type **Business** → connect it to the portfolio.
3. **Add products:** *Facebook Login for Business* and *Marketing API*.
4. **Login configuration:** Facebook Login for Business → Configurations → Create:
   - Login variation: General. Token type: **User access token** (see the §2 deletion note).
   - Assets: Ad accounts, Pages, Instagram accounts.
   - Permissions: `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `read_insights`, `instagram_basic`, `instagram_manage_insights`.
   - Copy the **Configuration ID** into `META_CONFIG_ID`.
5. **Valid OAuth Redirect URIs** (FBLfB → Settings): `https://<site>.netlify.app/api/meta/callback`. Add the deploy-preview URL too if you test there. Keep "Enforce HTTPS" and "Strict mode" on.
6. **App settings → Basic:** App domains `<site>.netlify.app`. Privacy policy `https://<site>/privacy`. Terms `https://<site>/terms`. User data deletion: **Data deletion callback URL** `https://<site>/api/meta/data-deletion`. Deauthorize callback (FBLfB/Login settings) `https://<site>/api/meta/deauthorize`. Add an app icon, a category and a contact email.
7. **Roles → Testers:** add the Facebook accounts that will demo with real data. Each must accept the invite at developers.facebook.com/requests and must have access to an ad account with 2026 spend and a Page (100+ likes) with a linked IG professional account.
8. **Env vars on the Netlify site** (set in the UI; never commit): `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`, `TOKEN_ENC_KEY` (32 random bytes, base64), and optionally `META_GRAPH_VERSION` (default `v27.0`). Keep `AI_MODE=mock` until a deliberate live test.
9. **Contact email:** replace `CONTACT_EMAIL` in `app/shared/brand.ts` (currently a placeholder) with an inbox you read.
10. **Later, for public launch:** Business Verification, App Review (Advanced Access for the permissions above), and Marketing API Full access (500 calls in 15 days, under 15% errors).

## 5. Schedule

| When (Paris) | What |
|---|---|
| Thu 10 Dec ✅ | Build (demo, OAuth/sync, DB, AI mock, cards, legal), 33 tests, demo video and screenshots |
| Fri 11 Dec | Pick a name. Push to `engrdeveloper/brand-wrapped`. Create the Meta app (§4). Decide the Netlify site name (credits!) |
| Sat 12 Dec | One deploy-preview test: PNG card route, OAuth with a tester, one real sync. Optional: one live AI call |
| Sun 13 Dec | Fix issues, write the submission copy, re-record the video if the UI changed |
| Mon 14 Dec | Submit before 11:59pm PT (08:59 Tue Paris) |

## 6. Known gaps / next steps
- Live sync runs inside the server process (`void runSync`). It is fine for one tester but isn't a durable queue. For launch, move it to a Netlify Background Function or Async Workloads.
- Live thumbnails expire, so the share snapshot should copy the top-ad image to Netlify Blobs.
- Live topics use keyword rules (`inferTopic`). AI relabelling of topics would come with AI_MODE=live.
- 90-day retention runs opportunistically on login (`purgeStale`); a scheduled function would make it exact.
- Currencies other than EUR, USD and GBP show with "$" (noted in the UI).

> **2026-12-29 decision:** ship the collection pieces (/resena, QR, CTA + "Lee mis reseñas en Google" link, WhatsApp template) now; displaying reviews on the site is deferred until ~10 reviews; then re-decide between the Worker (A2), a third-party widget, or Google's Places UI Kit. `/resena/` is a static thank-you page with one button to the Google review form (it replaces the `_redirects` 302 in §5.7), and all shared material uses `https://sabinasalgado.cl/resena/`. Sabina asks each patient once, after their first session (current patients once, after their next session); this supersedes §5.6's "after a session". Plan: `docs/superpowers/plans/2026-12-29-google-reviews.md`.

# Google reviews on sabinasalgado.cl — design

Status: design, not built. Date: 2026-12-28. Excluded from deploy by `.assetsignore` (`docs/` and `*.md`, verified).

> **Research changed two details of Option A.** (1) The Google Maps Platform terms do not let us cache reviews or ratings, so there is **no KV store and no cron job**: every display is a live Places call. (2) Because of that, injecting reviews into the home HTML on every view would spend the paid quota on bots and Lighthouse runs and could stall the page. **Orchestrator's call:** the home page stays a pure static asset; the Worker only serves `GET /api/resenas`, which `app.js` requests when the reviews section approaches the viewport. A hard timeout, a daily quota cap and a static fallback still limit cost and risk. Everything else in Option A stays as decided.

## 1. Intent

Patients already ask Sabina where they can recommend her. We want to:

1. Send that goodwill to **Google Maps reviews**, the main channel people use to find local services.
2. Show those reviews on the website as **social proof**, without slowing the site down.

## 2. Goals, non-goals, anti-goals

| Type | Item |
|---|---|
| Goal | One short, stable link (`/resena`) plus a QR code and a WhatsApp message that open Google's "write a review" form |
| Goal | A visible "Recomiéndame en Google" CTA on every page |
| Goal | Home page shows rating, review count and up to 5 Google reviews, rendered as HTML by our Worker and fetched only when the section approaches the viewport |
| Goal | Owner checklist to improve the Google Business Profile (GBP) |
| Non-goal | Our own testimonial system (token link plus owner approval). Deferred. |
| Anti-goal | Lighthouse mobile below 95 on any page |
| Anti-goal | API key reaching the browser, the repo or `vars` |
| Anti-goal | A page that breaks or hangs when the API fails |
| Anti-goal | Breaking Maps Platform terms (caching, attribution) |
| Anti-goal | `aggregateRating`/`Review` JSON-LD (self-serving, see §5.10) |
| Anti-goal | Any third-party review widget or third-party script. A small first-party fetch in `app.js` (≤ 1.5 KB) to our own `/api/resenas` is allowed. |
| Anti-goal | Spending paid Places quota on bots, crawlers or Lighthouse runs |
| Anti-goal | Filtering reviews by rating. **Our call:** honesty builds more trust than a perfect 5.0. The policy also requires a visible notice whenever reviews are filtered. Inviting only happy patients is banned separately. |

## 3. Constraints

- Static-first site with no build step: 5 HTML pages, `404.html`, `styles.css`, `app.js`.
- Cloudflare only. Today the site is pure static assets (`assets.directory: "."`, `not_found_handling: "404-page"`, `_headers`).
- Copy in Spanish, addressing the reader as *tú*. The site speaks in Sabina's first person singular.
- Reuse the tokens and components in `styles.css`. WCAG 2.2 AA.

## 4. Approaches considered

| | A. Worker + Places API (New) | B. Copy reviews by hand | C. Third-party widget |
|---|---|---|---|
| Freshness | Live | Goes stale | Live |
| Terms | OK if live and attributed | Conflicts with ToS 3.2.3(a)(iii), "copy and save … user reviews" | Depends on vendor |
| Performance | Home HTML unchanged; ~1.5 KB first-party JS fetches an HTML fragment near the viewport | 0 KB JS | Heavy JS, layout shift, tracking |
| Cost | Free up to 1,000 calls/month, then $25 per 1,000 | Free | Usually paid (unverified) |

**The user picked A** because it is fresh, adds no tracking, keeps Lighthouse scores and pushes the Google Maps channel.

Within A, two ways to deliver the reviews were compared after the no-caching finding:

| | A1. HTMLRewriter into the home HTML on every view | A2. Worker endpoint, fetched near the viewport (**chosen**) |
|---|---|---|
| Places calls | Every home view, including bots, crawlers, Lighthouse | Only visitors who scroll toward the section (bots rarely do) |
| Free tier (1,000/month) | Easily exhausted; 33/day cap means real visitors often get CTA only | Much further; cap rarely hit |
| Page speed | Up to 800 ms stall at the slot; delays `defer` scripts | Zero effect: home stays a static asset |
| `_headers` on home | Not guaranteed; Worker must re-set security headers | Still apply (home never touches the Worker) |
| No-JS / crawlers | See reviews | See the static CTA only (no SEO value lost: self-serving reviews earn no rich results anyway) |
| Complexity | Streaming + async HTMLRewriter + 304/ETag handling | One JSON-free HTML-fragment endpoint + ~25 lines in `app.js` |

**Orchestrator's call: A2**, because it protects the paid quota and the site speed, which are the two ways A1 could fail the user's goal.

## 5. Design

### 5.1 Architecture

```
Browser ── GET / ──────────────► static asset index.html (_headers apply, no Worker)
   │
   └─ app.js: IntersectionObserver on [data-reviews-slot] (rootMargin ~600px)
        └─ fetch GET /api/resenas ──► Cloudflare Worker (run_worker_first: ["/api/*"])
                                        ├─ bot/UA check → 204 (no Places call)
                                        ├─ Places API (New) Place Details (timeout 800 ms)
                                        └─ 200 text/html fragment (escaped) | 204 on any failure
        ok  (200) → insert fragment into the slot
        204/err   → leave slot empty (static CTA stays)
Every other path ──► static assets directly (_headers, _redirects apply)
```

### 5.2 Request flow (`/api/resenas` only)

1. Handle only `GET /api/resenas`; any other `/api/*` path → 404. Never call `env.ASSETS` from here.
2. Skip the Places call and return `204` when the request looks automated: User-Agent matches a bot/crawler/Lighthouse pattern, or the request lacks `Sec-Fetch-Mode: cors|same-origin` from our own origin (best-effort; the daily GCP quota remains the hard cap). Our call: a simple deny-list regex is enough; Cloudflare Bot Management is paid.
3. Call `GET https://places.googleapis.com/v1/places/{PLACE_ID}?languageCode=es&regionCode=CL` with headers `X-Goog-Api-Key` and `X-Goog-FieldMask: rating,userRatingCount,reviews,googleMapsLinks`, aborted at 800 ms.
4. Build the HTML fragment server-side (escaped; see §5.5) and return it with `Content-Type: text/html; charset=utf-8`, `Cache-Control: private, no-store` (no shared or browser caching of Google content), plus the five security headers (Worker responses don't get `_headers`).
5. On any failure return `204` with the same headers. `app.js` treats anything but `200` as "keep the CTA".
6. Same-origin only: no CORS headers, so other sites can't use our endpoint to spend the quota from browsers.

### 5.3 Refresh flow: none, by design

The ToS says "Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms." For Places, those terms only allow `place_id` and lat/lng (lat/lng for up to 30 days). The policies page also says not to "copy and save business names, addresses, or user reviews." So:

- KV, the Cache API and cron are **not used** for reviews or ratings.
- Only the Place ID is stored, in `vars`. Google allows that and suggests refreshing IDs older than 12 months. The `fields=id` call for that is documented as free, but the same page is inconsistent about billing.

### 5.4 Injection and fallback

- `index.html` gets one block inside `#sobre-mi`, as a full-width row below the credentials. This keeps the white/mist section alternation.
- The block holds an empty `<div data-reviews-slot aria-live="polite">` followed by the static CTA. With no JS, no Worker, or no data, the CTA shows alone.
- `app.js` observes the slot with `rootMargin: 600px` so the fetch usually completes before the section is visible; the fragment is inserted once, the observer disconnects, and no retry loop runs. The section sits well below the fold, so insertion never shifts content inside the initial viewport (CLS stays 0); if it can be in view (very tall screens), reserve space with a `min-height` only after the fetch starts, never before.
- The Worker returns content only when `userRatingCount ≥ 1` and reviews exist; otherwise `204`.
- Service pages and `404.html` get the static CTA only (no slot, no fetch), which keeps API calls low.

### 5.5 What renders (attribution rules)

| Element | Rule (source: Places policies) |
|---|---|
| Author | Avatar (`photoUri`), name (`displayName`), profile link (`uri`). The avatar is the minimum when space is tight. Keep it next to the review. |
| Text | Use `originalText`, so no translation notice is needed. Put `lang` on the text when its language is not `es`. |
| Date and stars | `relativePublishTimeDescription`, and `rating` shown as text |
| Order notice | Required: say how reviews are ordered and filtered. The API returns at most 5, "sorted by relevance". |
| Google attribution | Google Maps logo, 16–19 px tall. Text fallback "Google Maps" at 12–16 px: never translated, never wrapped, with an accessible label. |
| Links | "Ver todas en Google Maps" uses `googleMapsLinks.reviewsUri` |

Escape every text field: content is untrusted. Accept `uri` and `photoUri` only over `https` from Google hosts. Load avatars from Google directly (re-hosting them would be storing), with `loading="lazy"`, a fixed 40×40 size and `alt=""` (the name sits beside it).

### 5.6 Copy (Spanish, *tú*)

| Slot | Text |
|---|---|
| Heading | Lo que dicen mis pacientes |
| Summary | 5,0 de 5 en Google · 2 reseñas (es-CL decimal comma; "1 reseña" in the singular) |
| Notice | Reseñas de Google Maps, en el orden de relevancia que define Google. No las filtro ni las edito. |
| CTA helper | ¿Te atendí? Tu reseña en Google ayuda a otras personas a encontrar atención a domicilio. |
| CTA button | Recomiéndame en Google → `/resena` |
| Attribution | Google Maps logo (`alt="Google Maps"`) |

WhatsApp template, for Sabina to send to **every** patient after a session. No incentives and no selective asking (both banned by Google's contribution policy):

> Hola, [nombre]. Gracias por confiar en mí para tu sesión. Si tienes un minuto, me ayudaría mucho tu opinión sincera en Google: así otras personas pueden encontrar atención a domicilio. Puedes dejarla aquí: https://sabinasalgado.cl/resena ¡Muchas gracias! Sabina

### 5.7 Short link and QR

- `_redirects` in the site root: `/resena <GBP review link> 302`, plus the same line for `/resena/` (whether the trailing slash is normalized is unverified). A 302 because browsers cache a 301, which would make the target hard to change later.
- `_redirects` is not applied to Worker responses. `/resena` never matches `run_worker_first`, so it is safe.
- Target: the link copied from GBP (Read reviews → Get more reviews → Share → Copy, in a desktop browser). Fallback: `https://search.google.com/local/writereview?placeid=PLACE_ID` (widely used but undocumented, so unverified).
- QR: a static SVG at `/assets/qr-resena.svg` encoding `https://sabinasalgado.cl/resena`, not Google's URL. Changing the target then never means reprinting.

### 5.8 Errors and observability

| Case | Behavior | Log event |
|---|---|---|
| Secret or Place ID missing | Skip the call, CTA only | `reviews_config_missing` |
| Over 800 ms | Abort, CTA only | `places_timeout` |
| 403 / 429 (key restriction, quota) / 5xx | CTA only | `places_error` + status |
| Bad JSON or no reviews | CTA only | `places_empty` |
| Exception anywhere in the handler | Catch it, return `204` (never a 5xx with details) | `handler_error` |
| Request filtered as bot | `204`, no Places call | `bot_skipped` (sampled) |

Logs go to Workers Logs (`observability.enabled` is already on). Log status, latency and review count, never review text. On the GCP side: Places API metrics plus a billing budget alert.

### 5.9 Security

- The key lives as the Worker secret `GOOGLE_PLACES_API_KEY` (set with `wrangler secret put`). Local dev uses `.dev.vars`, which is already gitignored. Never put it in `vars`, HTML or JS.
- GCP key: restrict it to **Places API (New)** only. Referrer restrictions do not fit server calls, and Workers have no fixed egress IP (unverified). The daily request quota is the real spending cap. The budget alert only notifies.
- `_headers` "are not applied to responses generated by your Worker code". With A2 the Worker only generates `/api/resenas` responses, so it **sets the 5 security headers itself on those** (HSTS, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy). All pages remain static assets with `_headers`. After deploy, check `curl -sI /` and `curl -sI /api/resenas`.
- Add `worker/` to `.assetsignore` so the Worker source is not served as a file.

### 5.10 Structured data

Google: "If the entity that's being reviewed controls the reviews about itself … ineligible for star review feature." Its example includes "Google Business reviews" widgets. It also says: "Don't aggregate reviews or ratings from other websites." **Decision: add no `aggregateRating`/`Review` JSON-LD.** The site has none today.

### 5.11 Cost

| Item | Free | After that |
|---|---|---|
| Place Details Enterprise + Atmosphere (triggered by `reviews`) | 1,000/month | $25 per 1,000 |
| Worker requests (home page only) | 100,000/day, 10 ms CPU per request | — |

Each call now comes from a human visitor who scrolled toward the reviews section (bots are filtered and rarely scroll). A GCP daily quota of **33/day (about 990/month) keeps the cost at $0** as a hard cap; past it the API returns errors and the section shows the CTA only. Raising the quota to 50/day costs at most about $12.50/month. Review after 2 weeks of logs.

### 5.12 Performance budget and accessibility

| Budget | Limit |
|---|---|
| Lighthouse mobile | ≥ 95 on every page; re-measure the home page after deploy |
| JS added | ≤ 1.5 KB in `app.js` (observer + fetch + insert); bump `?v=` in all pages |
| CSS added | ≤ 2 KB; bump `?v=` in all pages |
| Fragment size | ≤ 6 KB for 5 reviews |
| Home HTML / TTFB | Unchanged (static asset) |
| Places wait | Hard limit of 800 ms inside the Worker; never blocks page rendering |

Accessibility: an `h2` heading, reviews as a `<ul>`, star glyphs `aria-hidden` with the rating as text ("5 de 5 estrellas"), visible focus, AA contrast, and an accessible "Google Maps" label.

### 5.13 File changes

| File | Change |
|---|---|
| `wrangler.jsonc` | Add `main: "worker/index.js"`, `assets.run_worker_first: ["/api/*"]`, `vars.GOOGLE_PLACE_ID`. No KV, no `triggers`. (`assets.binding` not needed: the Worker never serves assets.) |
| `worker/index.js` | New plain JS module (Wrangler bundles it): the `/api/resenas` handler only |
| `app.js` | Observer + fetch + insert for `[data-reviews-slot]` (home only) |
| `_redirects` | New |
| `assets/qr-resena.svg`, Google Maps logo asset | New |
| `index.html`, 4 service pages, `404.html`, `styles.css` | Block or CTA, plus styles |
| `.assetsignore` | Add `worker/` |

## 6. Owner tasks (Claude must not do these)

- [ ] GBP: add photos (profile, cover, Sabina at work; consent for any patient who appears)
- [ ] GBP: decide the real hours. GBP opens at 9:00, the site says Mon–Sat 8:00–20:00. Fix whichever is wrong.
- [ ] GBP: list the services, matching the site; set service-area comunas to match the coverage list; write a description (home visits, boleta for Isapre reimbursement)
- [ ] GBP: copy the review link (desktop browser) and send it to the builder
- [ ] GCP: create the project and billing account, enable Places API (New)
- [ ] GCP: create the API key, restrict it to Places API (New), set the daily quota (start at 33), add a budget alert
- [ ] Find the Place ID (Place ID Finder, free; the CID ≠ Place ID) and send it to the builder
- [ ] Run `npx wrangler secret put GOOGLE_PLACES_API_KEY` yourself
- [ ] Reply to reviews in GBP; send the WhatsApp template to every patient

## 7. Open items

| Builder | Owner |
|---|---|
| Confirm `run_worker_first: ["/api/*"]` routes only `/api/*` to the Worker, and the Wrangler version it needs | Real opening hours |
| Confirm `_headers` still apply to all page responses once `main` exists | Quota/budget level after 2 weeks of logs |
| Tune the bot User-Agent deny-list and verify Lighthouse runs don't trigger a Places call | Approve the copy and the WhatsApp text |
| Measure Places latency from the edge and tune the 800 ms timeout | — |
| Get the official Google Maps logo from the policies page | — |

## 8. Rollout and rollback

1. **Ship static pieces first:** CTA, `/resena`, QR, WhatsApp text. No Worker. They work on their own.
2. Owner finishes the GCP and GBP tasks.
3. Deploy the Worker. Check the headers, the fallback (a bad key in local dev) and Lighthouse.

Rollback, fastest first:
- **Disable the API key in GCP.** The Worker falls back to the CTA, with no deploy.
- Remove `main` and `run_worker_first` from `wrangler.jsonc` and redeploy. The site is back to pure assets.

## 8b. Decisions from the builder check (orchestrator's calls unless marked)

| Question | Decision |
|---|---|
| Base branch | Build on top of the redesign **after** `feature/redesign-2026` is committed; branch from it. Bump `?v=` from whatever it is then. The reviews block anchors below the credentials list in `#sobre-mi` (re-locate by section id if markup changed). |
| `/resena` target before owner tasks | Step 1 ships **only when the owner has sent the GBP review link**. No placeholder CTA, no guessed link. Use the GBP "share review form" link; do not hard-code `writeAReviewUri` fetched from the API. |
| Other origins (`*.workers.dev`, preview URLs) | `/api/resenas` answers `204` unless `Host` is `sabinasalgado.cl`. Disable the `workers.dev` route if it is not needed (owner, in the dashboard). |
| One client exhausting the quota | Add a Workers Rate Limiting binding: per-IP limit (start at 3 calls / 60 s) on `/api/resenas`, `204` when exceeded. The GCP daily quota stays the hard cost cap. |
| Daily quota number | **32/day** (1,000 ÷ 31, rounded down) so 31-day months stay at $0. Owner may raise it later after checking GA4 traffic. |
| QR code | For Sabina's use at home visits (shown on her phone or printed), not shown on the site. Deliver `assets/qr-resena.svg` plus a print-ready card (PNG at 300 dpi and PDF, with the caption "Recomiéndame en Google"), kept outside the deployed assets (e.g. `docs/print/`). |
| Testing without spending quota | Local `wrangler dev` with a fixture Places response (env flag, local only) for layout, fallback, headers and bot/rate-limit paths; one real smoke call after the owner sets the key. Lighthouse runs against local/fixture. |
| How production deploys | **Owner answered:** Cloudflare deploys automatically when a PR is merged to `main` (Workers Builds). So **merging = live**. Consequences: (1) ship in two PRs: static pieces first (CTA, `/resena`, QR), then the Worker; the Worker PR is merged only after the owner has set the secret and Place ID (if merged earlier it still degrades safely to `204` → CTA only). (2) Pin the Wrangler version the build uses (e.g. a minimal `package.json` with a `wrangler` devDependency, or the build command `npx wrangler@<version> deploy`) so `run_worker_first` array support is guaranteed; the builder verifies what Workers Builds uses. (3) Non-production branch builds may get preview URLs: the `Host` check covers them. (4) PRs must target `main` explicitly: the GitHub default branch is still `claude/sabina-salgado-landing-d42NI`. Note: GitHub Pages is still serving an old copy of the site from that branch at `arodriguezp2003.github.io/Sabiweb/` (separate cleanup). |

## 9. References

- Place Details (New): https://developers.google.com/maps/documentation/places/web-service/place-details
- Place resource and Review fields: https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places
- Field-to-SKU map: https://developers.google.com/maps/documentation/places/web-service/data-fields
- Usage and billing: https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
- Pricing: https://developers.google.com/maps/billing-and-pricing/pricing
- Place IDs: https://developers.google.com/maps/documentation/places/web-service/place-id
- Places policies (attribution, caching, ordering): https://developers.google.com/maps/documentation/places/web-service/policies
- Maps Platform ToS §3.2.3: https://cloud.google.com/maps-platform/terms
- Service Specific Terms §A.3, §15: https://cloud.google.com/maps-platform/terms/maps-service-terms
- Maps URLs: https://developers.google.com/maps/documentation/urls/get-started
- Review snippet guidelines: https://developers.google.com/search/docs/appearance/structured-data/review-snippet
- 2019 self-serving reviews post: https://developers.google.com/search/blog/2019/09/making-review-rich-results-more-helpful
- GBP review link and QR: https://support.google.com/business/answer/16816815
- GBP review tips: https://support.google.com/business/answer/3474122
- Maps contribution policy (fake engagement): https://support.google.com/contributionpolicy/answer/7400114
- Workers static assets binding: https://developers.cloudflare.com/workers/static-assets/binding/
- Worker script routing: https://developers.cloudflare.com/workers/static-assets/routing/worker-script/
- `_headers`: https://developers.cloudflare.com/workers/static-assets/headers/
- `_redirects`: https://developers.cloudflare.com/workers/static-assets/redirects/
- HTMLRewriter: https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/
- Cron Triggers (evaluated, not used): https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/

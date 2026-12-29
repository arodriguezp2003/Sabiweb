# Google Reviews Collection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the zero-cost pieces that send patients to Google's review form: a `/resena/` thank-you page, a review card on the home page plus a footer link on every page, a QR code with a print card, and the WhatsApp message Sabina sends once to each patient, after their first session.

**Architecture:** Static assets only, served by the existing Cloudflare Workers static-assets deploy. `wrangler.jsonc`, `_headers` and `.assetsignore` stay unchanged: no Worker script, no `_redirects`. `/resena/` is a new folder page built from the site template; the default `html_handling` (`auto-trailing-slash`) answers `/resena` with a 307 to `/resena/`. The QR code and the print card are generated once with pinned one-off tools and committed. Owner-facing files live in `docs/`, which is not deployed.

**Tech Stack:** HTML, CSS (existing cascade layers and tokens in `styles.css`), Cloudflare Workers static assets. One-off tools, never added to the repo: `wrangler@4.177.0`, `qrcode@1.5.4`, `lighthouse@13.9.1`, `axe-core@4.14.1` (injected from jsDelivr), headless Google Chrome, macOS `sips`, `zbarimg` (Homebrew `zbar`).

**Spec:** `docs/superpowers/specs/2026-12-28-google-reviews-design.md`. Read the dated 2026-12-29 note at its top first. This plan implements §2 goals 1, 2 (CTA part) and 4, the §5.6 copy, §5.7 (QR; the 302 is replaced by a page), the §6 owner tasks that need no Google Cloud, §8 step 1 and the §8b QR and deploy rows. Showing reviews on the site is out of scope (see "Deferred" at the end).

**Test approach:** no test framework is added. This PR has no logic, so each requirement gets a check written before the change: `curl` against `wrangler dev`, `rg`, a DOM measurement in Chrome DevTools, `zbarimg`, Lighthouse and axe. That is the lightest setup that still fails first and passes after.

## Global Constraints

- No Google Cloud, API key, Places API, Worker script, `main` in `wrangler.jsonc`, `package.json` or npm dependency. Run one-off tools only as `npx --yes <pkg>@<exact version>`.
- Never hardcode a star rating, review count or review text anywhere: it breaks the Maps terms and goes stale. No `aggregateRating`/`Review` JSON-LD (spec §5.10).
- Google prohibits review gating. Every visitor sees the same Google button, with neutral wording. No "¿cómo te fue?" pre-question, no rating filter, and no alternative path that sends unhappy patients somewhere other than Google (for example "si algo no salió bien, escríbeme" near the button). No incentives in any copy. Sabina asks every patient (spec §5.6).
- The QR code, the print card, the WhatsApp message and every shared link point to `https://sabinasalgado.cl/resena/` with the trailing slash, never straight to Google. `/resena` without the slash still works through the assets 307.
- Visible copy is Spanish (Chile, *tú*), used verbatim from this plan. Code, comments and identifiers are in English. No ALL-CAPS eyebrows, no one-word colour accents, no "→" on links, no numbering unless it is a real sequence.
- Any change to `styles.css` or `app.js` bumps `?v=` on every page that loads them (7 pages after Task 1), with the same value on all of them. `_headers` caches both files as immutable for one year.
- Merging to `main` makes the change live (Workers Builds). Open PRs with `--base main`. Keep the PR a **draft** until the placeholder check in Task 6 passes.
- Nothing may affect other hostnames on the zone (for example `app.`): no zone settings, no routes, no HSTS `includeSubDomains`.
- Conventional Commits only. No `Co-Authored-By` and no AI attribution in commits or PR text.
- Quality bar, unchanged from today: Lighthouse mobile 100/100/100/100 with CLS 0 on `/` and the service pages. `/resena/` scores the same, except the SEO audit `is-crawlable`, which fails because the page is `noindex` on purpose. axe reports 0 violations at 375×667 and 1280×800 on all 7 pages. WCAG 2.2 AA.
- Agents never read, write or print `.env*` or `.dev.vars*`. Nothing in this plan needs a secret.

## Review Focus

- The link pasted into WhatsApp shows a preview. The preview must be the thank-you page's own title, description and image, not the home page's and not an empty card. Test in Task 1 Step 2; phone check in Owner action O3.
- Most patients open the link inside the WhatsApp or Instagram in-app browser. The page must render there, and the button must open Google's form in the same tab, never a blank new tab. Test in Task 1 Step 2 (the button has no `target`), Task 6 Step 5 and O3.
- A URL typed without the slash or with a tracking query (`/resena`, `/resena?utm_source=qr`) must reach the page: a 307 to `/resena/` that keeps the query, then 200. Test in Task 1 Step 2.
- A QR code printed small (about 2–3 cm) or shown on a phone screen must still open `https://sabinasalgado.cl/resena/`. Test in Task 3 Step 6 (decode a downscaled copy).
- On 320 px-wide phones (the WCAG reflow width), `/` and `/resena/` must not scroll horizontally, and the review button must stay reachable. Test in Task 5 Step 3.

---

## File Structure

| File | Change | Task |
|---|---|---|
| `resena/index.html` | New thank-you page (noindex, not in `sitemap.xml`) | 1, 2, 6 |
| `styles.css` | `.thanks` block (Task 1) and `.review-cta` block (Task 2), components layer | 1, 2 |
| `index.html` | Review card in `#sobre-mi`, footer link, `?v=` | 2 |
| `kinesiologia-embarazo/`, `recuperacion-postparto/`, `rehabilitacion-deportiva/`, `masoterapia/` `index.html`, `404.html` | Footer link, `?v=` | 2 |
| `assets/qr-resena.svg` | Generated QR code (public, used by Sabina on her phone) | 3 |
| `docs/print/tarjeta-resena.{html,png,pdf}` | A6 print card: source and generated files, not deployed | 3 |
| `docs/owner/resenas-google.md` | Spanish guide for Sabina: WhatsApp message, QR, Google profile checklist | 4 |
| `docs/superpowers/specs/2026-12-28-google-reviews-design.md` | Dated 2026-12-29 note (already written; committed in Task 1) | 1 |

`.assetsignore` already excludes `docs/` and `*.md` (verified). No change is needed.

## Owner Actions (the site owner or Sabina; agents never do these)

- **O1. Get the Google review link. This blocks Task 6.** In a desktop browser, sign in with the Google account that manages the profile "Sabina Salgado — Kinesiología a Domicilio". Search for that name on google.com; the profile management panel appears. Click **Pedir reseñas** ("Ask for reviews"). If it isn't there, use **Leer reseñas → Obtener más reseñas**. Copy the link it shows; it looks like `https://g.page/r/XXXXXXXX/review`. Open it in a private window: it must show the "write a review" form for Sabina's profile. Send that exact link to the builder. Do not send a Place ID or the Maps share link `maps.app.goo.gl/VTkPyoFcLfrFXraz5`: that one is for reading reviews, not writing them.
- **O2. Any time, not blocking: tidy the Google profile** (spec §6). Add photos (consent from any patient who appears). Fix the hours mismatch (the profile opens at 9:00, the site says Mon–Sat 8:00–20:00). List the services and the service-area comunas to match the site. Write a description (home visits, boleta for Isapre reimbursement).
- **O3. After merge: phone test.** Send yourself the WhatsApp message from `docs/owner/resenas-google.md`. In WhatsApp, the preview must read "Gracias por confiar en mí | Sabina Salgado". Tap it: the page opens inside WhatsApp, and the button opens Google's review form (it may ask you to sign in). Scan the QR code (printed or on another screen) with the phone camera: it must open `https://sabinasalgado.cl/resena/`. Do the link test while signed out of Google, in both the WhatsApp and the Instagram in-app browsers. On Sabina's phone, also confirm the WhatsApp Business quick-reply menu path and whether the shortcut field adds the "/" itself; then fix the menu line in `docs/owner/resenas-google.md` once.
- **O4. Ongoing, starting after O3 passes.** Sabina starts sending the message only after O3 passes: before that the button is not live, and since each patient is asked only once, an early ask is lost. Save the message as a WhatsApp Business quick reply and send it once to every patient, after their first session (current patients: once, after their next session). Reply to reviews.
- **O5. Optional.** Print `docs/print/tarjeta-resena.pdf` at 100% scale (A6). Ask the builder for the file, because `docs/` is not on the website.
- **O6. Later.** When the profile reaches about 10 reviews, tell the builder, to reopen the "Deferred" section.

---

### Task 1 (PR 1): Thank-you page `/resena/`

**Files:**
- Create: `resena/index.html`
- Modify: `styles.css` (components layer, right after the `/* 404 */` block, around line 891)
- Commit as well: this plan and the spec note

**Interfaces:**
- Consumes: the existing `.byline`, `.actions`, `.btn--primary`; the current `?v=20261229a`
- Produces: page `/resena/`, canonical `https://sabinasalgado.cl/resena/`, `data-page="review"`. Button hook `data-review-link`. Placeholder href `PENDING_GOOGLE_REVIEW_LINK`, replaced in Task 6. CSS classes `.thanks`, `.thanks__inner`, `.thanks__lead`.

- [ ] **Step 1: Branch, commit the docs, start `wrangler dev`, take the baseline**

```bash
git switch -c feature/google-reviews-collection main
git add docs/superpowers/plans/2026-12-29-google-reviews.md docs/superpowers/specs/2026-12-28-google-reviews-design.md
git commit -m "docs(reviews): plan review collection and defer on-site display"
WRANGLER_SEND_METRICS=false npx --yes wrangler@4.177.0 dev --port 8787   # run in background; keep it running for Tasks 1-5
```

Wait until `curl -s -o /dev/null -w '%{http_code}' http://localhost:8787/` prints `200`. Shell variables in this plan (`SCRATCH` = your session scratchpad, `B`, `P`) don't carry over between shells: set them again in every new shell. Then record the baseline:

```bash
for p in "" masoterapia/; do npx --yes lighthouse@13.9.1 "http://localhost:8787/$p" --quiet --chrome-flags="--headless=new" --blocked-url-patterns='*googletagmanager.com*' --output=json --output-path="$SCRATCH/lh-before-${p%/}.json"; done
node -e 'for (const f of process.argv.slice(1)) { const r = require(f); console.log(f, Object.values(r.categories).map(c => c.id + " " + Math.round(c.score * 100)).join(", "), "| CLS", r.audits["cumulative-layout-shift"].numericValue); }' "$SCRATCH"/lh-before-*.json
curl -sI https://app.sabinasalgado.cl/ | rg -i '^(HTTP|location|strict-transport-security)' > "$SCRATCH/app-host-before.txt"
```

Expected: the scores are printed (100s today; if local scores are lower, later runs must match this baseline). The `app.` headers are saved for Task 6.

- [ ] **Step 2: Write the failing checks**

```bash
B=http://localhost:8787
curl -s -o /dev/null -w '%{http_code}\n' $B/resena/                                   # expect 200
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' "$B/resena?utm_source=qr"     # expect 307 http://localhost:8787/resena/?utm_source=qr
curl -s $B/resena/ | rg -c 'name="robots" content="noindex"|rel="canonical" href="https://sabinasalgado.cl/resena/"|property="og:url" content="https://sabinasalgado.cl/resena/"|property="og:title" content="Gracias por confiar en mí \| Sabina Salgado"|property="og:image" content="https://sabinasalgado.cl/og-image.jpg"'   # expect 5
curl -s $B/resena/ | rg -c 'application/ld\+json|data-action-bar'                      # expect no output (exit 1)
curl -s $B/resena/ | rg -o '<a [^>]*data-review-link[^>]*>'                            # expect exactly one tag, with no target= attribute
rg -n resena sitemap.xml llms.txt robots.txt                                           # expect no output
```

- [ ] **Step 3: Run them to see them fail**

Expected: the first line prints `404`; the next lines print nothing useful.

- [ ] **Step 4: Create `resena/index.html`**

Head: copy `index.html` lines 1–50 (shared head through the Twitter tags), drop the JSON-LD block and change only these values:
- `<title>` and `og:title`/`twitter:title`: `Gracias por confiar en mí | Sabina Salgado`
- `description` and `og:description`/`twitter:description`: `Fue un gusto atenderte. Tu opinión sincera en Google ayuda a otras personas a encontrar la atención que necesitan.`
- `<meta name="robots" content="noindex">`; `canonical` and `og:url`: `https://sabinasalgado.cl/resena/`

Body: `<body data-page="review">`. Take the skip link, the icon sprite (`i-whatsapp`, `i-phone`, `i-mark`), the header and the footer from `404.html` unchanged. Do **not** include the `.action-bar` nav: this page has a single action. `main` (approved copy, verbatim):

```html
<main id="main" tabindex="-1" class="thanks">
  <div class="container thanks__inner">
    <h1>Gracias por confiar en mí</h1>
    <p class="thanks__lead">Fue un gusto atenderte. Me encantaría saber cómo fue tu experiencia: tu opinión sincera en Google ayuda a otras personas a encontrar la atención que necesitan.</p>
    <div class="byline">
      <picture>
        <source type="image/avif" srcset="/assets/sabina-salgado-estudio-avatar-160.avif">
        <source type="image/webp" srcset="/assets/sabina-salgado-estudio-avatar-160.webp">
        <img src="/assets/sabina-salgado-estudio-avatar-160.jpg" width="56" height="56" alt="" decoding="async">
      </picture>
      <p><strong>Sabina Salgado</strong>, kinesióloga</p>
    </div>
    <div class="actions">
      <a class="btn btn--primary" href="PENDING_GOOGLE_REVIEW_LINK" data-review-link>Escribir mi reseña en Google</a>
    </div>
  </div>
</main>
```

The button opens in the same tab, with no `target="_blank"`. The page has one purpose, and most visits come from WhatsApp's in-app browser or a QR scan. There, a new tab is confusing or doesn't open at all, while a same-tab link keeps the back button working.

- [ ] **Step 5: Add the `.thanks` styles to `styles.css`**

```css
  /* Review thank-you page (/resena/) */
  .thanks { padding-block: clamp(2rem, 1.5rem + 3vw, 4rem) clamp(3rem, 2rem + 4vw, 5.5rem); }
  .thanks__inner { display: grid; gap: 1.25rem; max-width: 40rem; }
  .thanks h1 { font-size: clamp(2.25rem, 1.6rem + 3vw, 4rem); max-width: 18ch; }
  .thanks__lead { font-size: var(--step-1); line-height: 1.5; max-width: 32em; }
```

`.byline` is reused outside `.page-hero` on purpose: `.page-hero .byline picture` hides the avatar on desktop, but here it must stay visible.

- [ ] **Step 6: Run the checks to see them pass, then measure the fold**

Run the Step 2 block: every line prints its expected value. If a new file isn't served, restart `wrangler dev`.

In Chrome DevTools (MCP or manual), emulate a 375×667 viewport (DPR 2, mobile, touch), open `http://localhost:8787/resena/` and evaluate:

```js
() => { const b = document.querySelector('[data-review-link]').getBoundingClientRect(); return { bottom: b.bottom, innerHeight, overflow: document.documentElement.scrollWidth > innerWidth }; }
```

Expected: `bottom` ≤ 667 and `overflow: false`. Take a screenshot at that size and look at it: the heading, message, avatar with signature, and button are all visible without scrolling.

- [ ] **Step 7: Commit**

```bash
git add resena/index.html styles.css
git commit -m "feat(site): add /resena/ thank-you page for Google reviews"
```

### Task 2 (PR 1): Home review card, footer link on every page, cache bump

**Files:**
- Modify: `index.html` (`#sobre-mi` right column, after the `.verify` block ending around line 327; footer "Contacto" list around line 473)
- Modify: `kinesiologia-embarazo/index.html`, `recuperacion-postparto/index.html`, `rehabilitacion-deportiva/index.html`, `masoterapia/index.html`, `404.html`, `resena/index.html` (footer "Contacto" list)
- Modify: all 7 pages above (`?v=` on the stylesheet `<link>` and the `app.js` `<script>`)
- Modify: `styles.css` (after `.verify p`, around line 614)

**Interfaces:**
- Consumes: `/resena/` from Task 1
- Produces: `.review-cta`, `.review-cta__read`; `?v=20261229b` on all 7 pages. If you run this on a later date, use `<YYYYMMDD>a` for that day; the value must be identical on all 7 pages.

- [ ] **Step 1: Write the failing checks**

```bash
P="index.html kinesiologia-embarazo/index.html recuperacion-postparto/index.html rehabilitacion-deportiva/index.html masoterapia/index.html 404.html resena/index.html"
rg -c 'href="/resena/"' $P                                         # expect index.html:2, each other file:1
rg -c 'href="https://maps.app.goo.gl/VTkPyoFcLfrFXraz5"' index.html # expect 1
rg -l '\?v=20261229a' $P                                           # expect no output
rg -c '\?v=20261229b' $P                                           # expect 2 on each of the 7 files
rg -n '[0-9][,.][0-9] de 5|[0-9]+ reseñas?\b|★' $P                 # expect no output (no hardcoded rating or count)
curl -sI https://maps.app.goo.gl/VTkPyoFcLfrFXraz5 | rg -i '^location:'   # expect a google.com/maps URL for Sabina's profile (contains 0x53193ecf5cd8e78f)
```

- [ ] **Step 2: Run them to see them fail**

Expected: the first three lines show the missing link and the old `?v=`.

- [ ] **Step 3: Add the review card to `index.html`**

Insert it after the `.verify` `</div>` inside the right column of `#sobre-mi`. The copy is spec §5.6 plus the approved link text, verbatim:

```html
          <div class="review-cta">
            <p>¿Te atendí? Tu reseña en Google ayuda a otras personas a encontrar atención a domicilio.</p>
            <a class="btn btn--secondary" href="/resena/">Recomiéndame en Google</a>
            <a class="review-cta__read" href="https://maps.app.goo.gl/VTkPyoFcLfrFXraz5" target="_blank" rel="noopener">Lee mis reseñas en Google</a>
          </div>
```

The card goes in the column, right below the registry check, not as the full-width row of spec §5.4. That row was sized for a list of reviews, which is now deferred. Here it joins the credentials → registry → reviews trust cluster.

- [ ] **Step 4: Add the footer link on all 7 pages**

In each footer "Contacto" `<ul>`, right after the Instagram `<li>` (`rg -n 'Instagram @kinesantecl' <file>`), add `<li><a href="/resena/">Recomiéndame en Google</a></li>`. In `resena/index.html`, give it `aria-current="page"`.

Decision on spec §5.4 ("service pages and 404 get the static CTA"): this footer link is the CTA on every page. The full card appears only on the home page, so service pages keep booking as their single main action.

- [ ] **Step 5: Add the `.review-cta` styles**

```css
  .review-cta { display: grid; gap: 0.75rem; justify-items: start; margin-top: 1rem; padding: 1.25rem 1.375rem; background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-m); }
  .review-cta__read { display: inline-flex; align-items: center; min-height: 2.75rem; font-weight: 700; }
```

- [ ] **Step 6: Bump `?v=` on all 7 pages**

```bash
sd -F '?v=20261229a' '?v=20261229b' $P
```

- [ ] **Step 7: Run the checks to see them pass, then look at the card**

Run the Step 1 block: every line matches. Take screenshots of `#sobre-mi` at 375 px and 1280 px wide: the card sits below the registry box with the same white card look, and the button and the link don't wrap awkwardly.

- [ ] **Step 8: Commit**

```bash
git add $P styles.css
git commit -m "feat(site): add Google review card on home and footer link on every page"
```

### Task 3 (PR 1): QR code and A6 print card

**Files:**
- Create: `assets/qr-resena.svg` (generated, never edited by hand)
- Create: `docs/print/tarjeta-resena.html`, plus the generated `docs/print/tarjeta-resena.png` and `docs/print/tarjeta-resena.pdf`

**Interfaces:**
- Consumes: the URL `https://sabinasalgado.cl/resena/`
- Produces: public `/assets/qr-resena.svg` (linked from the owner guide in Task 4); the print files for O5

- [ ] **Step 1: Write the failing checks**

```bash
command -v zbarimg || brew install zbar        # system tool, not a repo dependency
zbarimg --raw -q docs/print/tarjeta-resena.png                                   # expect exactly: https://sabinasalgado.cl/resena/
sips -g pixelWidth -g pixelHeight -g dpiWidth docs/print/tarjeta-resena.png      # expect width >= 1240, height >= 1748, dpiWidth 300
rg -a -o '/MediaBox \[[^\]]*\]' docs/print/tarjeta-resena.pdf                    # expect one A6 box: [0 0 298.07999 420]
curl -sI http://localhost:8787/assets/qr-resena.svg | rg -i '^(HTTP|content-type)'   # expect 200 and image/svg+xml
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8787/docs/print/tarjeta-resena.pdf   # expect 404 (not deployed)
```

The MediaBox is not exactly A6 (297.64 × 419.53 pt): Chrome rounds custom `@page` sizes up slightly when it prints to PDF, which leaves about 0.16 mm of white over A6. That is expected. Never hand-patch the PDF.

- [ ] **Step 2: Run them to see them fail**

Expected: no PNG or PDF yet; the SVG returns 404.

- [ ] **Step 3: Generate the QR SVG**

```bash
npx --yes qrcode@1.5.4 -t svg -e M -o assets/qr-resena.svg "https://sabinasalgado.cl/resena/"
```

Keep the default black-on-white colours and quiet zone: they scan most reliably.

- [ ] **Step 4: Write `docs/print/tarjeta-resena.html`**

A self-contained A6 portrait page: `@page { size: 105mm 148mm; margin: 0 }`, `html, body` 105×148 mm, white background, `print-color-adjust: exact`. Inline CSS uses the site colours (ink `#14234b`, blue `#2347a8`). `@font-face` loads `../../fonts/parkinsans-latin-var.woff2` and `../../fonts/atkinson-hyperlegible-next-latin-var.woff2`. Content, centred, in this order (verbatim):
- Heading, Parkinsans 600: `Recomiéndame en Google`
- `¿Te atendí? Tu reseña en Google ayuda a otras personas a encontrar atención a domicilio.`
- `<img src="../../assets/qr-resena.svg" alt="Código QR que abre sabinasalgado.cl/resena">` at 60 mm square
- `sabinasalgado.cl/resena`, for people who type it instead of scanning
- Two lines, no separator character (the site avoids "A · B" meta strings): `Sabina Salgado` (Parkinsans 600), then `Kinesióloga a domicilio`

No Google logo, no stars, no incentive.

- [ ] **Step 5: Render the PNG and the PDF**

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=5000 --force-device-scale-factor=3.125 --window-size=397,560 --screenshot="$PWD/docs/print/tarjeta-resena.png" "file://$PWD/docs/print/tarjeta-resena.html"
sips -s dpiWidth 300 -s dpiHeight 300 docs/print/tarjeta-resena.png
"$CHROME" --headless --disable-gpu --allow-file-access-from-files --virtual-time-budget=5000 --no-pdf-header-footer --print-to-pdf="$PWD/docs/print/tarjeta-resena.pdf" "file://$PWD/docs/print/tarjeta-resena.html"
```

- [ ] **Step 6: Run the checks to see them pass, including a small print**

Run the Step 1 block: every line matches. Then simulate a small print:

```bash
sips -Z 300 docs/print/tarjeta-resena.png --out "$SCRATCH/card-small.png" && zbarimg --raw -q "$SCRATCH/card-small.png"   # expect https://sabinasalgado.cl/resena/
```

Open the PNG and the PDF and look at them: the fonts loaded (not Arial), nothing is clipped, and there is one page.

- [ ] **Step 7: Commit**

```bash
git add assets/qr-resena.svg docs/print/
git commit -m "feat(reviews): add QR code and A6 print card for the review page"
```

### Task 4 (PR 1): Owner guide with the WhatsApp message

**Files:**
- Create: `docs/owner/resenas-google.md`. It is written for Sabina in neutral, professional Spanish with *tú*, and it is not deployed.

**Interfaces:**
- Consumes: `https://sabinasalgado.cl/resena/`, `https://sabinasalgado.cl/assets/qr-resena.svg`, `docs/print/tarjeta-resena.pdf`

- [ ] **Step 1: Write the failing check**

```bash
rg -F -c 'Hola, [nombre]. Gracias por confiar en mí para tu sesión. Si tienes un minuto, me ayudaría mucho tu opinión sincera en Google: así otras personas pueden encontrar atención a domicilio. Puedes dejarla aquí: https://sabinasalgado.cl/resena/ ¡Muchas gracias! Sabina' docs/owner/resenas-google.md   # expect 1
rg -n -P 'https://sabinasalgado\.cl/resena(?!/)' docs/owner/resenas-google.md                # expect no output
rg -n -i 'descuento|regalo|sorteo' docs/owner/resenas-google.md               # expect only the line that says not to offer them
```

- [ ] **Step 2: Run it to see it fail** (the file does not exist yet).

- [ ] **Step 3: Write the guide**

Sections, in this order:
1. **Mensaje para WhatsApp**: the exact message from the Step 1 check (spec §5.6, with the URL's trailing slash), in a code block so it copies cleanly.
2. **Cuándo enviarlo**: once to every patient, after their first session; current patients once, after their next session. Don't ask only the ones who were happy, and don't offer discounts or gifts in exchange (Google bans both). Use it as a WhatsApp Business quick reply: Configuración → Herramientas para la empresa → Respuestas rápidas, shortcut `/resena`.
3. **Código QR**: show `https://sabinasalgado.cl/assets/qr-resena.svg` on the phone, or print `docs/print/tarjeta-resena.pdf` (A6, 100% scale; ask whoever runs the site for the file).
4. **Responder reseñas**: reply to all of them, critical ones included, kindly. Never mention health details or anything about the treatment, even if the patient wrote it.
5. **Perfil de Google**: the O2 checklist.
6. **Mostrar reseñas en el sitio**: when there are about 10, let the site owner know.

- [ ] **Step 4: Run the check to see it pass.** Expected: `1`, then no output, then the single "no ofrezcas…" line.

- [ ] **Step 5: Commit**

```bash
git add docs/owner/resenas-google.md
git commit -m "docs(reviews): add owner guide with the WhatsApp review message"
```

### Task 5 (PR 1): Full verification and draft PR

**Files:** none changed. If a check fails, fix it in the task that owns the file, then repeat this task.

- [ ] **Step 1: Headers, routing and deploy surface**

```bash
B=http://localhost:8787
for p in / /resena/; do curl -sI "$B$p" | rg -i -c '^(strict-transport-security: max-age=31536000|x-content-type-options: nosniff|referrer-policy: strict-origin-when-cross-origin|x-frame-options: DENY|permissions-policy: camera=\(\), microphone=\(\), geolocation=\(\))'; done   # expect 5 and 5
curl -sI "$B/styles.css?v=20261229b" | rg -i '^cache-control'          # expect public, max-age=31536000, immutable
curl -s -o /dev/null -w '%{http_code}\n' "$B/docs/owner/resenas-google.md"   # expect 404
git diff --stat main -- wrangler.jsonc _headers .assetsignore            # expect no output
fd -H -d 1 '^(package\.json|_redirects)$' .                              # expect no output
```

- [ ] **Step 2: Lighthouse, compared with the Task 1 baseline**

Run the Task 1 Step 1 Lighthouse loop for `""`, `masoterapia/` and `resena/`, writing `lh-after-*.json`, and print the scores with the same `node -e` line.

Expected: `/` and `/masoterapia/` match the baseline (100/100/100/100, CLS 0). `/resena/` gets 100 for performance, accessibility and best practices, and CLS 0. In SEO, `audits["is-crawlable"].score === 0` (intentional noindex) and every other SEO audit scores 1.

- [ ] **Step 3: axe and reflow on all 7 pages**

In Chrome DevTools, for each of `/`, the 4 service pages, `/resena/` and `/no-existe` (the 404 page), at 375×667 and at 1280×800, evaluate:

```js
async () => {
  if (!window.axe) await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/axe-core@4.14.1/axe.min.js'; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  const { violations } = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
  return violations.map(v => `${v.id} (${v.nodes.length})`);
}
```

Expected: `[]` every time. Then, at 320×568 on `/` and `/resena/`, `document.documentElement.scrollWidth <= innerWidth` returns `true`.

- [ ] **Step 4: Placeholder gate (it must fail now)**

```bash
if rg -n 'PENDING_GOOGLE_REVIEW_LINK' --glob '!docs/**' .; then echo 'BLOCKED: placeholder still in the site, do not merge'; else echo 'OK: no placeholder'; fi
```

Expected now: one match in `resena/index.html` and `BLOCKED`.

- [ ] **Step 5: Push and open a draft PR against `main`**

```bash
git push -u origin feature/google-reviews-collection
gh pr create --draft --base main --title "feat(site): collect Google reviews (/resena/, review CTA, QR)" --body-file "$SCRATCH/pr-body.md"
```

The PR body covers what ships, the check results from Steps 1–3, and a checklist item: "Blocked on the owner's Google review link (O1); the placeholder gate must print OK before Ready for review". No AI attribution.

### Task 6 (PR 1, BLOCKED on O1): Link the button, hand over for merge, verify live

**Files:**
- Modify: `resena/index.html` (button `href` only)

- [ ] **Step 1: Rebase on `main`.** If `main` changed `styles.css` or `app.js` or their `?v=` since this branch, set a `?v=` value that has never been deployed, identical on all 7 pages, and re-run the Task 2 `?v=` checks.

- [ ] **Step 2: Validate the owner's link before using it**

```bash
curl -sI "<owner link>" | rg -i '^(HTTP|location)'
```

Expected: a 30x with a `location` on a `google.com` host (for example `search.google.com/local/writereview?...`). Anything else: stop and ask the owner. Never guess or build the link yourself.

- [ ] **Step 3: Replace the placeholder.** Use `sd -F 'PENDING_GOOGLE_REVIEW_LINK' '<owner link>' resena/index.html` (write any `&` in the link as `&amp;`).

- [ ] **Step 4: Run the placeholder gate from Task 5 Step 4.** Expected: `OK: no placeholder`.

- [ ] **Step 5: Click through locally.** Open `http://localhost:8787/resena/` and click the button. Expected: the same tab opens Google's "write a review" form for "Sabina Salgado — Kinesiología a Domicilio" (a sign-in prompt is fine).

- [ ] **Step 6: Commit, push, mark ready**

```bash
git add resena/index.html
git commit -m "feat(site): link the /resena/ button to the Google review form"
git push && gh pr ready
```

A human merges, because merging puts the change live.

- [ ] **Step 7: After the Workers Builds deploy, check production**

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://sabinasalgado.cl/resena/                                   # expect 200
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://sabinasalgado.cl/resena                    # expect 307 https://sabinasalgado.cl/resena/
curl -sI https://sabinasalgado.cl/resena/ | rg -i -c '^(strict-transport-security|x-content-type-options|referrer-policy|x-frame-options|permissions-policy):'   # expect 5
curl -s https://sabinasalgado.cl/ | rg -c 'v=20261229b'                                                     # expect 2 (use the Step 1 value if it changed)
curl -sI https://app.sabinasalgado.cl/ | rg -i '^(HTTP|location|strict-transport-security)' | diff - "$SCRATCH/app-host-before.txt"   # expect no output
```

Run PageSpeed Insights (mobile) on `https://sabinasalgado.cl/` and `https://sabinasalgado.cl/resena/`. Expected: same results as Task 5 Step 2. Then ask the owner to do O3.

---

## Deferred: display reviews on the site (revisit at about 10 reviews)

Not planned in detail; with 2 reviews, any display would show two cards. When the profile reaches about 10 reviews, re-decide between these options and then write a new plan:

- **A2, Worker + Places API (New):** spec §4–§5.5, §5.8–§5.13, the GCP rows in §6, §8 steps 2–3, and the §8b rows (Host check, rate limit, 32/day quota, fixture testing, two-PR rollout, pinning Wrangler in the build).
- **Third-party widget:** spec §4 option C and the anti-goal row in §2. Weigh it against the Lighthouse 100 / CLS 0 bar.
- **Google Places UI Kit:** new option, not yet in the spec. Evaluate cost, attribution and layout shift.

Notes from this planning round, so they are not lost:
1. The `aria-live="polite"` slot in §5.4 would make screen readers read the whole review list aloud while it is inserted offscreen; drop it.
2. Reserving `min-height` "after the fetch starts" while the slot is in view still shifts content, and collapsing it on a 204 shifts it again. Skipping the fetch when the slot is already in view is safer.
3. Inject a response only if it carries a marker header, so a misrouted 200 HTML page can never land in the slot.
4. `wrangler.jsonc` keeps no `main` until then.

# Links page (/links) with its own analytics: design

Date: 2026-12-04 · Branch: `links-page` · Status: approved by the owner, 2026-12-04
Repos touched: `gauravlonari.github.io` (the page), `backend` (psyMing API: ingest + stats),
`psyming` (the Links app and an MCP tool).
Visual reference: `docs/superpowers/mocks/links/links-final.html` (the agreed page; `links-v4.html`
is the earlier round) and `yuva-options.html` (option C chosen). Open them in a browser; they are mocks, not the build.

## Intent

A link-in-bio page for the owner's Instagram, in place of a Linktree. People arrive from
Instagram on a phone, mostly inside Instagram's own browser, and should in a few seconds find
the games, the latest video, the cause the owner supports, the work side and the socials.

The owner also wants to see what happens on it (visits, which cards get tapped, where people
spend time) inside their own psyMing app, without paying for anything.

It is a separate site in spirit: hosted by the portfolio at `/links`, but it shares no design
with the portfolio, and the portfolio never links to it.

## Goals

- One page at `https://gauravlonari.github.io/links`, fast in Instagram's in-app browser.
- Content comes from one typed data file; adding or editing a card is a data edit, while every
  card keeps its own designed look (no single fixed card template).
- Games are one section. Visible sections, in order, as in the mock: details, Games, A cause I
  support, Work, Find me on, footer. Videos and some cards exist in data but are hidden for now.
- English only (the Marathi switch was dropped); game names in English. Light and dark, following
  the phone.
- Self-hosted analytics into the psyMing backend, readable in a psyMing "Links" app and through
  the psyMing MCP server.

## Non-goals

- No CMS, admin screen or editor for the page. Editing is the data file plus a push.
- No third-party analytics, cookies, consent banner, ads or tracking pixels.
- No pulling Instagram posts automatically (Instagram blocks it).
- The portfolio's look, nav and sitemap stay unchanged.

## Anti-goals (would be a failure even if it works)

- Analytics that can fill the free MongoDB (512 MB, shared with everything in psyMing).
- Storing anything that identifies a person (IP address, persistent visitor id, cookie).
- A generic "list of platform buttons" page; it should lead with the owner's games.
- Invented facts on the page (numbers, dates, claims about the games or Yuva).

## Constraints

- Hosting: GitHub Pages, static Astro build, deployed by `.github/workflows/deploy.yml`. The repo
  is public, so Actions minutes are free (the billing block on the private repos does not apply;
  confirmed by today's successful deploy run).
- psyMing backend: Express on Vercel Hobby (shared daily deploy quota with the app; ship each
  repo's part as one PR), MongoDB Atlas free tier.
- `cors()` is global and open on the backend; the ingest route must check `Origin` itself.
- `navigator.sendBeacon` cannot send `application/json` cross-origin without a preflight, so the
  page sends `text/plain` and the route parses the raw body.
- Instagram's in-app browser: no reliable `mailto:`/downloads; links to YouTube and Play should
  be the forms that hand off to the native apps.
- Accessibility and craft floor from the review round: focus-visible on every control, tap
  targets 44px, text 12px minimum, tokens for every colour, `prefers-reduced-motion` honoured.

## Approaches considered

**Page look.** Six directions were mocked (classic stack, terminal, bento, editorial,
neo-brutalist, "now" page). The owner picked **bento**, with images and videos allowed as card
backgrounds. The palette is borrowed from Hanging Key Studios (near-black, cream, coral), since
the games lead the page. Reviewed with the taste, impeccable, motion and Hallmark skills; their
fixes are in the mock.

**Content source.** (a) Cards hand-written in the page, (b) one generic card template filled from
data, (c) **typed data where each entry names a card type and a look** (chosen). (a) makes edits
an HTML job; (b) is the "CRM with fixed UX" the owner ruled out. (c) keeps each card designed
and makes a new kind of card a one-time component.

**Analytics.** (1) **Own tracker into the psyMing backend** (chosen), (2) GoatCounter pulled into
psyMing, (3) GoatCounter now and own tracker later. Only (1) gives time per card and scroll depth
and keeps the data in psyMing. The free MongoDB size was the owner's concern; the storage plan
below bounds it.

## Part 1: the page (`gauravlonari.github.io`)

**Files**
- `src/pages/links/index.astro`: the page. Its own layout and stylesheet; imports nothing from the
  portfolio's styles or components.
- `src/data/links-page.ts`: all content. Shape:

  ```ts
  type Text = string;
  type Card = {
    id: string;              // stable, kebab-case; the analytics key
    type: 'studio' | 'tester' | 'play-dev' | 'video' | 'tile' | 'cause' | 'stack' | 'graph' | 'list';
    size: 'half' | 'wide';
    look?: 'surface' | 'cream' | 'coral' | 'cause' | 'media';
    href?: string;
    hidden?: boolean;        // kept in data, not rendered (and not tracked)
    // plus the fields each type needs (title, sub, icon, media, games[], steps[], ...)
  };
  type Section = { id: string; title: Text; hidden?: boolean; cards: Card[] };
  ```

  Each `type` is one Astro component under `src/components/links/`. A new kind of card means a new
  component; everything else is data.
- `src/assets/links/`: WebP copies of the game icons and screenshots (from
  `hangingkeystudios-site/dist`), brand icons as SVG with `icons-credits.json` (taste skill's
  `icons.mjs`, CC0/MIT), the Hanging Key Studios mark.
- `public/links/share.png`: 1200×630 link-preview image (owner photo + Gatebreak art).

**Cards (as agreed)**

| Section | Card | Type, size, look | Notes |
|---|---|---|---|
| top | Name, "Engineer by day. Creator by Night." (owner's wording, verbatim), initials badge | header | No photo, by the owner's choice: a coral rounded-square "GL" badge, tilted -4°, in the language of the game icons. |
| Games | Hanging Key Studios, Gatebreak, Kodebaaz | studio, wide | Game rows over their own gameplay, faded. Names in English. Both rows open the studio's English game pages (`/gatebreak`, `/kodebaaz/en`), each with "See it". |
| Games | Help Kodebaaz reach the Play Store | tester, wide, coral | Two steps: join the tester Google Group, then Kodebaaz's Play testing opt-in (`play.google.com/apps/testing/com.hangingkeystudios.kodebaaz`). The group is the shared `gatebreak-testers` group until Kodebaaz has its own (its Play Console guide says to reuse it). The only beta call to action on the page. |
| Games | All my games on Google Play | play-dev, wide | **Hidden.** |
| Videos | Latest video | video, wide, media | **Section hidden.** Filled at build time from the channel's RSS feed once shown. |
| Videos | Subscribe · Pinned reel | tile, half, cream / surface | **Section hidden.** Subscribe uses `?sub_confirmation=1`. |
| A cause I support | @yuva.social | cause, wide | Option C: "Young people, showing up for their city." set large, Follow button. |
| Work | Work portfolio | tile, wide, cream | Full row, arrow button on the right. |
| Work | Resume | tile, half | **Hidden.** `/resume.pdf`. |
| Work | What I build with | stack, wide | **Hidden.** Unity, React, TypeScript, Node.js, Go, Swift. |
| Work | On GitHub this year | graph, wide | **Hidden.** Contribution grid in studio coral, built at build time. |
| Work | psyMing · Say hello | tile, half, one row under the portfolio | Say hello copies the email (no `mailto:` in Instagram's browser). |
| Find me on | Instagram, X, LinkedIn, GitHub | socials | Real marks. |
| footer | Pune, India · Updated <month> | | Month from build date. |

**Theme.** Dark by default (studio palette), light via `prefers-color-scheme: light`. In light,
cream tiles turn dark so they never blend with the page. No manual theme toggle.

**Motion.** As reviewed: entrance once on load (360 ms, 40 ms stagger, `cubic-bezier(0.23,1,0.32,1)`),
press `scale(.97)` 160 ms, hover lift 2 px only under `(hover:hover) and (pointer:fine)`, game
screenshot zoom 1.03 on hover, the video poster drifts once (no infinite loop). Reduced motion:
opacity only.

**Build-time data (daily scheduled build).** Not needed at launch: the only cards that use it (latest
video, GitHub graph) are hidden. Built with the page but switched off until one is shown. Then: add `schedule: cron('30 1 * * *')` to `deploy.yml`.
At build:
- Latest video: `https://www.youtube.com/feeds/videos.xml?channel_id=<id>` → title, link,
  thumbnail. Channel id resolved once and kept in data.
- GitHub graph: the public contributions calendar for `gauravlonari` (GraphQL with the workflow's
  `GITHUB_TOKEN`, or the public calendar HTML).
- On any fetch failure the build uses the last values committed in
  `src/data/links-cache.json` and never fails the deploy.

**Tracking script** (inline, ~2 KB, no dependencies). See Part 2 for what it sends.

**Kept off the portfolio.** No link from any portfolio page; `/links` is left out of the
portfolio's sitemap; the page is still indexable.

## Part 2: ingest and stats (`backend`)

**Routes** (added to `routes/registry.ts`):
- `POST /api/links/visit`: no auth middleware (like `/health`). Body is `text/plain` JSON.
- `GET /api/links/stats?from=YYYY-MM-DD&to=YYYY-MM-DD`: `StandardMiddleware`, new scope
  `links.read`, listed in `SUPER_ADMIN_ONLY_SCOPES`.

**What the page sends** (two beacons per visit, one record):
- On load: `{ t: 'start', v: <random id for this page load>, theme, ref: document.referrer }`.
- On `visibilitychange` to hidden (and `pagehide`): `{ t: 'end', v, ms: visible time,
  scroll: max % reached, taps: [{ c: cardId, at: ms }], dwell: { cardId: ms visible ≥50% } }`.
  Dwell comes from an `IntersectionObserver` on each card. If the page becomes visible again and
  hides again, the next `end` replaces the previous totals for that `v`.
- The page-load id lives in memory only: nothing persists between visits.

**Server checks on every request**
- `Origin` must be `https://gauravlonari.github.io` (plus `http://localhost:4321` outside
  production); otherwise 204 and drop.
- Drop known crawlers and preview fetchers by user agent (Instagram/Facebook preview, WhatsApp,
  Twitterbot, Slackbot, headless browsers).
- Card ids must match `^[a-z0-9-]{1,40}$`; at most 40 ids per visit; a day's summary accepts at
  most 100 distinct card ids (later new ids are ignored).
- Payload over 4 KB is dropped.

**Derived on the server, never sent by the page**
- `source`: `instagram` (Instagram in-app user agent), `other-app`, `web` (referrer host),
  `direct`.
- `device`: phone / tablet / desktop from the user agent.
- `visitorHash`: HMAC-SHA256 of (IP + user agent) with a key derived from
  `LINKS_HASH_SECRET` + the date. Changes every day; the IP itself is never stored.
- `day` in Asia/Kolkata.

**Collections**

`linkvisits` (one per visit, ~0.5 KB):
`{ visitId, day, startedAt, endedAt?, source, refHost?, device, theme, visitorHash,
  durationMs?, maxScroll?, taps: [{ card, atMs }], dwell: { [card]: ms }, expiresAt }`
- TTL index on `expiresAt` = `startedAt` + **60 days** (owner's choice).
- Unique index on `visitId`.

`linkdays` (one per day, ~2–3 KB, kept forever):
`{ day, views, uniques, sources: {...}, devices: {...}, taps: { [card]: n },
  dwellMs: { [card]: ms }, durations: { lt5s, s5to15, s15to60, gt60 }, scroll: { p25, p50, p75, p100 },
  hours: [24] }`
- `start` → upsert the day with `$inc` views (and uniques when no other visit today has that
  `visitorHash`), sources, devices, hour.
- `end` → `$inc` taps, dwell, the duration and scroll buckets. A repeated `end` for the same
  visit adds only the difference from the stored visit, so totals are never double-counted.

**Storage bounds**
- Stored visits per day capped at **2,500**. Past the cap, `start` still counts the view in the
  day summary (uniques are not counted, since there is no record to compare against) and the
  visit record is not stored; that visit's `end` beacons are ignored.
- At most 30 stored visits per `visitorHash` per day.
- Worst case: 2,500 × 60 days × 0.5 KB ≈ **75 MB** of visit records; summaries ≈ 1 MB a year.
  Realistic traffic (50–500 visits a day) is 1.5–15 MB.
- With the cap raised to 5,000 the worst case would be 150 MB; the cap was lowered for the
  60-day retention to keep the 75 MB bound.

**Stats response.** `{ days: LinkDay[] (from the summaries, any range), recent: { totals for
the range within the last 60 days, median duration, tap rate per card (taps ÷ views), top
referrer hosts } }`. Aggregation runs on read; no cron.

**New env var:** `LINKS_HASH_SECRET` (Vercel project env and the local `.env` homes, never in
`.env.development`, which is tracked).

## Part 3: the Links app (`psyming`)

- A new app `Links` in `src/apps/Links/`, `superAdminOnly: true` in `appAccess`, registered in
  `src/config/constants/routes.js` like Jobhunt.
- Range picker: 7 days, 30 days, 60 days, all time (all time uses summaries only).
- Panels:
  1. Totals: views, unique visitors, share from Instagram, median time on page.
  2. Views per day (line), built on the Jobhunt `MetricsChart` pattern and the app theme's inks.
  3. Cards table: card, taps, tap rate, average seconds on screen; sorted by taps.
  4. Where they come from (sources) and on what (devices), as split bars.
  5. Time of day (24 bars) and how far people scroll (4 steps).
- Empty state when there is no data yet; error state when the stats call fails.
- MCP: a `links_stats` tool in `tools/mcp/lib/tools.mjs` calling the stats route (range
  argument, same token as the other tools), with a test in `test/tools.test.mjs`.

## Delivery order

1. Backend PR: models, both routes, scope, validations, tests, env var. Deploy and check one real
   `POST` from localhost reaches prod (per the prod-host check habit).
2. Page PR in this repo: the page, data file, assets, tracking script, scheduled build.
3. psyMing PR: the Links app and the MCP tool.
Each part is one PR to keep Vercel deploys down.

## Left to the builder

- Exact component markup and CSS, as long as it matches the mock and the craft floor.
- Which bot user-agent list to use and how the Instagram in-app browser is detected.
- How the contributions calendar is fetched (GraphQL vs HTML), with the cache fallback.
- Chart details in the Links app, within the existing chart pattern.

## Calls made in this design (not discussed with the owner)

- Daily stored-visit cap 2,500 (keeps the 75 MB bound with 60-day retention).
- No manual light/dark toggle; the page follows the phone.
- `/links` stays indexable but is left out of the portfolio sitemap.
- The Google Play developer-page card stays hidden until a URL is set.
- Days are counted in Asia/Kolkata.

## Needed from the owner before launch

- The pinned reel's URL, when the Videos section is shown.
- Confirm Kodebaaz's closed test uses the shared tester group, or send its own group link.

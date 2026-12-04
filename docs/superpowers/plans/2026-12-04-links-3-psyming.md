# Links analytics, part 3: the psyMing Links app and MCP tool — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An owner-only "Links" app in psyMing that charts the links page's visits, and a `links_stats` MCP tool so Claude can answer questions about them.

**Architecture:** One adapter call to `GET /api/links/stats`. Pure shaping in `src/apps/Links/utils.js`; presentational panels in their own files, drawn with the same hand-built SVG approach and theme inks as `src/apps/Jobhunt/MetricsChart.js`. The MCP tool reuses the server's existing `api.get` and is tested with its `fakeApi` harness.

**Tech Stack:** React 18, styled-components, react-redux (not needed here: local state only), dayjs, Vitest + Testing Library; MCP server on Node with zod.

**Repo:** `~/repos/psyming`. Branch `feat/links-app` from `main`, after `git pull`.

**Spec:** `~/repos/gauravlonari.github.io/docs/superpowers/specs/2026-12-04-links-page-design.md` (Part 3).

**Depends on:** part 1 merged and deployed (the stats route exists).

## Global Constraints

- The app and the tool are owner only: route marked `superAdminOnly: true`; the backend scope is `links.read` (SUPER_ADMIN only).
- Range options exactly: 7 days, 30 days, 60 days, all time. All time reads summaries only (`recent` may be `null`).
- Days are Asia/Kolkata `YYYY-MM-DD` strings as the API sends them; don't re-zone them.
- Stats response shape (from part 1, inside the usual `{ data }` envelope):
  `{ days: LinkDay[], recent: { from, to, views, uniques, medianMs, cards: [{ card, taps, tapRate, avgVisibleMs }], refHosts: [{ host, visits }] } | null }`
  where `LinkDay = { day, views, uniques, sources, devices, taps, dwellMs, durations: { lt5s, s5to15, s15to60, gt60 }, scroll: { p25, p50, p75, p100 }, hours: number[24] }`.
- Colours only from the theme (`theme.color.*`); series that share a panel differ by more than colour (dash or label), as in `MetricsChart.js`.
- One PR (Vercel Hobby quota is shared with the backend).

## Review Focus

1. **No data yet** (`days: []`, all zeros): an empty state that says the links page has had no visits in this range, not a blank chart. → Task 2 test `shows the empty state`.
2. **Stats call fails** (network, 403, 500): a notice with a retry, no crash. → Task 2 test `shows an error with retry`.
3. **All time beyond 60 days** (`recent: null`): totals and the views chart from summaries; the cards table and referrers say they cover only the last 60 days. → Task 2 test `all time without recent`.
4. **Gaps between days** (no visits on some days): the views chart leaves gaps on the date axis instead of squeezing days together. → Task 1 test `fills missing days with zero`.
5. **Card ids the page no longer has** (a card was hidden or renamed): they still list, by id, without breaking labels. → Task 1 test `labels unknown cards by id`.

---

### Task 1: Adapter and shaping utilities

**Files:**
- Modify: `src/adapters/index.js` (`ENDPOINTS.linksStats: (from, to) => \`/links/stats?from=${from}&to=${to}\``, `export const fetchLinksStats = (from, to) => get(ENDPOINTS.linksStats(from, to))`)
- Create: `src/apps/Links/utils.js`
- Test: `src/apps/Links/__tests__/utils.spec.js`, `src/adapters/__tests__/` (add one case to the existing adapters spec)

**Interfaces:**
- Produces:
  - `RANGES = [{ key: '7d', label: '7 days', days: 7 }, { key: '30d', label: '30 days', days: 30 }, { key: '60d', label: '60 days', days: 60 }, { key: 'all', label: 'All time', days: null }]`
  - `rangeFor(key, today = dayjs()): { from: string, to: string }` — `all` starts at `'2026-12-01'` (`LINKS_EPOCH`).
  - `totals(stats): { views, uniques, instagramShare, medianMs }` — from summaries when `recent` is null (median then `null`).
  - `dailySeries(days, from, to): { day: string, views: number, uniques: number }[]` — one entry per calendar day in the range, missing days as zero.
  - `cardRows(recent): { id, label, taps, tapRate, avgSeconds }[]` sorted by taps.
  - `CARD_LABELS` (`studio: 'Studio card'`, `studio-gatebreak: 'Gatebreak row'`, `studio-kodebaaz: 'Kodebaaz row'`, `tester: 'Tester drive'`, `cause-yuva: 'Yuva'`, `portfolio: 'Work portfolio'`, `psyming: 'psyMing'`, `hello: 'Say hello'`, `social-instagram`/`-x`/`-linkedin`/`-github`) and `labelFor(id)` falling back to the id.
  - `splits(days): { sources: [{ key, count, share }], devices: [...], hours: number[24], scroll: { p25, p50, p75, p100 } }` summed across days.

- [ ] **Step 1: Write the failing tests** — `rangeFor('7d', dayjs('2026-12-10'))` → `{ from: '2026-12-04', to: '2026-12-10' }`; `rangeFor('all', …).from === '2026-12-01'`; `fills missing days with zero` (days for 4th and 6th, range 4th–6th → three entries, the 5th zero); `totals` with `recent: null` sums summaries and gives `medianMs: null`; `instagramShare` = instagram source ÷ views (0 when no views); `labels unknown cards by id` (`labelFor('old-card') === 'old-card'`); `splits` sums `hours` element-wise; adapter builds `/links/stats?from=2026-12-04&to=2026-12-10`.
- [ ] **Step 2: Run** `npx vitest run src/apps/Links src/adapters` — FAIL.
- [ ] **Step 3: Implement** the adapter lines and `utils.js`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(links): stats adapter and shaping helpers`.

### Task 2: The Links app

**Files:**
- Create: `src/apps/Links/index.js`, `src/apps/Links/ViewsChart.js`, `src/apps/Links/Breakdowns.js` (sources, devices, hours, scroll), `src/apps/Links/CardsTable.js`, `src/apps/Links/styles.js`
- Modify: `src/config/constants/routes.js` (lazy route `links`, `name: 'Links'`, `title: 'Links page'`, `info: 'Visits to the links page'`, `icon: LinksIcon`, `superAdminOnly: true`, its own sidebar row), `src/components/icons/index.js` (`LinksIcon`, same construction as the neighbouring icons)
- Test: `src/apps/Links/__tests__/Links.spec.js`, `ViewsChart.spec.js`

**Interfaces:**
- Consumes: `fetchLinksStats`, every export of Task 1.
- Produces: default export `Links` (the route element). `ViewsChart({ series })`, `CardsTable({ rows, limitedToRecent })`, `Breakdowns({ splits })`.

Layout, top to bottom: range tabs (`Tabs` primitive) → four totals (Views, Unique visitors, From Instagram, Median time on page) → Views per day (`ViewsChart`, views solid, uniques dashed, `role="region"` named "Views over time", with a table fallback like `MetricsTable`) → Cards (`CardsTable`) → Where from / On what (`Breakdowns` split bars) → Time of day (24 bars) and How far people scroll (4 steps). Loading uses `Skeleton`; errors use `Notice` with a Retry `Button`; empty uses `EmptyState`.

- [ ] **Step 1: Write the failing tests** (adapter mocked with `vi.mock('../../../adapters')`, rendered inside `ThemeProvider` with `getTheme('light')` as `MetricsChart.spec.js` does): renders the four totals from a fixture; switching to `30 days` calls `fetchLinksStats` with that range; `shows the empty state` for `days: []`; `shows an error with retry` (first call rejects, Retry calls again and renders data); `all time without recent` shows totals and a note "Card taps cover the last 60 days" above the cards table; `ViewsChart` draws one point per day in the series and is reachable as the region "Views over time".
- [ ] **Step 2: Run** `npx vitest run src/apps/Links` — FAIL.
- [ ] **Step 3: Implement** the components and route entry; follow `MetricsChart.js` for axes, `niceMax` and the table fallback.
- [ ] **Step 4: Run** `npx vitest run` (whole suite, so routes and app-access tests still pass), `npm run lint:changed`, `npm run format:check:changed`, `npm run typecheck` — PASS.
- [ ] **Step 5: Look** — `npm start`, sign in as the owner, open Links in light and dark at 390 px and desktop; check a non-owner account doesn't see the app.
- [ ] **Step 6: Commit** `feat(links): Links app with visits, cards and sources`.

### Task 3: MCP tool `links_stats`

**Files:**
- Modify: `tools/mcp/lib/tools.mjs` (new entry next to `jobhunt_runs`), `tools/mcp/README.md` (one line in the tool list)
- Test: `tools/mcp/test/tools.test.mjs`

**Interfaces:**
- Produces: tool `links_stats`, `title: 'Links page stats'`, description "Visits to the owner's links page: views, unique visitors, sources, and taps per card. Owner only.", input `{ days: z.number().int().min(1).max(400).optional() }` (default 7), annotations `READ`. Output:
  `{ from, to, views, uniques, instagramShare, medianSeconds | null, topCards: [{ card, taps, tapRate }] (≤10), topReferrers: [{ host, visits }] (≤5) }`.
  The range is computed in Asia/Kolkata (`to` = today there, `from` = `to - (days - 1)`).

- [ ] **Step 1: Write the failing tests** with `fakeApi`: `GET /links/stats?from=…&to=…` returning a fixture → the tool's summary as above; a 403 → `isError: true` with `{ error: 'Unauthorized', status: 403 }` (same as `jobhunt_runs`); `recent: null` → `medianSeconds: null`, `topCards: []`.
- [ ] **Step 2: Run** `cd tools/mcp && npm test` — FAIL.
- [ ] **Step 3: Implement** the tool entry.
- [ ] **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Commit** `feat(mcp): links_stats tool`.

### Task 4: Ship

- [ ] **Step 1:** `npx vitest run && npm run build && (cd tools/mcp && npm test)` — all pass.
- [ ] **Step 2:** Push, open one PR titled `feat(links): Links app and links_stats tool`. If Actions is blocked by billing, run the full local checks (whole Vitest suite, eslint and Prettier on changed files, `npm run build`, typecheck, MCP tests, a screen check) and post them as a PR comment, then squash-merge with that subject.
- [ ] **Step 3:** After the production deploy, open psyMing → Links and confirm the visit from part 2's launch check shows; ask the MCP tool "how did my links page do this week".

# Links analytics, part 1: backend ingest and stats — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public, storage-bounded endpoint that records visits to the links page, and an owner-only stats endpoint that reads them back.

**Architecture:** `POST /api/links/visit` takes `text/plain` JSON beacons (`start`, `end`), derives source, device, day and a daily-rotating visitor hash on the server, writes one `linkvisits` record per visit (TTL 60 days) and `$inc`s one `linkdays` summary per day. `GET /api/links/stats` aggregates both for a date range. Pure helpers live apart from the service so they are unit-tested without Mongo.

**Tech Stack:** Express, TypeScript, Mongoose, express-validator, Jest, mongodb-memory-server (smoke).

**Repo:** `~/repos/backend` (psyMing API). Branch `feat/links-analytics` from `main`, after `git pull`.

**Spec:** `~/repos/gauravlonari.github.io/docs/superpowers/specs/2026-12-04-links-page-design.md` (Part 2).

## Global Constraints

- Visit records expire **60 days** after `startedAt` (TTL index on `expiresAt`).
- At most **2,500** stored visits per day; at most **30** stored visits per `visitorHash` per day.
- Payload over **4 KB** is dropped. Card ids match `^[a-z0-9-]{1,40}$`; at most **40** ids per visit; a day summary accepts at most **100** distinct card ids.
- Allowed `Origin`: `https://gauravlonari.github.io`; also `http://localhost:4321` when `NODE_ENV !== 'production'`.
- Days and hours are counted in **Asia/Kolkata**.
- Never store an IP address. `visitorHash` = HMAC-SHA256(IP + user agent) keyed by `LINKS_HASH_SECRET` + the day.
- The visit route always answers **204** with no body, whatever happens (accepted, dropped or invalid).
- New env var `LINKS_HASH_SECRET` (Vercel project env; local `.env.dev`). Never commit its value.
- One PR for this whole part (Vercel Hobby shares one daily build quota with the app).

## Review Focus

1. **Repeated or out-of-order `end` beacons** (page hidden, shown, hidden again; `end` with no `start`): totals must never double-count and nothing throws. → Task 3 tests `end twice adds only the difference` and `end without a start is ignored`.
2. **A visit across Kolkata midnight**: its `end` must add to the day its `start` was counted on. → Task 3 test `end counts on the start's day`.
3. **Garbage in** (non-JSON, wrong type, missing or foreign Origin, 5 KB body, a bot user agent): 204, nothing stored, no 500. → Task 2 tests on `parseBeacon` and Task 4 smoke tests.
4. **Stats with no data, `from` after `to`, or a range older than 60 days**: empty `days`, `recent` with zeros, or a 400 for a bad range; never a 500. → Task 5 tests.
5. **Cap edges**: the 2,501st visit of a day and the 31st from one visitor still count a view but store nothing, and their `end` is ignored. → Task 3 test `past the daily cap`.

---

### Task 1: Models

**Files:**
- Create: `src/app/models/LinksRepo.ts`
- Test: `src/app/models/__tests__/LinksRepo.spec.ts`

**Interfaces:**
- Produces: `LinkVisitRepo`, `LinkDayRepo` (mongoose models `linkvisit`, `linkday`), types `ILinkVisit`, `ILinkDay`, constants `LINKS_RETENTION_DAYS = 60`, `SOURCES = ['instagram','other-app','web','direct'] as const`, `DEVICES = ['phone','tablet','desktop'] as const`, `THEMES = ['dark','light'] as const`.

`linkvisits` fields (spec, Part 2): `visitId` (unique), `day` (`YYYY-MM-DD`), `startedAt`, `endedAt` (null), `source`, `refHost` (null), `device`, `theme`, `visitorHash`, `durationMs` (0), `maxScroll` (0), `taps: [{ card, atMs }]`, `dwell: Map<string, number>`, `expiresAt`. Indexes: `{ visitId: 1 }` unique, `{ expiresAt: 1 }` with `expireAfterSeconds: 0`, `{ day: 1, visitorHash: 1 }`.

`linkdays` fields: `day` (unique), `views`, `uniques`, `sources`, `devices`, `taps`, `dwellMs` (Maps of numbers), `durations: { lt5s, s5to15, s15to60, gt60 }`, `scroll: { p25, p50, p75, p100 }`, `hours: [Number]` (length 24, zeros), `cardCount` (distinct card ids seen, for the 100 cap). `versionKey: false` on both, as in `FuelRepo.ts`.

- [ ] **Step 1: Write the failing test** — `LinksRepo.spec.ts` asserts from the schemas (no database): `LinkVisitRepo.schema.indexes()` contains `[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]` and `[{ visitId: 1 }, { unique: true }]`; `new LinkDayRepo({ day: '2026-12-04' }).hours` has length 24, all 0; `LINKS_RETENTION_DAYS === 60`.
- [ ] **Step 2: Run** `npx jest src/app/models/__tests__/LinksRepo.spec.ts` — FAIL, module not found.
- [ ] **Step 3: Implement** `src/app/models/LinksRepo.ts` with the fields and indexes above.
- [ ] **Step 4: Run** the same command — PASS.
- [ ] **Step 5: Commit** `feat(links): visit and day models with a 60-day TTL`.

### Task 2: Pure helpers (derive and parse)

**Files:**
- Create: `src/app/services/LinksService/derive.ts`
- Test: `src/app/services/__tests__/LinksDerive.spec.ts`

**Interfaces:**
- Consumes: constants from Task 1.
- Produces:
  - `type StartBeacon = { t: 'start'; v: string; theme: 'dark' | 'light'; ref: string }`
  - `type EndBeacon = { t: 'end'; v: string; ms: number; scroll: number; taps: { c: string; at: number }[]; dwell: Record<string, number> }`
  - `parseBeacon(raw: string | undefined): StartBeacon | EndBeacon | null`
  - `isAllowedOrigin(origin: string | undefined, env: string | undefined): boolean`
  - `isBot(ua: string): boolean`
  - `sourceOf(ua: string, ref: string): Source` and `refHostOf(ref: string): string | null`
  - `deviceOf(ua: string): Device`
  - `kolkataDay(at: Date): string` (`YYYY-MM-DD`) and `kolkataHour(at: Date): number`
  - `visitorHash(ip: string, ua: string, day: string, secret: string): string` (hex)
  - `durationBucket(ms: number): 'lt5s' | 's5to15' | 's15to60' | 'gt60'`
  - `scrollBucket(pct: number): 'p25' | 'p50' | 'p75' | 'p100'` (below 25 counts as `p25`)
  - `CARD_ID = /^[a-z0-9-]{1,40}$/`, `MAX_BODY_BYTES = 4096`

- [ ] **Step 1: Write the failing tests**, one `it` each:
  - `parseBeacon` returns `null` for `undefined`, `'nope'`, `'[]'`, a 4,097-byte string, `{t:'start'}` without `v`, `v` longer than 64 or with characters outside `[A-Za-z0-9-]`, `theme` other than dark/light, `ms` negative or above 86,400,000, `scroll` outside 0–100, a card id `'Bad_ID'`, more than 40 taps, more than 40 dwell keys.
  - `parseBeacon` keeps a valid `end` and drops nothing from it: `{t:'end',v:'a1',ms:1200,scroll:80,taps:[{c:'tester',at:900}],dwell:{tester:700}}` round-trips.
  - `isAllowedOrigin('https://gauravlonari.github.io','production')` true; `'http://localhost:4321'` false in production, true in `'development'`; `undefined` false.
  - `isBot` true for `facebookexternalhit/1.1`, `WhatsApp/2.23`, `Twitterbot/1.0`, `Slackbot-LinkExpanding`, `HeadlessChrome/131`; false for an Instagram in-app UA (`... Instagram 312.0.0.0 ...`).
  - `sourceOf`: Instagram UA → `instagram`; UA with `FBAN`/`FBAV` or `Line/` → `other-app`; normal UA with ref `https://t.co/x` → `web` and `refHostOf` → `t.co`; empty ref → `direct`.
  - `deviceOf`: iPhone UA → `phone`; iPad UA → `tablet`; Android UA without `Mobile` → `tablet`; Mac Chrome → `desktop`.
  - `kolkataDay(new Date('2026-12-04T18:29:00Z'))` → `'2026-12-04'`; `('2026-12-04T18:31:00Z')` → `'2026-12-05'`; `kolkataHour` of the latter → `0`.
  - `visitorHash` is stable for the same inputs, differs when the day differs, and never contains the IP.
  - `durationBucket(4999)` → `lt5s`, `(5000)` → `s5to15`, `(60001)` → `gt60`; `scrollBucket(10)` → `p25`, `(100)` → `p100`.
- [ ] **Step 2: Run** `npx jest src/app/services/__tests__/LinksDerive.spec.ts` — FAIL.
- [ ] **Step 3: Implement** `derive.ts`. Use `crypto.createHmac('sha256', secret + day)`; `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })` for the day; plain regexes for the user agents.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(links): parse beacons and derive source, device, day and visitor hash`.

### Task 3: LinksService.record

**Files:**
- Create: `src/app/services/LinksService/index.ts`
- Test: `src/app/services/__tests__/LinksService.spec.ts` (mock `../../models/LinksRepo` with `jest.mock`, as `FeedbackService.spec.ts` does)

**Interfaces:**
- Consumes: Task 1 models, Task 2 helpers.
- Produces: `class LinksService { record(beacon: StartBeacon | EndBeacon, ctx: { ip: string; ua: string; now: Date }): Promise<void> }` and constants `DAILY_VISIT_CAP = 2500`, `PER_VISITOR_CAP = 30`, `MAX_CARDS_PER_DAY = 100`.

Behaviour:
- `start`: day = `kolkataDay(now)`. Upsert the day: `$inc` `views`, `sources.<s>`, `devices.<d>`, `hours.<h>`. If no visit with this `visitorHash` exists that day, also `$inc` `uniques`. Store the visit only if the day has fewer than `DAILY_VISIT_CAP` visits and this hash fewer than `PER_VISITOR_CAP`; `expiresAt = startedAt + 60 days`. A duplicate `visitId` is ignored.
- `end`: find the visit by `visitId`; none → return. Compute the delta against the stored visit (new taps beyond the stored count, dwell increase per card, duration and scroll buckets moved from the old bucket to the new one), `$inc` that delta on **the visit's own `day`**, then save the new totals on the visit and set `endedAt`. Card ids new to the day are only added while `cardCount < MAX_CARDS_PER_DAY`.

- [ ] **Step 1: Write the failing tests**, one `it` each:
  - `start` stores a visit with `expiresAt` 60 days after `now` and increments `views`, `uniques`, `sources.instagram`, `devices.phone`, `hours.<h>` on the day.
  - a second `start` from the same visitor that day increments `views` but not `uniques`.
  - `past the daily cap`: with 2,500 visits already stored that day, `start` increments `views` and stores nothing; its `end` is then ignored.
  - with 30 visits stored for that hash, `start` stores nothing.
  - `end twice adds only the difference`: first `end` taps `[tester]` dwell `{tester:700}` ms 4000; second `end` taps `[tester, cause]` dwell `{tester:900}` ms 7000 → the day receives `taps.tester +1`, `taps.cause +1`, `dwellMs.tester +900` in total, and `durations.lt5s` back to net 0 with `s5to15` net +1.
  - `end without a start is ignored` (no visit found → no day update).
  - `end counts on the start's day`: visit stored with `day: '2026-12-04'`, `end` at `2026-12-04T18:45:00Z` updates day `'2026-12-04'`.
  - a day at `cardCount` 100 ignores a new card id but still counts known ones.
- [ ] **Step 2: Run** `npx jest src/app/services/__tests__/LinksService.spec.ts` — FAIL.
- [ ] **Step 3: Implement** `record`, with the delta as a small pure function `endDelta(stored, next)` exported from `derive.ts` (add its own test in `LinksDerive.spec.ts`).
- [ ] **Step 4: Run** both specs — PASS.
- [ ] **Step 5: Commit** `feat(links): record visits into capped visit records and daily totals`.

### Task 4: Visit route, body parser and env

**Files:**
- Create: `src/app/controllers/LinksController/index.ts`
- Modify: `src/app/configs/bodyParser.ts` (text parser for this route), `src/app/configs/env.ts` (`linksHashSecret: 'LINKS_HASH_SECRET'`), `src/app/constants/Routes.ts` (`linksVisit = '/links/visit'`, `linksStats = '/links/stats'`), `src/app/routes/registry.ts` (`getLinksRoutes()`), `src/app/routes/index.ts` (register it), `src/app/constants/Scopes.ts` (`'links.visit': [ROLES.USER, ROLES.ADMIN]`, unused by middleware but required by the Scopes test if it checks every route's scope).
- Test: `src/app/controllers/__tests__/LinksController.spec.ts`, `scripts/smoke/api.spec.ts`

**Interfaces:**
- Consumes: `LinksService.record`, `parseBeacon`, `isAllowedOrigin`, `isBot`.
- Produces: `LinksController.visit(req, res)`; route `POST /api/links/visit`, `middlewares: []` like `/health`.

`bodyParser.ts`: when `req.method === 'POST' && /^\/api\/links\/visit\/?$/.test(req.path)`, use `express.text({ type: '*/*', limit: '4kb' })` instead of JSON; an over-limit body must not produce an error response (catch the parser's 413 and answer 204).
Controller: drop (204) unless `isAllowedOrigin(req.headers.origin, process.env.NODE_ENV)`, not `isBot(ua)`, and `parseBeacon(req.body)` is not null; otherwise `await service.record(...)` with `ip` from `x-forwarded-for` (first entry) or `req.ip`, then 204. Errors from `record` are logged and still answer 204.

- [ ] **Step 1: Write the failing tests** — controller spec (service mocked): valid beacon from the allowed origin calls `record` once and answers 204; foreign origin, bot UA, and `'not json'` each answer 204 without calling `record`; `record` throwing still answers 204. Smoke spec additions: `POST /api/links/visit` with `Content-Type: text/plain`, `Origin: http://localhost:4321` and a valid `start` → 204; same with a 5,000-byte body → 204; `GET /api/links/stats` without a token → 403.
- [ ] **Step 2: Run** `npx jest src/app/controllers/__tests__/LinksController.spec.ts` and `npm run smoke` — FAIL.
- [ ] **Step 3: Implement** the controller, parser branch, env key, route constants and registration.
- [ ] **Step 4: Run** both, plus `npm test` (the Scopes and route-registry tests must still pass) — PASS.
- [ ] **Step 5: Commit** `feat(links): public visit beacon route`.

### Task 5: Stats route

**Files:**
- Modify: `src/app/services/LinksService/index.ts` (add `stats`), `src/app/controllers/LinksController/index.ts` (add `stats`), `src/app/routes/registry.ts`, `src/app/constants/Scopes.ts` (`'links.read': []`, and add `'links.read'` to `SUPER_ADMIN_ONLY_SCOPES`)
- Create: `src/app/validations/LinksValidations/index.ts`
- Test: `src/app/services/__tests__/LinksService.spec.ts`, `src/app/validations/__tests__/LinksValidations.spec.ts`

**Interfaces:**
- Produces: `LinksService.stats(from: string, to: string, now: Date): Promise<LinksStats>` where
  ```ts
  type LinksStats = {
    days: ILinkDay[];                      // ascending by day, only days that exist
    recent: {
      from: string; to: string;            // the part of the range inside the last 60 days
      views: number; uniques: number; medianMs: number;
      cards: { card: string; taps: number; tapRate: number; avgVisibleMs: number }[]; // sorted by taps desc
      refHosts: { host: string; visits: number }[];                                   // top 10
    } | null;                              // null when the range is entirely older than 60 days
  };
  ```
  `tapRate = taps / views` over the range (0 when views is 0); `avgVisibleMs = dwellMs / views`.
- Route `GET /api/links/stats?from&to`, `middlewares: StandardMiddleware`, `scope: 'links.read'`. Consumed by part 3 (psyMing app and MCP tool) exactly as above, inside the standard `SuccessResponse` envelope.

- [ ] **Step 1: Write the failing tests** — validations: `from`/`to` must be `YYYY-MM-DD`, `from <= to`, span at most 400 days, else 400. Service: no days in range → `{ days: [], recent: { ...zeros, cards: [], refHosts: [] } }`; a range entirely before `now - 60 days` → `recent: null`; three visits with durations 1s, 4s, 9s → `medianMs: 4000`; cards sorted by taps with `tapRate` computed from views. Scopes test: `'links.read'` is in `SUPER_ADMIN_ONLY_SCOPES`.
- [ ] **Step 2: Run** the three specs — FAIL.
- [ ] **Step 3: Implement** `stats` (summaries with `LinkDayRepo.find`, recent figures with one aggregation on `linkvisits`), the validation chain, and the route.
- [ ] **Step 4: Run** `npm test` and `npm run smoke` — PASS.
- [ ] **Step 5: Commit** `feat(links): owner-only stats over daily totals and recent visits`.

### Task 6: Ship

- [ ] **Step 1:** `npm run build` — exits 0.
- [ ] **Step 2:** Add `LINKS_HASH_SECRET` (a fresh 32-byte random hex) to the Vercel project's env and to local `.env.dev`; confirm `.env.dev` is not tracked (`git ls-files .env.dev` prints nothing).
- [ ] **Step 3:** Push, open one PR titled `feat(links): visit analytics for the links page`. If Actions is blocked by billing, run `npm test` and `npm run smoke` locally and post the results as a PR comment, then squash-merge with that one-line subject.
- [ ] **Step 4:** After the production deploy, from a terminal: `curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: text/plain' -H 'Origin: https://gauravlonari.github.io' --data '{"t":"start","v":"smoke-1","theme":"dark","ref":""}' https://psymingbackend.vercel.app/api/links/visit` prints `204` (this counts one view on today's summary), and the Vercel check on the merge does not say "rate limited".

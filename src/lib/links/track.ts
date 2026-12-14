// The links page's visit tracker: the bookkeeping only, with the clock and
// the network passed in, so it is tested without a browser. It sends a
// `start` once, and on every hide an `end` with cumulative totals (visible
// time, taps with where on the card they landed, taps on no card, time each
// card spent on screen, deepest scroll); the server counts only what is new. No cookies, no storage: the visit id lives in
// memory for this page load only.

export type Send = (body: string) => void;
type Theme = 'dark' | 'light';
type Options = { visitId: string; theme: Theme; ref: string; now: () => number; send: Send };

export const MAX_IDS = 40;
export const MAX_MISSES = 20;
export const MAX_BYTES = 4096;
type Point = { x: number; y: number };
const bytes = (text: string) => new TextEncoder().encode(text).length;

export function createTracker({ visitId, theme, ref, now, send }: Options) {
  let started = false;
  let shownAt: number | null = null; // the page is visible since then
  let visibleMs = 0;
  let maxScroll = 0;
  const taps: ({ c: string; at: number } & Partial<Point>)[] = [];
  const misses: Point[] = [];
  const dwell = new Map<string, number>();
  const onScreen = new Map<string, number | null>(); // card → visible since (null while the page is hidden)

  const elapsed = () => visibleMs + (shownAt === null ? 0 : now() - shownAt);
  const settle = (card: string, at: number) => {
    const since = onScreen.get(card);
    if (since === null || since === undefined) return;
    if (dwell.has(card) || dwell.size < MAX_IDS) dwell.set(card, (dwell.get(card) ?? 0) + (at - since));
  };

  const endBody = () => {
    const payload = {
      t: 'end',
      v: visitId,
      ms: Math.round(elapsed()),
      scroll: maxScroll,
      taps: [...taps],
      dwell: Object.fromEntries([...dwell].map(([card, ms]) => [card, Math.round(ms)])),
      ...(misses.length ? { misses: [...misses] } : {}),
    };
    // Stay under the server's 4 KB: drop the taps on no card, then the
    // smallest dwell entries, then the latest taps.
    let body = JSON.stringify(payload);
    if (bytes(body) > MAX_BYTES && payload.misses) {
      delete payload.misses;
      body = JSON.stringify(payload);
    }
    const byTime = Object.entries(payload.dwell).sort((a, b) => a[1] - b[1]);
    while (bytes(body) > MAX_BYTES && byTime.length) {
      delete payload.dwell[byTime.shift()![0]];
      body = JSON.stringify(payload);
    }
    while (bytes(body) > MAX_BYTES && payload.taps.length) {
      payload.taps.pop();
      body = JSON.stringify(payload);
    }
    return body;
  };

  return {
    start() {
      if (started) return;
      started = true;
      shownAt = now();
      send(JSON.stringify({ t: 'start', v: visitId, theme, ref }));
    },
    /** A tap on a card; `at` is where on it, 0–100 % of its width and height. */
    tap(card: string, at?: Point | null) {
      if (taps.length >= MAX_IDS) return;
      taps.push(at ? { c: card, at: Math.round(elapsed()), x: at.x, y: at.y } : { c: card, at: Math.round(elapsed()) });
    },
    /** A tap on no card: 0–100 % of the page column's width and height. */
    miss(at: Point | null) {
      if (at && misses.length < MAX_MISSES) misses.push({ x: at.x, y: at.y });
    },
    visible(card: string, isVisible: boolean) {
      const at = now();
      if (isVisible) {
        if (!onScreen.has(card) || onScreen.get(card) === null) onScreen.set(card, shownAt === null ? null : at);
      } else {
        settle(card, at);
        onScreen.delete(card);
      }
    },
    scrolled(pct: number) {
      maxScroll = Math.max(maxScroll, Math.min(100, Math.max(0, Math.round(pct))));
    },
    hide() {
      if (!started || shownAt === null) return;
      const at = now();
      for (const card of onScreen.keys()) {
        settle(card, at);
        onScreen.set(card, null);
      }
      visibleMs += at - shownAt;
      shownAt = null;
      send(endBody());
    },
    show() {
      if (!started || shownAt !== null) return;
      shownAt = now();
      for (const card of onScreen.keys()) onScreen.set(card, shownAt);
    },
  };
}

/** Sends with sendBeacon, falling back to a keepalive fetch; never throws. */
export function beaconSender(url: string, nav: Navigator, fetchFn: typeof fetch): Send {
  const type = 'text/plain;charset=UTF-8';
  return (body) => {
    try {
      if (typeof nav.sendBeacon === 'function' && nav.sendBeacon(url, new Blob([body], { type }))) return;
    } catch {
      // fall through to fetch
    }
    try {
      void Promise.resolve(
        fetchFn(url, { method: 'POST', body, keepalive: true, mode: 'no-cors', headers: { 'Content-Type': type } })
      ).catch(() => undefined);
    } catch {
      // tracking never breaks the page
    }
  };
}

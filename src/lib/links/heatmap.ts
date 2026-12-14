// The links page's heatmap mode (/links/?heatmap), shown inside psyMing's
// Links app: the rules only, kept apart from the DOM so they are tested
// without a browser. psyMing posts the numbers; the page draws them over
// its own cards. The page never fetches anything in this mode and never
// records a visit.

export type CardStat = { label?: string; taps: number; tapRate: number; avgVisibleMs: number };
export type Reach = { depth: number; share: number }; // share of visitors who scrolled past `depth` % of the page
export type Spot = { card: string; x: number; y: number };
export type Miss = { x: number; y: number };
export type HeatmapData = {
  views: number;
  range: string;
  cards: Record<string, CardStat>;
  reached: Reach[];
  spots: Spot[];
  misses: Miss[];
};

export const MESSAGE_READY = 'links-heatmap:ready';
export const MESSAGE_DATA = 'links-heatmap:data';

// psyMing in production, and its dev server on this machine.
const PARENTS = /^(https:\/\/psyming\.vercel\.app|http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?)$/;
export const isAllowedParent = (origin: string): boolean => PARENTS.test(origin);

const num = (x: unknown, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const CARD = /^[a-z0-9-]{1,40}$/;
const MAX_POINTS = 5000;

/** The posted data when it has the expected shape; null for anything else. */
export function parseHeatmapData(raw: unknown): HeatmapData | null {
  if (!obj(raw) || !num(raw.views) || typeof raw.range !== 'string' || !obj(raw.cards)) return null;
  const cards: Record<string, CardStat> = {};
  for (const [id, s] of Object.entries(raw.cards)) {
    if (!CARD.test(id) || !obj(s) || !num(s.taps) || !num(s.tapRate, 1) || !num(s.avgVisibleMs)) return null;
    cards[id] = {
      taps: s.taps,
      tapRate: s.tapRate,
      avgVisibleMs: s.avgVisibleMs,
      ...(typeof s.label === 'string' ? { label: s.label.slice(0, 60) } : {}),
    };
  }
  const list = (x: unknown) => (Array.isArray(x) ? x.slice(0, MAX_POINTS) : null);
  const reached = list(raw.reached);
  const spots = list(raw.spots ?? []);
  const misses = list(raw.misses ?? []);
  if (!reached || !spots || !misses) return null;
  if (!reached.every((r) => obj(r) && num(r.depth, 100) && num(r.share, 1))) return null;
  if (!spots.every((p) => obj(p) && typeof p.card === 'string' && CARD.test(p.card) && num(p.x, 100) && num(p.y, 100)))
    return null;
  if (!misses.every((p) => obj(p) && num(p.x, 100) && num(p.y, 100))) return null;
  return {
    views: raw.views,
    range: raw.range.slice(0, 40),
    cards,
    reached: (reached as Reach[]).map(({ depth, share }) => ({ depth, share })).sort((a, b) => a.depth - b.depth),
    spots: (spots as Spot[]).map(({ card, x, y }) => ({ card, x, y })),
    misses: (misses as Miss[]).map(({ x, y }) => ({ x, y })),
  };
}

// Cool to hot: pale yellow, orange, coral, deep red.
const STOPS: [number, number, number][] = [
  [255, 233, 168],
  [247, 164, 60],
  [228, 70, 47],
  [142, 27, 13],
];
export function heatColor(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const seg = c * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(seg));
  const f = seg - i;
  return STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * f)) as [number, number, number];
}

const seconds = (ms: number) => `${Math.round(ms / 1000)}s`;
const pct = (share: number) => `${Math.round(share * 100)}%`;

/** A card's label: "4 taps · 14% · 5s", or just the tap count on a small card. */
export function cardLabel(stat: CardStat | undefined, small: boolean): string {
  const taps = stat?.taps ?? 0;
  if (small) return String(taps);
  const time = seconds(stat?.avgVisibleMs ?? 0);
  if (!taps) return `0 taps · ${time}`;
  return `${taps} tap${taps === 1 ? '' : 's'} · ${pct(stat!.tapRate)} · ${time}`;
}

/** Share of visitors who scrolled down to `depth` % of the page (100 % for the top). */
export function reachedShare(reached: Reach[], depth: number): number {
  let share = 1;
  for (const r of reached) if (depth > r.depth) share = r.share;
  return share;
}

/** The scroll lines: every depth but the very bottom, labelled with its share. */
export const scrollLines = (reached: Reach[]) =>
  reached.filter((r) => r.depth > 0 && r.depth < 100).map((r) => ({ depth: r.depth, label: pct(r.share) }));

// Few taps read better as dots; many blend into heat.
export const HEAT_FROM = 60;
export const spotStyle = (points: number) => (points >= HEAT_FROM ? 'heat' : 'dots');

/** The rows of a card's popover. */
export function popoverRows(stat: CardStat | undefined, views: number, reachedShareAtCard: number): [string, string][] {
  const taps = stat?.taps ?? 0;
  return [
    ['Taps', `${taps} of ${views} view${views === 1 ? '' : 's'} (${pct(stat?.tapRate ?? 0)})`],
    ['On screen', `${((stat?.avgVisibleMs ?? 0) / 1000).toFixed(1)}s avg`],
    ['Scrolled to', `${pct(reachedShareAtCard)} of visitors`],
  ];
}

/** Where a tap landed inside a box, as whole 0–100 percentages; null when it can't be placed. */
export function pointIn(
  box: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number
): { x: number; y: number } | null {
  if (!(box.width > 0 && box.height > 0) || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  return { x: clamp(((clientX - box.left) / box.width) * 100), y: clamp(((clientY - box.top) / box.height) * 100) };
}

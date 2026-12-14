import {
  MESSAGE_DATA,
  MESSAGE_READY,
  type HeatmapData,
  cardLabel,
  heatColor,
  isAllowedParent,
  parseHeatmapData,
  popoverRows,
  reachedShare,
  scrollLines,
  spotStyle,
} from '../lib/links/heatmap';

// /links/?heatmap: the page as psyMing's heatmap. psyMing posts the numbers
// (taps, time on screen, scroll, where taps landed) and this draws them over
// the page's own cards, in layers from the bottom up: scroll fade, card
// tints, tap spots, scroll lines, card labels, and a card's popover. The
// page is read-only here: links and buttons do nothing, a tap on a card
// opens its numbers. Loaded only in this mode; it never sends anything.

document.documentElement.classList.add('hm');

const style = document.createElement('style');
style.textContent = `
  .hm *, .hm *::before, .hm *::after { animation: none !important; transition: none !important; }
  .hm .t:hover, .hm .s:hover, .hm .t:active, .hm .s:active, .hm .game:hover .bg { transform: none !important; }
  .hm a, .hm button { cursor: default !important; }
  .hm [data-card] { cursor: pointer !important; }
  #hm-layer { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 50; font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; }
  #hm-layer > * { position: absolute; }
  .hm-shade { left: 0; right: 0; background: #0d0c0a; z-index: 0; }
  .hm-card { box-sizing: border-box; z-index: 1; }
  .hm-card.zero { border: 2px dashed var(--muted); }
  #hm-spots { left: 0; top: 0; z-index: 2; }
  .hm-line { left: 0; right: 0; border-top: 2px dashed color-mix(in srgb, var(--text) 50%, transparent); z-index: 3; }
  .hm-line span { position: absolute; left: 0; top: -9px; padding: 3px 4px; border-radius: 4px; background: #14110f; color: #f4efe4; font-size: 10px; }
  .hm-pill { z-index: 4; padding: 5px 7px; border-radius: 999px; background: #14110f; color: #f4efe4; white-space: nowrap;
             box-shadow: 0 2px 6px rgba(0,0,0,.3); font-variant-numeric: tabular-nums; }
  .hm-pill.zero { background: var(--bg); color: var(--muted); border: 1px dashed var(--muted); }
  .hm-pop { z-index: 5; width: 240px; padding: 12px 14px; border-radius: 12px; background: #14110f; color: #f4efe4;
            box-shadow: 0 10px 26px rgba(0,0,0,.4); font: 400 13px/1.45 var(--body); }
  .hm-pop b { display: block; font: 700 15px/1.25 var(--display); margin-bottom: 6px; }
  .hm-pop div { display: flex; justify-content: space-between; gap: 10px; }
  .hm-pop span:last-child { font: 700 12px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; text-align: right; }
  .hm-pop small { display: block; margin-top: 8px; color: #bdb5a6; font-size: 11px; }
`;
document.head.appendChild(style);

let data: HeatmapData | null = null;
let openCard: string | null = null;

const column = () => document.querySelector<HTMLElement>('main') ?? document.body;
const pageHeight = () => document.documentElement.scrollHeight;
const pageWidth = () => document.documentElement.clientWidth;
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-card]')].filter((el) => el.getClientRects().length);
const box = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
};
const add = (layer: HTMLElement, cls: string, css: Partial<CSSStyleDeclaration>, text?: string) => {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, css);
  if (text !== undefined) el.textContent = text;
  layer.appendChild(el);
  return el;
};
const px = (n: number) => `${n}px`;

function layer(): HTMLElement {
  let l = document.getElementById('hm-layer');
  if (!l) {
    l = document.createElement('div');
    l.id = 'hm-layer';
    document.body.appendChild(l);
  }
  l.style.width = px(pageWidth());
  l.style.height = px(pageHeight());
  l.replaceChildren();
  return l;
}

function drawSpots(l: HTMLElement, d: HeatmapData) {
  const byId = new Map(cards().map((el) => [el.dataset.card!, box(el)]));
  const col = box(column());
  const points: [number, number][] = [];
  for (const s of d.spots) {
    const b = byId.get(s.card);
    if (b) points.push([b.x + (b.w * s.x) / 100, b.y + (b.h * s.y) / 100]);
  }
  for (const m of d.misses) points.push([col.x + (col.w * m.x) / 100, col.y + (col.h * m.y) / 100]);
  if (!points.length) return;

  const W = pageWidth();
  const H = pageHeight();
  const ratio = Math.min(2, devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.id = 'hm-spots';
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  Object.assign(canvas.style, { width: px(W), height: px(H) });
  l.appendChild(canvas);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(ratio, ratio);

  const heat = spotStyle(points.length) === 'heat';
  const R = heat ? 26 : 34;
  const strength = heat ? 0.16 : 0.55;
  for (const [x, y] of points) {
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(0,0,0,${strength})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  // colour the accumulated intensity on the heat ramp
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3] / 255;
    if (!a) continue;
    const [r, gg, b] = heatColor(Math.min(1, a * 1.25));
    p[i] = r;
    p[i + 1] = gg;
    p[i + 2] = b;
    // fade with the intensity itself: a floor here gave every blob a hard rim
    p[i + 3] = Math.min(215, Math.round(Math.sqrt(a) * 255));
  }
  g.putImageData(img, 0, 0);
  if (!heat) {
    g.fillStyle = '#14110f';
    for (const [x, y] of points) {
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function draw() {
  if (!data) return;
  const d = data;
  const l = layer();
  const H = pageHeight();

  // 1. scroll fade: each band as dark as the share who never got to it
  let top = 0;
  let seen = 1;
  for (const r of [...d.reached, { depth: 100, share: 0 }]) {
    const y = Math.min(H, (r.depth / 100) * H);
    if (y > top) add(l, 'hm-shade', { top: px(top), height: px(y - top), opacity: String((1 - seen) * 0.4) });
    top = y;
    seen = r.share;
  }

  // 2. card tints, coloured by taps
  const max = Math.max(1, ...Object.values(d.cards).map((s) => s.taps));
  const labels: [HTMLElement, ReturnType<typeof box>, boolean][] = [];
  for (const el of cards()) {
    const stat = d.cards[el.dataset.card!];
    const b = box(el);
    const tint = add(l, 'hm-card', {
      left: px(b.x),
      top: px(b.y),
      width: px(b.w),
      height: px(b.h),
      borderRadius: getComputedStyle(el).borderRadius,
    });
    const taps = stat?.taps ?? 0;
    if (taps) {
      const [r, g, bl] = heatColor(taps / max);
      tint.style.background = `rgba(${r},${g},${bl},.16)`;
      tint.style.border = `2px solid rgb(${r},${g},${bl})`;
    } else tint.classList.add('zero');
    const small = b.w < 120;
    const pill = document.createElement('div');
    pill.className = `hm-pill${taps ? '' : ' zero'}`;
    pill.textContent = cardLabel(stat, small);
    labels.push([pill, b, small]);
  }

  // 3. where taps landed
  drawSpots(l, d);

  // 4. scroll lines
  for (const line of scrollLines(d.reached)) {
    const el = add(l, 'hm-line', { top: px((line.depth / 100) * H) });
    const tag = document.createElement('span');
    tag.textContent = line.label;
    el.appendChild(tag);
  }

  // 5. card labels, on top of everything but a popover
  for (const [pill, b, small] of labels) {
    Object.assign(pill.style, {
      top: px(b.y - 11),
      left: px(small ? b.x + b.w / 2 : b.x + b.w - 8),
      transform: small ? 'translateX(-50%)' : 'translateX(-100%)',
    });
    l.appendChild(pill);
  }

  // 6. the open card's numbers
  if (openCard) {
    const el = cards().find((c) => c.dataset.card === openCard);
    if (el) popover(l, d, el);
  }
}

function popover(l: HTMLElement, d: HeatmapData, el: HTMLElement) {
  const id = el.dataset.card!;
  const stat = d.cards[id];
  const b = box(el);
  const share = reachedShare(d.reached, ((b.y + b.h / 2) / pageHeight()) * 100);
  const pop = add(l, 'hm-pop', { left: px(Math.max(8, Math.min(pageWidth() - 248, b.x + b.w / 2 - 120))) });
  const title = document.createElement('b');
  title.textContent = stat?.label ?? id;
  pop.appendChild(title);
  for (const [k, v] of popoverRows(stat, d.views, share)) {
    const row = document.createElement('div');
    const a = document.createElement('span');
    const c = document.createElement('span');
    a.textContent = k;
    c.textContent = v;
    row.append(a, c);
    pop.appendChild(row);
  }
  const foot = document.createElement('small');
  foot.textContent = `${d.range} · tap anywhere to close`;
  pop.appendChild(foot);
  const below = b.y + b.h + 8;
  pop.style.top = px(below + pop.offsetHeight < pageHeight() ? below : Math.max(8, b.y - 8 - pop.offsetHeight));
}

// Read-only: nothing on the page reacts; a tap on a card toggles its numbers.
const swallow = (e: Event) => {
  e.preventDefault();
  e.stopPropagation();
};
document.addEventListener(
  'click',
  (e) => {
    swallow(e);
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-card]');
    const id = el?.dataset.card ?? null;
    openCard = id && id !== openCard ? id : null;
    draw();
  },
  true
);
for (const type of ['auxclick', 'dblclick', 'submit', 'keydown'] as const)
  document.addEventListener(type, (e) => (type !== 'keydown' || (e as KeyboardEvent).key === 'Enter' ? swallow(e) : undefined), true);

// Redraw whenever the layout settles or changes: fonts, images, size.
let frame = 0;
const redraw = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
};
document.fonts?.ready.then(redraw).catch(() => undefined);
document.querySelectorAll('img').forEach((img) => img.complete || img.addEventListener('load', redraw, { once: true }));
if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(column());
addEventListener('resize', redraw);

// The numbers come from psyMing, the page that shows this one, and only from it.
addEventListener('message', (e) => {
  if (parent === window || e.source !== parent || !isAllowedParent(e.origin)) return;
  const msg = e.data as { type?: unknown; data?: unknown } | null;
  if (!msg || msg.type !== MESSAGE_DATA) return;
  const parsed = parseHeatmapData(msg.data);
  if (!parsed) return;
  data = parsed;
  redraw();
});
if (parent !== window) parent.postMessage({ type: MESSAGE_READY }, '*');

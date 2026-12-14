import { describe, expect, it } from 'vitest';
import {
  HEAT_FROM,
  cardLabel,
  heatColor,
  isAllowedParent,
  parseHeatmapData,
  pointIn,
  popoverRows,
  reachedShare,
  scrollLines,
  spotStyle,
} from './heatmap';

const valid = {
  views: 29,
  range: 'Last 7 days',
  cards: { tester: { label: 'Tester drive', taps: 4, tapRate: 4 / 29, avgVisibleMs: 4900 } },
  reached: [{ depth: 50, share: 0.55 }, { depth: 25, share: 0.86 }, { depth: 75, share: 0.31 }],
  spots: [{ card: 'tester', x: 40, y: 60 }],
  misses: [{ x: 10, y: 3 }],
};

describe('isAllowedParent', () => {
  it.each(['https://psyming.vercel.app', 'http://localhost:5173', 'http://localhost', 'http://127.0.0.1:3000'])(
    'accepts %s',
    (o) => expect(isAllowedParent(o)).toBe(true)
  );
  it.each(['https://psyming.vercel.app.evil.com', 'https://evil.com', 'http://psyming.vercel.app', 'null', 'https://x.vercel.app'])(
    'refuses %s',
    (o) => expect(isAllowedParent(o)).toBe(false)
  );
});

describe('parseHeatmapData', () => {
  it('keeps valid data, scroll depths in order', () => {
    const d = parseHeatmapData(valid)!;
    expect(d.reached.map((r) => r.depth)).toEqual([25, 50, 75]);
    expect(d.cards.tester.label).toBe('Tester drive');
    expect(d.spots).toEqual([{ card: 'tester', x: 40, y: 60 }]);
  });
  it('treats missing spots and misses as none (an older backend)', () => {
    const { spots, misses, ...rest } = valid;
    expect(parseHeatmapData(rest)).toMatchObject({ spots: [], misses: [] });
  });
  it.each([
    ['nothing', null],
    ['no views', { ...valid, views: -1 }],
    ['a bad card id', { ...valid, cards: { 'Bad Id': valid.cards.tester } }],
    ['a tap rate over 1', { ...valid, cards: { tester: { ...valid.cards.tester, tapRate: 2 } } }],
    ['a spot off its card', { ...valid, spots: [{ card: 'tester', x: 140, y: 1 }] }],
    ['a miss that is not a point', { ...valid, misses: [{ x: 'a', y: 1 }] }],
    ['a depth over 100', { ...valid, reached: [{ depth: 120, share: 0.5 }] }],
  ])('refuses %s', (_l, raw) => expect(parseHeatmapData(raw)).toBeNull());
});

describe('cardLabel', () => {
  const stat = { taps: 4, tapRate: 4 / 29, avgVisibleMs: 4900 };
  it('gives taps, share of views and time on screen', () => expect(cardLabel(stat, false)).toBe('4 taps · 14% · 5s'));
  it('says one tap, not one taps', () => expect(cardLabel({ ...stat, taps: 1 }, false)).toMatch(/^1 tap ·/));
  it('says 0 taps with the time for an untapped card', () =>
    expect(cardLabel({ taps: 0, tapRate: 0, avgVisibleMs: 2600 }, false)).toBe('0 taps · 3s'));
  it('gives only the count on a small card, and 0 for a card with no numbers', () => {
    expect(cardLabel(stat, true)).toBe('4');
    expect(cardLabel(undefined, true)).toBe('0');
  });
});

describe('scroll', () => {
  const reached = parseHeatmapData(valid)!.reached;
  it('everyone sees the top; deeper bands get the share who scrolled past', () => {
    expect(reachedShare(reached, 10)).toBe(1);
    expect(reachedShare(reached, 30)).toBe(0.86);
    expect(reachedShare(reached, 60)).toBe(0.55);
    expect(reachedShare(reached, 90)).toBe(0.31);
  });
  it('labels a line at each depth with its share', () =>
    expect(scrollLines(reached)).toEqual([
      { depth: 25, label: '86%' },
      { depth: 50, label: '55%' },
      { depth: 75, label: '31%' },
    ]));
});

describe('drawing', () => {
  it('runs cool to hot and clamps', () => {
    expect(heatColor(0)).toEqual([255, 233, 168]);
    expect(heatColor(1)).toEqual([142, 27, 13]);
    expect(heatColor(5)).toEqual(heatColor(1));
    expect(heatColor(Number.NaN)).toEqual(heatColor(0));
  });
  it('shows dots for a few taps and heat for many', () => {
    expect(spotStyle(13)).toBe('dots');
    expect(spotStyle(HEAT_FROM)).toBe('heat');
  });
  it("words a card's popover", () =>
    expect(popoverRows({ taps: 3, tapRate: 3 / 29, avgVisibleMs: 5400 }, 29, 1)).toEqual([
      ['Taps', '3 of 29 views (10%)'],
      ['On screen', '5.4s avg'],
      ['Scrolled to', '100% of visitors'],
    ]));
});

describe('pointIn', () => {
  const card = { left: 100, top: 200, width: 200, height: 100 };
  it('places a tap as whole percentages of the box', () => expect(pointIn(card, 150, 275)).toEqual({ x: 25, y: 75 }));
  it('clamps a tap just outside the box onto its edge', () => expect(pointIn(card, 90, 310)).toEqual({ x: 0, y: 100 }));
  it('places nothing in an empty box or without coordinates', () => {
    expect(pointIn({ ...card, width: 0 }, 150, 250)).toBeNull();
    expect(pointIn(card, Number.NaN, 250)).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { beaconSender, createTracker } from './track';

const setup = () => {
  let t = 1_000;
  const sent: Record<string, unknown>[] = [];
  const tracker = createTracker({
    visitId: 'v-1',
    theme: 'dark',
    ref: 'https://l.instagram.com/',
    now: () => t,
    send: (body) => sent.push(JSON.parse(body)),
  });
  return { tracker, sent, advance: (ms: number) => (t += ms) };
};

describe('createTracker', () => {
  it('sends where on the card each tap landed, and taps on no card', () => {
    const { tracker, sent } = setup();
    tracker.start();
    tracker.tap('tester', { x: 40, y: 60 });
    tracker.tap('hello');
    tracker.miss({ x: 10, y: 3 });
    tracker.miss(null);
    tracker.hide();
    expect(sent[1]).toMatchObject({
      taps: [{ c: 'tester', at: 0, x: 40, y: 60 }, { c: 'hello', at: 0 }],
      misses: [{ x: 10, y: 3 }],
    });
  });

  it('sends no misses field when nothing was missed, and keeps at most 20', () => {
    const { tracker, sent } = setup();
    tracker.start();
    tracker.hide();
    expect(sent[1]).not.toHaveProperty('misses');
    tracker.show();
    for (let n = 0; n < 25; n++) tracker.miss({ x: n, y: n });
    tracker.hide();
    expect((sent[2] as { misses: unknown[] }).misses).toHaveLength(20);
  });

  it('sends the start once, even when asked twice', () => {
    const { tracker, sent } = setup();
    tracker.start();
    tracker.start();
    expect(sent).toEqual([{ t: 'start', v: 'v-1', theme: 'dark', ref: 'https://l.instagram.com/' }]);
  });

  it('sends cumulative totals on every hide, counting only visible time', () => {
    const { tracker, sent, advance } = setup();
    tracker.start();
    tracker.visible('tester', true);
    advance(3000);
    tracker.tap('tester');
    tracker.hide();
    advance(10_000); // in another app
    tracker.show();
    advance(2000);
    tracker.hide();
    const [, first, second] = sent;
    expect(first).toMatchObject({ t: 'end', v: 'v-1', ms: 3000, taps: [{ c: 'tester', at: 3000 }], dwell: { tester: 3000 } });
    expect(second).toMatchObject({ t: 'end', ms: 5000, dwell: { tester: 5000 } });
    expect((second as { taps: unknown[] }).taps).toHaveLength(1);
  });

  it('stops a card’s time when it leaves the screen', () => {
    const { tracker, sent, advance } = setup();
    tracker.start();
    tracker.visible('cause-yuva', true);
    advance(1500);
    tracker.visible('cause-yuva', false);
    advance(4000);
    tracker.hide();
    expect(sent[1]).toMatchObject({ dwell: { 'cause-yuva': 1500 }, ms: 5500 });
  });

  it('keeps at most 40 taps', () => {
    const { tracker, sent } = setup();
    tracker.start();
    for (let k = 0; k < 41; k++) tracker.tap('studio');
    tracker.hide();
    expect((sent[1] as { taps: unknown[] }).taps).toHaveLength(40);
  });

  it('keeps the deepest scroll, within 0 to 100', () => {
    const { tracker, sent } = setup();
    tracker.start();
    tracker.scrolled(60);
    tracker.scrolled(130);
    tracker.scrolled(20);
    tracker.hide();
    expect(sent[1]).toMatchObject({ scroll: 100 });
  });

  it('never sends more than 4 KB, even with 40 taps and 40 long card ids', () => {
    let body = '';
    const tracker = createTracker({ visitId: 'v'.repeat(64), theme: 'light', ref: '', now: () => 0, send: (b) => (body = b) });
    tracker.start();
    for (let k = 0; k < 45; k++) {
      const id = `${'c'.repeat(38)}${String(k).padStart(2, '0')}`;
      tracker.visible(id, true);
      tracker.tap(id);
    }
    tracker.hide();
    expect(new TextEncoder().encode(body).length).toBeLessThanOrEqual(4096);
  });
});

describe('beaconSender', () => {
  const url = 'https://psymingbackend.vercel.app/api/links/visit';

  it('uses sendBeacon with a text/plain body when it works', () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    const fetchFn = vi.fn();
    beaconSender(url, { sendBeacon } as unknown as Navigator, fetchFn)('{"t":"start"}');
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const [to, blob] = sendBeacon.mock.calls[0];
    expect(to).toBe(url);
    expect((blob as Blob).type.toLowerCase()).toBe('text/plain;charset=utf-8');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it.each([
    ['is missing', {}],
    ['refuses', { sendBeacon: () => false }],
  ])('falls back to fetch when sendBeacon %s', (_label, nav) => {
    const fetchFn = vi.fn().mockResolvedValue(undefined);
    beaconSender(url, nav as unknown as Navigator, fetchFn)('{"t":"start"}');
    expect(fetchFn).toHaveBeenCalledWith(url, {
      method: 'POST',
      body: '{"t":"start"}',
      keepalive: true,
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    });
  });

  it('never throws, even when both ways fail', () => {
    const nav = { sendBeacon: () => { throw new Error('blocked'); } } as unknown as Navigator;
    const fetchFn = vi.fn(() => { throw new Error('offline'); });
    expect(() => beaconSender(url, nav, fetchFn as unknown as typeof fetch)('x')).not.toThrow();
  });
});

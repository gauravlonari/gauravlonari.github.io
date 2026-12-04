import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { loadFeeds } from './load-feeds';

const cache = { video: null, contributions: null };
const xml = readFileSync(join(import.meta.dirname, '__fixtures__', 'youtube.xml'), 'utf8');

describe('loadFeeds', () => {
  it('fetches nothing unless LINKS_FETCH is 1, and returns the cache', async () => {
    const fetchFn = vi.fn();
    expect(await loadFeeds({ env: {}, fetchFn, cache, channelId: 'UC123' })).toEqual(cache);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('reads the latest video when switched on', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, text: async () => xml });
    const feeds = await loadFeeds({ env: { LINKS_FETCH: '1' }, fetchFn, cache, channelId: 'UC123' });
    expect(fetchFn).toHaveBeenCalledWith('https://www.youtube.com/feeds/videos.xml?channel_id=UC123');
    expect(feeds.video?.url).toBe('https://www.youtube.com/watch?v=NEWEST1234a');
  });

  it('keeps the cached values when a fetch fails, and never throws', async () => {
    const cached = { video: { title: 'old', url: 'https://www.youtube.com/watch?v=x', thumb: '', published: '' }, contributions: [[0]] };
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await loadFeeds({ env: { LINKS_FETCH: '1', GITHUB_TOKEN: 't' }, fetchFn, cache: cached, channelId: 'UC123' })).toEqual(cached);
  });
});

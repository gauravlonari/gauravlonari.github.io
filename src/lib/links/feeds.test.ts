import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contributionLevels, parseYoutubeFeed } from './feeds';

const fixture = (name: string) => readFileSync(join(import.meta.dirname, '__fixtures__', name), 'utf8');

describe('parseYoutubeFeed', () => {
  it('takes the newest video: its title, link and thumbnail', () => {
    expect(parseYoutubeFeed(fixture('youtube.xml'))).toEqual({
      title: 'Building a space runner & its gates',
      url: 'https://www.youtube.com/watch?v=NEWEST1234a',
      thumb: 'https://i2.ytimg.com/vi/NEWEST1234a/hqdefault.jpg',
      published: '2026-12-01T10:00:00+00:00',
    });
  });

  it.each([['broken XML', '<feed><entry><title>'], ['a feed with no videos', '<feed></feed>'], ['nothing', '']])(
    'answers null for %s',
    (_label, xml) => {
      expect(parseYoutubeFeed(xml)).toBeNull();
    }
  );
});

describe('contributionLevels', () => {
  it('reads a year of weeks as levels 0 to 3', () => {
    const weeks = contributionLevels(JSON.parse(fixture('contributions.json')))!;
    expect(weeks).toHaveLength(53);
    expect(weeks[0]).toHaveLength(7);
    expect(weeks[52]).toHaveLength(3);
    expect(weeks.flat().every((level) => [0, 1, 2, 3].includes(level))).toBe(true);
    expect(weeks[0]).toEqual([0, 1, 1, 2, 3, 0, 1]);
  });

  it.each([['not an object', 'nope'], ['the wrong shape', { data: {} }], ['nothing', null]])(
    'answers null for %s',
    (_label, json) => {
      expect(contributionLevels(json)).toBeNull();
    }
  );
});

import { describe, expect, it } from 'vitest';
import { profile, sections } from '../../data/links-page';
import type { Section } from './types';
import { cardIds, visibleSections } from './visible';

const tile = (id: string, hidden = false) => ({ id, type: 'tile' as const, size: 'half' as const, title: id, sub: '', hidden });

describe('visibleSections', () => {
  it('hidden cards and empty sections disappear, in order', () => {
    const input: Section[] = [
      { id: 'a', title: 'A', cards: [tile('a1'), tile('a2', true)] },
      { id: 'b', title: 'B', cards: [tile('b1', true)] },
      { id: 'c', title: 'C', hidden: true, cards: [tile('c1')] },
      { id: 'd', title: 'D', cards: [tile('d1')] },
    ];
    expect(visibleSections(input).map((s) => [s.id, s.cards.map((c) => c.id)])).toEqual([
      ['a', ['a1']],
      ['d', ['d1']],
    ]);
  });
});

describe('the page content', () => {
  it('tracks exactly the visible cards, the game rows and the socials', () => {
    expect(cardIds(sections)).toEqual([
      'studio',
      'studio-gatebreak',
      'studio-kodebaaz',
      'tester',
      'cause-yuva',
      'portfolio',
      'psyming',
      'hello',
      'social-instagram',
      'social-x',
      'social-linkedin',
      'social-github',
    ]);
  });

  it('uses ids the analytics endpoint accepts', () => {
    for (const id of cardIds(sections)) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it('keeps the owner’s tagline word for word', () => {
    expect(profile.tagline).toBe('Engineer by day. Creator by Night.');
  });

  it('keeps the hidden cards in the data', () => {
    const all = sections.flatMap((s) => s.cards.map((c) => c.id));
    expect(all).toEqual(expect.arrayContaining(['play-dev', 'video-latest', 'subscribe', 'pinned-reel', 'resume', 'stack', 'github']));
  });
});

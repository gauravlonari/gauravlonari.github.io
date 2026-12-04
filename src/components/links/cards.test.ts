import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import { sections } from '../../data/links-page';
import type { Card as CardData } from '../../lib/links/types';
import Card from './Card.astro';

let container: AstroContainer;
const find = (id: string): CardData => {
  const card = sections.flatMap((s) => s.cards).find((c) => c.id === id);
  if (!card) throw new Error(`no card ${id}`);
  return card;
};
const render = (id: string) => container.renderToString(Card, { props: { card: find(id), index: 0 } });

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('the cards', () => {
  it('studio: two English game rows, each tracked and each with See it', async () => {
    const html = await render('studio');
    expect(html).toContain('data-card="studio"');
    expect(html).toContain('data-card="studio-gatebreak"');
    expect(html).toContain('data-card="studio-kodebaaz"');
    expect(html).toContain('>Gatebreak<');
    expect(html).toContain('>Kodebaaz<');
    expect(html).not.toContain('कोडेबाज');
    expect(html.match(/>See it</g)).toHaveLength(2);
    expect(html).toContain('href="https://hangingkeystudios.vercel.app/kodebaaz"');
  });

  it('tester: the two steps, in order', async () => {
    const html = await render('tester');
    const steps = [...html.matchAll(/<a [^>]*class="btn[^"]*"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(steps).toEqual([
      'https://groups.google.com/g/hangingkeystudio-testers',
      'https://play.google.com/apps/testing/com.hangingkeystudios.kodebaaz',
    ]);
    expect(html).toContain('Help Kodebaaz reach the Play Store');
  });

  it('say hello: a button that copies the address, never a mailto', async () => {
    const html = await render('hello');
    expect(html).toMatch(/<button[^>]*type="button"/);
    expect(html).toContain('data-copy="gauravlonariofficial@gmail.com"');
    expect(html).not.toContain('mailto:');
  });

  it('cause: the statement and the follow link', async () => {
    const html = await render('cause-yuva');
    expect(html).toContain('Young people, showing up for their city.');
    expect(html).toContain('href="https://instagram.com/yuva.social"');
  });

  it('portfolio: a full-width cream link', async () => {
    const html = await render('portfolio');
    expect(html).toMatch(/class="t w cream[^"]*"/);
    expect(html).toContain('href="https://gauravlonari.github.io"');
  });

  it.each(['studio', 'tester', 'cause-yuva', 'portfolio', 'psyming', 'hello', 'play-dev', 'video-latest', 'stack', 'github', 'resume'])(
    '%s: every link has an href and every image an alt',
    async (id) => {
      const html = await render(id);
      for (const [a] of html.matchAll(/<a\b[^>]*>/g)) expect(a).toMatch(/href="[^"]+"/);
      for (const [img] of html.matchAll(/<img\b[^>]*>/g)) expect(img).toMatch(/alt="[^"]*"/);
    }
  );
});

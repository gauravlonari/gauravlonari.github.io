import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Checks the built site (run `npm run build` first): the links page exists,
// shows only what is visible, loads nothing from other servers, and the
// portfolio never points at it.
const root = join(import.meta.dirname, '../../..');
const dist = join(root, 'dist');
const read = (path: string) => readFileSync(join(dist, path), 'utf8');

describe('the built links page', () => {
  it('is built', () => {
    expect(existsSync(join(dist, 'links/index.html'))).toBe(true);
  });

  it('says the tagline word for word, and shows the visible sections', () => {
    const html = read('links/index.html');
    expect(html).toContain('Engineer by day. Creator by Night.');
    for (const text of ['Games', 'A cause I support', 'Work', 'Find me on', 'Help Kodebaaz reach the Play Store']) {
      expect(html).toContain(text);
    }
  });

  it('leaves the hidden cards out', () => {
    const html = read('links/index.html');
    for (const text of ['Resume', 'What I build with', 'On GitHub this year', 'All my games on Google Play', 'Videos', 'Pinned reel']) {
      expect(html).not.toContain(text);
    }
  });

  it('loads no fonts or scripts from another server', () => {
    const html = read('links/index.html');
    expect(html).not.toMatch(/<link[^>]+href="https?:\/\/(?!gauravlonari\.github\.io)/);
    expect(html).not.toMatch(/<script[^>]+src="https?:\/\//);
  });

  it('carries its own share tags', () => {
    const html = read('links/index.html');
    expect(html).toContain('<title>Gaurav Lonari’s links</title>');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/gauravlonari\.github\.io\/links\/share\.png"/);
    expect(existsSync(join(dist, 'links/share.png'))).toBe(true);
  });

  it('is linked from nowhere on the portfolio, and not in its sitemap', () => {
    expect(read('index.html')).not.toMatch(/href="[^"]*\/links\/?"/);
    expect(readFileSync(join(root, 'public/sitemap.xml'), 'utf8')).not.toContain('/links');
  });
});

describe('the built page’s controls (review fixes)', () => {
  it('shows a visible focus ring on the coral tester buttons and inside the studio card', () => {
    const html = read('links/index.html');
    expect(html).toMatch(/\.tester a:focus-visible\{outline-color:var\(--on-coral\)\}/);
    expect(html).toMatch(/\.studio \.head:focus-visible\{outline-offset:-4px\}/);
  });

  it('gives the tester steps a 44px tap target', () => {
    expect(read('links/index.html')).toMatch(/\.tester \.btn\{[^}]*min-height:44px/);
  });
});

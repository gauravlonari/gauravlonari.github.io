import { copyText, execCopy } from '../lib/links/copy';
import { pointIn } from '../lib/links/heatmap';
import { beaconSender, createTracker } from '../lib/links/track';

// Wires the tracker to the links page: which cards are on screen, taps (and
// where on the card), taps on no card, scroll depth, and the page being
// hidden or shown. Everything is wrapped so tracking can never break a link.
// Also the "Say hello" copy button. With ?heatmap the page is psyMing's
// heatmap instead: nothing here runs, so it records no visit.

const BEACON_URL: string =
  import.meta.env.PUBLIC_LINKS_BEACON_URL ?? 'https://psymingbackend.vercel.app/api/links/visit';

const visitId = () => {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
};

const track = () => {
  const tracker = createTracker({
    visitId: visitId(),
    theme: matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark',
    ref: document.referrer.slice(0, 300),
    now: () => performance.now(),
    send: beaconSender(BEACON_URL, navigator, fetch.bind(window)),
  });
  tracker.start();

  const cards = document.querySelectorAll<HTMLElement>('[data-card]');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.card;
          if (id) tracker.visible(id, entry.isIntersecting && entry.intersectionRatio >= 0.5);
        }
      },
      { threshold: [0, 0.5] }
    );
    cards.forEach((card) => observer.observe(card));
  }

  // A keyboard "click" has no position (detail 0): counted, not placed.
  document.addEventListener(
    'click',
    (event) => {
      const card = (event.target as Element | null)?.closest<HTMLElement>('[data-card]');
      if (!card?.dataset.card) return;
      const placed = event.detail > 0 ? pointIn(card.getBoundingClientRect(), event.clientX, event.clientY) : null;
      tracker.tap(card.dataset.card, placed);
    },
    { capture: true }
  );

  // Taps on no card (the photo, the name, empty space). pointerup, not click:
  // iOS sends no click for a tap on something that isn't a link or button,
  // and a touch that turns into a scroll ends in pointercancel instead.
  const column = document.querySelector<HTMLElement>('main') ?? document.body;
  document.addEventListener(
    'pointerup',
    (event) => {
      if (event.button !== 0 || (event.target as Element | null)?.closest('[data-card]')) return;
      tracker.miss(pointIn(column.getBoundingClientRect(), event.clientX, event.clientY));
    },
    { capture: true, passive: true }
  );

  let ticking = false;
  const measure = () => {
    ticking = false;
    const full = document.documentElement.scrollHeight;
    tracker.scrolled(full ? ((scrollY + innerHeight) / full) * 100 : 100);
  };
  addEventListener(
    'scroll',
    () => {
      if (!ticking) requestAnimationFrame(measure);
      ticking = true;
    },
    { passive: true }
  );
  measure();

  document.addEventListener('visibilitychange', () =>
    document.visibilityState === 'hidden' ? tracker.hide() : tracker.show()
  );
  addEventListener('pagehide', () => tracker.hide());
};

const copyButtons = () => {
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
    const meta = button.querySelector<HTMLElement>('.meta');
    const label = meta?.textContent ?? '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    button.addEventListener('click', async () => {
      const text = button.dataset.copy ?? '';
      const result = await copyText(text, { clipboard: navigator.clipboard, execCopy });
      clearTimeout(timer);
      if (!meta) return;
      if (result === 'copied') {
        meta.textContent = 'Copied';
        timer = setTimeout(() => (meta.textContent = label), 1600);
      } else {
        // nothing could copy: leave the address on the card to copy by hand
        meta.textContent = text;
      }
    });
  });
};

const heatmapMode = () => {
  try {
    return new URLSearchParams(location.search).has('heatmap');
  } catch {
    return false;
  }
};

if (heatmapMode()) {
  import('./links-heatmap').catch(() => undefined);
} else {
  try {
    copyButtons();
    track();
  } catch {
    // the page works without any of this
  }
}

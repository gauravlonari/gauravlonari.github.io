import { copyText, execCopy } from '../lib/links/copy';
import { beaconSender, createTracker } from '../lib/links/track';

// Wires the tracker to the links page: which cards are on screen, taps,
// scroll depth, and the page being hidden or shown. Everything is wrapped so
// tracking can never break a link. Also the "Say hello" copy button.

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

  document.addEventListener(
    'click',
    (event) => {
      const card = (event.target as Element | null)?.closest<HTMLElement>('[data-card]');
      if (card?.dataset.card) tracker.tap(card.dataset.card);
    },
    { capture: true }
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

try {
  copyButtons();
  track();
} catch {
  // the page works without any of this
}

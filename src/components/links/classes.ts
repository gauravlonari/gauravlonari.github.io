import type { Card } from '../../lib/links/types';

/** The tile classes the stylesheet knows: t, w for wide, and the look. */
export const tileClass = (card: Card, ...extra: string[]): string =>
  ['t', card.size === 'wide' ? 'w' : '', card.look && card.look !== 'surface' ? card.look : '', ...extra, 'in']
    .filter(Boolean)
    .join(' ');

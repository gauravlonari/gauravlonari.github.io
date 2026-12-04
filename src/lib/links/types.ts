import type { ImageMetadata } from 'astro';

// The links page's content model. Each card names a `type` (one component
// each, in src/components/links/) and a `look`, so a card keeps its own design
// while its words and links live in src/data/links-page.ts. `hidden` keeps a
// card in the data without rendering or tracking it.

export type Look = 'surface' | 'cream' | 'coral' | 'cause' | 'psy' | 'media';
type Base = { id: string; size: 'half' | 'wide'; look?: Look; hidden?: boolean };

export type Icon = { src: string; alt?: string; invert?: boolean };

export type Game = {
  id: string;
  name: string;
  sub: string;
  href: string;
  icon: ImageMetadata;
  shot: ImageMetadata;
  cta: string;
};

export type StudioCard = Base & {
  type: 'studio';
  href: string;
  title: string;
  sub: string;
  visit: string;
  mark: ImageMetadata;
  games: Game[];
};
export type TesterCard = Base & {
  type: 'tester';
  icon: ImageMetadata;
  title: string;
  sub: string;
  meta: string;
  steps: { label: string; href: string }[];
};
export type PlayDevCard = Base & {
  type: 'play-dev';
  href: string;
  title: string;
  icons: { image: ImageMetadata; alt: string }[];
};
export type VideoCard = Base & {
  type: 'video';
  href: string;
  title: string;
  sub: string;
  poster: ImageMetadata;
};
/** A link tile, or (with `copy`) a button that copies that text. */
export type TileCard = Base & {
  type: 'tile';
  href?: string;
  copy?: string;
  title: string;
  sub: string;
  meta?: string;
  icon?: Icon;
  ring?: boolean;
  arrow?: boolean;
};
export type CauseCard = Base & {
  type: 'cause';
  href: string;
  statement: string;
  handle: string;
  cta: string;
};
export type StackCard = Base & { type: 'stack'; label: string; icons: Icon[] };
export type GraphCard = Base & { type: 'graph'; href: string; title: string; handle: string };

export type Card =
  | StudioCard
  | TesterCard
  | PlayDevCard
  | VideoCard
  | TileCard
  | CauseCard
  | StackCard
  | GraphCard;

export type Section = { id: string; title: string; hidden?: boolean; cards: Card[] };
export type Profile = { name: string; tagline: string; initials: string; place: string };
export type Social = { id: string; label: string; href: string; icon: string };

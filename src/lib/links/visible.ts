import { socials } from '../../data/links-page';
import type { Section } from './types';

/** The sections and cards the page renders: hidden cards dropped, then hidden or emptied sections. */
export const visibleSections = (sections: Section[]): Section[] =>
  sections
    .filter((section) => !section.hidden)
    .map((section) => ({ ...section, cards: section.cards.filter((card) => !card.hidden) }))
    .filter((section) => section.cards.length > 0);

/**
 * Every id the page tracks, in page order: each visible card, a studio card's
 * game rows as `<card>-<game>`, and the socials as `social-<id>`.
 */
export const cardIds = (sections: Section[]): string[] => [
  ...visibleSections(sections).flatMap((section) =>
    section.cards.flatMap((card) =>
      card.type === 'studio' ? [card.id, ...card.games.map((game) => `${card.id}-${game.id}`)] : [card.id]
    )
  ),
  ...socials.map((social) => `social-${social.id}`),
];

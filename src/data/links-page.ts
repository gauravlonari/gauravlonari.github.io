import type { Profile, Section, Social } from '../lib/links/types';
import gatebreakFeature from '../assets/links/gatebreak-feature.webp';
import gatebreakIcon from '../assets/links/gatebreak-icon.webp';
import gatebreakRun from '../assets/links/gatebreak-run.webp';
import gatebreakWave from '../assets/links/gatebreak-wave.webp';
import kodebaazIcon from '../assets/links/kodebaaz-icon.webp';
import kodebaazMatch from '../assets/links/kodebaaz-match.webp';
import studioMark from '../assets/links/mark-tile.svg';

// Everything on gauravlonari.github.io/links. Edit here, not in the page.
// `hidden: true` keeps a card (or a section) without showing or tracking it.

const STUDIO = 'https://hangingkeystudios.vercel.app';
const icon = (name: string, alt = '', invert = false) => ({ src: `/links/icons/${name}.svg`, alt, invert });

export const profile: Profile = {
  name: 'Gaurav Lonari',
  tagline: 'Engineer by day. Creator by Night.',
  initials: 'GL',
  place: 'Pune, India',
};

export const sections: Section[] = [
  {
    id: 'games',
    title: 'Games',
    cards: [
      {
        id: 'studio',
        type: 'studio',
        size: 'wide',
        href: STUDIO,
        title: 'Hanging Key Studios',
        sub: 'My indie game studio',
        visit: 'Visit',
        mark: studioMark,
        games: [
          {
            id: 'gatebreak',
            name: 'Gatebreak',
            sub: 'Space runner, beta on Android',
            href: `${STUDIO}/gatebreak`,
            icon: gatebreakIcon,
            shot: gatebreakRun,
            cta: 'See it',
          },
          {
            id: 'kodebaaz',
            name: 'Kodebaaz',
            sub: 'Marathi crossword against the computer',
            href: `${STUDIO}/kodebaaz`,
            icon: kodebaazIcon,
            shot: kodebaazMatch,
            cta: 'See it',
          },
        ],
      },
      {
        id: 'tester',
        type: 'tester',
        size: 'wide',
        look: 'coral',
        icon: kodebaazIcon,
        title: 'Help Kodebaaz reach the Play Store',
        sub: 'Join the tester group, then install the beta.',
        meta: 'Two steps, one minute',
        steps: [
          { label: '1. Join the group', href: 'https://groups.google.com/g/hangingkeystudio-testers' },
          { label: '2. Install the beta', href: 'https://play.google.com/apps/testing/com.hangingkeystudios.kodebaaz' },
        ],
      },
      {
        id: 'play-dev',
        type: 'play-dev',
        size: 'wide',
        hidden: true,
        href: 'https://play.google.com/store/apps/dev?id=9128120025867614816',
        title: 'All my games on Google Play',
        icons: [
          { image: gatebreakIcon, alt: 'Gatebreak' },
          { image: kodebaazIcon, alt: 'Kodebaaz' },
        ],
      },
    ],
  },
  {
    id: 'videos',
    title: 'Videos',
    hidden: true,
    cards: [
      {
        id: 'video-latest',
        type: 'video',
        size: 'wide',
        look: 'media',
        href: 'https://www.youtube.com/@psyming',
        title: 'Latest video',
        sub: 'On @psyming',
        poster: gatebreakWave,
      },
      {
        id: 'subscribe',
        type: 'tile',
        size: 'half',
        look: 'cream',
        href: 'https://www.youtube.com/@psyming?sub_confirmation=1',
        title: 'Subscribe',
        sub: 'Devlogs as the games grow',
        icon: icon('youtube'),
      },
      {
        id: 'pinned-reel',
        type: 'tile',
        size: 'half',
        href: 'https://instagram.com/lonari_gaurav_95',
        title: 'Pinned reel',
        sub: 'The one I want everyone to see',
        icon: icon('instagram', '', true),
      },
    ],
  },
  {
    id: 'cause',
    title: 'A cause I support',
    cards: [
      {
        id: 'cause-yuva',
        type: 'cause',
        size: 'wide',
        look: 'cause',
        href: 'https://instagram.com/yuva.social',
        statement: 'Young people, showing up for their city.',
        handle: '@yuva.social on Instagram',
        cta: 'Follow',
      },
    ],
  },
  {
    id: 'work',
    title: 'Work',
    cards: [
      {
        id: 'portfolio',
        type: 'tile',
        size: 'wide',
        look: 'cream',
        href: 'https://gauravlonari.github.io',
        title: 'Work portfolio',
        sub: 'Product engineer at Loop Health',
        arrow: true,
      },
      {
        id: 'resume',
        type: 'tile',
        size: 'half',
        hidden: true,
        href: '/resume.pdf',
        title: 'Resume',
        sub: 'One-page PDF',
        icon: icon('pdf'),
      },
      {
        id: 'stack',
        type: 'stack',
        size: 'wide',
        hidden: true,
        label: 'What I build with',
        icons: [
          icon('unity', 'Unity', true),
          icon('react', 'React'),
          icon('typescript', 'TypeScript'),
          icon('nodejs', 'Node.js'),
          icon('go', 'Go'),
          icon('swift', 'Swift'),
        ],
      },
      {
        id: 'github',
        type: 'graph',
        size: 'wide',
        hidden: true,
        href: 'https://github.com/gauravlonari',
        title: 'On GitHub this year',
        handle: '@gauravlonari',
      },
      {
        id: 'psyming',
        type: 'tile',
        size: 'half',
        look: 'psy',
        href: 'https://psyming.vercel.app',
        title: 'psyMing',
        sub: 'A habits app that works offline',
        ring: true,
      },
      {
        id: 'hello',
        type: 'tile',
        size: 'half',
        copy: 'gauravlonariofficial@gmail.com',
        title: 'Say hello',
        sub: 'Games, collabs or work',
        meta: 'Tap to copy my email',
      },
    ],
  },
];

export const socials: Social[] = [
  { id: 'instagram', label: 'Instagram', href: 'https://instagram.com/lonari_gaurav_95', icon: '/links/icons/instagram.svg' },
  { id: 'x', label: 'X', href: 'https://twitter.com/lonarigaurav', icon: '/links/icons/x.svg' },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://linkedin.com/in/gauravlonari', icon: '/links/icons/linkedin.svg' },
  { id: 'github', label: 'GitHub', href: 'https://github.com/gauravlonari', icon: '/links/icons/github.svg' },
];

/** The channel the latest-video card reads (YouTube channel id, UC…); empty = no fetch. */
export const youtubeChannelId = '';

/** The link-preview image's art, and the page's description. */
export const share = {
  image: gatebreakFeature,
  title: 'Gaurav Lonari’s links',
  description: 'Games from Hanging Key Studios, the cause I support, my work and where to find me.',
};

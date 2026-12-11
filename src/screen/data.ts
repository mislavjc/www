export type ProjectId = 'stamped' | 'doseg' | 'constellator' | 'photography' | 'cadro' | 'acj' | 'logokod';

export type Project = {
  id: ProjectId;
  name: string;
  disc: string;
  description: string;
  url: string;
  host: string;
  year: string;
  role: string;
  stack: string[];
  type: 'web' | 'cli';
  shot?: string;
  full?: string;
  tall?: boolean;
  ink: string;
  paper: string;
  accent: string;
};

export const projects: Project[] = [
  {
    id: 'stamped',
    name: 'stamped.today',
    disc: 'STAMPED',
    description: 'Collect stamps of your favorite artists with their monthly listener count frozen in time.',
    url: 'https://stamped.today',
    host: 'stamped.today',
    year: 'TBC',
    role: 'TBC',
    stack: ['Next.js', 'Spotify', 'Cloudflare'],
    type: 'web',
    shot: '/shots/stamped.jpg',
    full: '/shots/stamped-full.jpg',
    ink: '#1C1917',
    paper: '#F7F6F3',
    accent: '#8A8580',
  },
  {
    id: 'doseg',
    name: 'Doseg',
    disc: 'DOSEG',
    description: 'Interactive transit reachability map for Zagreb.',
    url: 'https://doseg.hr',
    host: 'doseg.hr',
    year: '2026',
    role: 'Solo, design and code',
    stack: ['Next.js', 'Rust', 'OpenTripPlanner', 'MapLibre'],
    type: 'web',
    shot: '/shots/doseg.jpg',
    full: '/shots/doseg-full.jpg',
    tall: true,
    ink: '#1D4ED8',
    paper: '#FFFFFF',
    accent: '#1D4ED8',
  },
  {
    id: 'constellator',
    name: 'Constellator',
    disc: 'CONSTELLATOR',
    description: 'AI-powered CLI that transforms GitHub stars into organized Awesome lists.',
    url: 'https://github.com/mislavjc/constellator',
    host: 'github.com/mislavjc/constellator',
    year: '2025',
    role: 'Solo, design and code',
    stack: ['TypeScript', 'Ink', 'Effect', 'AI SDK'],
    type: 'cli',
    ink: '#E7E5E4',
    paper: '#0C0C0E',
    accent: '#E7E5E4',
  },
  {
    id: 'photography',
    name: 'Photography',
    disc: 'PHOTOGRAPHY',
    description: 'Personal photography portfolio.',
    url: 'https://photography.mislavjc.com',
    host: 'photography.mislavjc.com',
    year: '2025',
    role: 'Solo, photos, design and code',
    stack: ['Next.js', 'Cloudflare R2', 'Effect'],
    type: 'web',
    shot: '/shots/photography.jpg',
    full: '/shots/photography-full.jpg',
    ink: '#F5F5F4',
    paper: '#111111',
    accent: '#F5F5F4',
  },
  {
    id: 'cadro',
    name: 'Cadro',
    disc: 'CADRO',
    description: 'Add clean borders to images with precise controls and live preview.',
    url: 'https://cadro.us',
    host: 'cadro.us',
    year: '2025',
    role: 'Solo, design and code',
    stack: ['Next.js', 'React', 'Tailwind CSS'],
    type: 'web',
    shot: '/shots/cadro.jpg',
    full: '/shots/cadro-full.jpg',
    ink: '#1C1917',
    paper: '#F1EFEA',
    accent: '#1C1917',
  },
  {
    id: 'logokod',
    name: 'Logokod',
    disc: 'LOGOKOD',
    description:
      'Redesign and rebuild of the website for Logokod, a Zagreb industrial coding, marking and labelling company.',
    url: 'https://logokod.hr',
    host: 'logokod.hr',
    year: '2026',
    role: 'Client work, design and code',
    stack: ['Astro', 'Cloudflare Workers', 'R2'],
    type: 'web',
    shot: '/shots/logokod.jpg',
    full: '/shots/logokod-full.jpg',
    tall: true,
    ink: '#1C1917',
    paper: '#F1EFEA',
    accent: '#1C1917',
  },
  {
    id: 'acj',
    name: 'ACJ AIMS',
    disc: 'ACJ AIMS',
    description: 'Corporate website for a consulting company.',
    url: 'https://www.acj-aims.hr/',
    host: 'acj-aims.hr',
    year: 'TBC',
    role: 'Client work, TBC',
    stack: ['Next.js', 'Prismic CMS'],
    type: 'web',
    shot: '/shots/acj.jpg',
    full: '/shots/acj-full.jpg',
    tall: true,
    ink: '#1B2A55',
    paper: '#DCE6F5',
    accent: '#1B2A55',
  },
];

export const constellatorLines = [
  ['~ $ ', 'npx constellator'],
  ['', 'Fetching your GitHub stars...'],
  ['', 'Found 247 starred repos'],
  ['', 'Categorizing with AI...'],
  ['', 'Generated awesome-list.md'],
];

export const constellatorStars = [
  '         .    *   .  .  *    .    *   .',
  '     .     *      .    *      .     *    .',
  '  *    .     *   .     *    .     *   .   *',
  '   .     *       .     *    .     *      .  .',
  ' *   .     *   .     *    .     *   .     * .',
  '  .     *    .     *      .     *    .     *',
  '    *    .     *   .     *    .     *   .',
  '   .     *      .     *    .     *      .',
  '     *    .     *   .     *    .     *',
  '       .    *      .    *      .    *',
];

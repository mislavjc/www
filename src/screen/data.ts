import type { Site as ProjectId } from '../places';

export type { ProjectId };

export const projects: { id: ProjectId; name: string; url: string }[] = [
  { id: 'stamped', name: 'stamped.today', url: 'https://stamped.today' },
  { id: 'doseg', name: 'Doseg', url: 'https://doseg.hr' },
  { id: 'constellator', name: 'Constellator', url: 'https://github.com/mislavjc/constellator' },
  { id: 'photography', name: 'Photography', url: 'https://photography.mislavjc.com' },
  { id: 'cadro', name: 'Cadro', url: 'https://cadro.us' },
  { id: 'logokod', name: 'Logokod', url: 'https://logokod.hr' },
  { id: 'acj', name: 'ACJ AIMS', url: 'https://www.acj-aims.hr/' },
];

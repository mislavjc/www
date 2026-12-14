import { SITES, type Site as ProjectId } from '../places';
import { byId } from '../content';

export type { ProjectId };

export const projects = SITES.map((id) => ({ id, name: byId[id].word, url: byId[id].href }));

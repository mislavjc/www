import {
  getIssueDetail,
  getPersonDetail,
  peopleById,
} from '../../lib/data-server';

import type { IssuePeople } from './types';

/**
 * What IssueDetailView needs beyond the run and issue, read at build time:
 * the issue's detail, and every person it names with their summary and links.
 */
export const loadIssue = (id: string) => {
  const detail = getIssueDetail(id);
  const people: IssuePeople = {};
  if (!detail) return { detail, people };
  const refs = [
    ...detail.editors,
    ...detail.cover,
    ...detail.contents.flatMap((e) => [...e.writers, ...e.artists]),
  ];
  for (const { id: pid } of refs) {
    if (people[pid]) continue;
    const lite = peopleById.get(pid);
    const full = getPersonDetail(pid);
    if (!lite && !full) continue;
    people[pid] = {
      id: pid,
      slug: lite?.slug ?? full!.slug,
      name: lite?.name ?? full!.name,
      n: lite?.n ?? {},
      total: lite?.total ?? 0,
      minor: !lite,
      summary: full?.summary,
      wikipedia: full?.wikipedia,
      wikidata: full?.wikidata,
      born: full?.born,
      died: full?.died,
      isfdb: full?.isfdb,
    };
  }
  return { detail, people };
};

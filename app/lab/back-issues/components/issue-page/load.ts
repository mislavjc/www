import { getIssueDetail, personName } from '../../lib/data-server';

/**
 * What IssueDetailView needs beyond the run and issue, read at build time:
 * the issue's detail and the name of everyone who wrote in it.
 */
export const loadIssue = (id: string) => {
  const detail = getIssueDetail(id);
  const names: Record<number, string> = {};
  for (const entry of detail?.contents ?? [])
    for (const { id: pid } of entry.writers) names[pid] ??= personName(pid);
  return { detail, names };
};

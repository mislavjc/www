import 'server-only';

import { getRun } from '../../lib/data';
import type { IssueDetail } from '../../lib/model';

/**
 * What both issue routes (the page and the intercepted overlay) hand the
 * issue view. Placeholder until lib/data-server.ts (data branch) lands; then
 * this reads the run's details file and the people the issue credits.
 */
export const loadIssue = (slug: string, id: string) => {
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === id);
  if (!run || !issue) return null;
  const detail: IssueDetail | null = null;
  const people: unknown = [];
  return { run, issue, detail, people };
};

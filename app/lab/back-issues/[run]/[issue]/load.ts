import 'server-only';

import { loadIssue as read } from '../../components/issue-page/load';
import { getRun } from '../../lib/data';

/**
 * What both issue routes (the page and the intercepted overlay) hand the
 * issue view: the issue's detail and the names of its writers.
 */
export const loadIssue = (slug: string, id: string) => {
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === id);
  if (!run || !issue) return null;
  const { detail, names } = read(id);
  return { run, issue, detail: detail ?? null, names };
};

import 'server-only';

import { loadIssue as read } from '../../components/issue-page/load';
import { getRun } from '../../lib/data';
import { issueContext } from '../../lib/read';

/**
 * What both issue routes (the page and the intercepted overlay) hand the
 * client: the issue with its run and neighbours, its detail and the names of
 * its writers, so no run data ships to the browser.
 */
export const loadIssue = (slug: string, id: string) => {
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === id);
  if (!run || !issue) return null;
  const { detail, names } = read(id);
  return { context: issueContext(run, issue), detail: detail ?? null, names };
};

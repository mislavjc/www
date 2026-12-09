import 'server-only';

import { loadIssue as read } from '../../components/issue-page/load';
import pages from '../../data/reader-pages.json';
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
  const paged = (
    pages as unknown as Record<string, [number, number, number | null]>
  )[id];
  return {
    context: issueContext(run, issue, paged),
    detail: detail ?? null,
    names,
  };
};

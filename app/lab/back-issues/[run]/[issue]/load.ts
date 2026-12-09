import type { Metadata } from 'next';

import { SITE_NAME } from 'lib/site';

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

/** The tab title, the same on the page and the overlay, so closing either gets the lab's own back. */
export const issueMetadata = async (
  params: Promise<{ run: string; issue: string }>,
): Promise<Metadata> => {
  const { run: slug, issue: raw } = await params;
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === decodeURIComponent(raw));
  return run && issue
    ? { title: { absolute: run.name + ', ' + issue.label + ' | ' + SITE_NAME } }
    : {};
};

import offsets from '../../data/leaf-offsets.json';
import { getIssueDetail, personName } from '../../lib/data-server';
import type { IssueDetail } from '../../lib/model';

const offsetOf = offsets as Record<string, number>;

/**
 * A row the pipeline left without a leaf gets one from its printed page and
 * the issue's folio offset (scripts/back-issues/leaf_offsets.py).
 */
const withLeaves = (id: string, detail: IssueDetail): IssueDetail => {
  const offset = offsetOf[id];
  const leaves = detail.leaves;
  if (offset === undefined) return detail;
  return {
    ...detail,
    contents: detail.contents.map((entry) => {
      if (entry.leaf !== undefined || !/^\d+$/.test(entry.page ?? ''))
        return entry;
      const leaf = Number(entry.page) + offset;
      return leaf >= 0 && (!leaves || leaf < leaves)
        ? { ...entry, leaf }
        : entry;
    }),
  };
};

/**
 * What IssueDetailView needs beyond the run and issue, read at build time:
 * the issue's detail and the name of everyone who wrote in it.
 */
export const loadIssue = (id: string) => {
  const found = getIssueDetail(id);
  const detail = found && withLeaves(id, found);
  const names: Record<number, string> = {};
  for (const entry of detail?.contents ?? [])
    for (const { id: pid } of entry.writers) names[pid] ??= personName(pid);
  return { detail, names };
};

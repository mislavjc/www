import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { findIssue, type Issue, runs } from './data';
import type { IssueDetail, PersonDetail, PersonLite } from './model';

/**
 * Server-only reads of the large Back Issues datasets (issue details and
 * person pages). Everything is synchronous JSON so pages render statically.
 */

const DIR = join(process.cwd(), 'app/lab/back-issues/data');
const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(DIR, file), 'utf8')) as T;

/** PersonDetail plus the name and slug every person (including letter writers) carries. */
export type PersonRecord = PersonDetail & {
  name: string;
  slug: string;
  /** Only credited in letter columns: not in people.json. */
  minor?: boolean;
};

const detailCache = new Map<string, Record<string, IssueDetail>>();
const runDetails = (slug: string) => {
  let d = detailCache.get(slug);
  if (!d) {
    d = read<Record<string, IssueDetail>>('details/' + slug + '.json');
    detailCache.set(slug, d);
  }
  return d;
};

export const getIssueDetail = (id: string): IssueDetail | undefined => {
  const hit = findIssue(id);
  return hit ? runDetails(hit.run.slug)[id] : undefined;
};

let personCache: Record<string, PersonRecord> | undefined;
const persons = () =>
  (personCache ??= read<Record<string, PersonRecord>>('people-detail.json'));

export const getPersonDetail = (id: number): PersonRecord | undefined =>
  persons()[String(id)];

let bySlug: Map<string, PersonRecord> | undefined;
export const getPersonBySlug = (slug: string): PersonRecord | undefined => {
  bySlug ??= new Map(Object.values(persons()).map((p) => [p.slug, p]));
  return bySlug.get(slug);
};

/** Every person in people.json by id. */
export const peopleById = new Map<number, PersonLite>(
  read<PersonLite[]>('people.json').map((p) => [p.id, p]),
);

/** The name behind an old /people/<slug> URL, for its redirect to search. */
export const personSlugName = (slug: string) =>
  [...peopleById.values()].find((p) => p.slug === slug)?.name ??
  getPersonBySlug(slug)?.name;

/** Display name for any PersonRef id, including letter writers. */
export const personName = (id: number) =>
  peopleById.get(id)?.name ?? persons()[String(id)]?.name ?? '';

const allIssues = runs.flatMap((run) =>
  run.issues.map((issue) => ({ run, issue })),
);

/** Issues from the same year and month in the other runs. */
export const sameMonth = (issue: Issue) =>
  allIssues.filter(
    (x) =>
      x.issue.y === issue.y && x.issue.m === issue.m && x.issue.id !== issue.id,
  );

/** Closest issues by cover hue bucket, then by date, across every run. */
export const sameColour = (issue: Issue, n = 12) =>
  allIssues
    .filter((x) => x.issue.h === issue.h && x.issue.id !== issue.id)
    .sort(
      (a, b) =>
        Math.abs(a.issue.y * 12 + a.issue.m - (issue.y * 12 + issue.m)) -
        Math.abs(b.issue.y * 12 + b.issue.m - (issue.y * 12 + issue.m)),
    )
    .slice(0, n);

/** Up to n issues either side of this one in its own run, in order. */
export const neighbours = (issue: Issue, n = 6) => {
  const hit = findIssue(issue.id);
  if (!hit) return [];
  const list = hit.run.issues;
  const at = list.findIndex((i) => i.id === issue.id);
  return list
    .slice(Math.max(0, at - n), at + n + 1)
    .filter((i) => i.id !== issue.id);
};

/** The serials an issue carries a part of, each with every part's issue. */
export const serialParts = (id: string) =>
  (getIssueDetail(id)?.serials ?? []).map((s) => ({
    title: s.title,
    parts: s.parts.map((p) => ({ ...p, issue: findIssue(p.id)?.issue })),
  }));

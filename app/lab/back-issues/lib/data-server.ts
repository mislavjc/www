import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { findIssue } from './data';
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

let bySlug: Map<string, PersonRecord> | undefined;
const getPersonBySlug = (slug: string): PersonRecord | undefined => {
  bySlug ??= new Map(Object.values(persons()).map((p) => [p.slug, p]));
  return bySlug.get(slug);
};

/** Every person in people.json by id. */
export const peopleById = new Map<number, PersonLite>(
  read<PersonLite[]>('people.json').map((p) => [p.id, p]),
);

/** A writer's name for an issue's contents, including letter-column people. */
export const personName = (id: number) =>
  peopleById.get(id)?.name ?? persons()[String(id)]?.name ?? '';

/** The name behind an old /people/<slug> URL, for its redirect to search. */
export const personSlugName = (slug: string) =>
  [...peopleById.values()].find((p) => p.slug === slug)?.name ??
  getPersonBySlug(slug)?.name;

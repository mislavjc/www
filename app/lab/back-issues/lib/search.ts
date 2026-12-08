/**
 * Instant, client-side search: issues, people and stories ranked with
 * ui-sdk's fuzzyScore and highlighted with matchSegments. Runs on every
 * keystroke over prebuilt strings; stories join once stories.json lands.
 */

import {
  fuzzyScore,
  matchRanges,
  matchSegments,
  type MatchRange,
  type MatchSegment,
} from '@ui-sdk/core/text-match';

import {
  MONTH_NAMES,
  type FactsIndex,
  type IssueRow,
  type RunRow,
  type Story,
} from './facts';
import type { PersonLite } from './model';

const THRESHOLD = 0.5;

export type Scored = { score: number; ranges: MatchRange[] };

/** Score text against a query; every word of the query has to land. */
export const score = (text: string, query: string): Scored | undefined => {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { score: 1, ranges: [] };
  let total = 0;
  const ranges: MatchRange[] = [];
  for (const word of words) {
    const s = fuzzyScore(text, word);
    if (s < THRESHOLD) return undefined;
    total += s;
    ranges.push(...matchRanges(text, word, 'fuzzy'));
  }
  ranges.sort((a, b) => a.start - b.start);
  const merged: MatchRange[] = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return { score: total / words.length, ranges: merged };
};

/** The text split into matched and unmatched pieces, for <mark>. */
export const segments = (text: string, query: string): MatchSegment[] => {
  const hit = query.trim() ? score(text, query) : undefined;
  return hit?.ranges.length
    ? matchSegments(text, hit.ranges)
    : [{ text, match: false }];
};

export type IssueHit = {
  kind: 'issue';
  id: string;
  run: RunRow;
  issue: IssueRow;
  /** "Weird Tales · May 1924" */
  title: string;
  /** A matching story in it, quoted under the title. */
  quote?: string;
  score: number;
};

export type PersonHit = {
  kind: 'person';
  person: PersonLite;
  /** "Wrote “The Werewolf of Ponkert” · 2 issues" */
  note: string;
  score: number;
};

export type StoryHit = {
  kind: 'story';
  story: Story;
  issueId: string;
  /** "H. Warner Munn · Weird Tales, Jul 1925" */
  note: string;
  score: number;
};

export type InstantResults = {
  query: string;
  issues: IssueHit[];
  people: PersonHit[];
  stories: StoryHit[];
  /** True while stories.json has not landed, so story matches may still come. */
  pending: boolean;
  total: number;
};

const issueText = new WeakMap<FactsIndex, { id: string; text: string }[]>();

const issueTexts = (index: FactsIndex) => {
  let list = issueText.get(index);
  if (!list) {
    list = [];
    for (const [id, { run, issue }] of index.issues)
      list.push({
        id,
        text:
          run.name +
          ' ' +
          MONTH_NAMES[issue.m - 1] +
          ' ' +
          issue.y +
          ' ' +
          issue.label,
      });
    issueText.set(index, list);
  }
  return list;
};

export const issueTitle = (run: RunRow, issue: IssueRow) =>
  run.name + ' · ' + issue.label;

const issuesLabel = (n: number) => n + (n === 1 ? ' issue' : ' issues');

export const searchInstant = (
  index: FactsIndex,
  query: string,
  limit = 5,
): InstantResults => {
  const q = query.trim();
  const empty = {
    query,
    issues: [],
    people: [],
    stories: [],
    pending: !index.stories,
    total: 0,
  };
  if (q.length < 2) return empty;

  const stories: StoryHit[] = [];
  for (const story of index.stories?.values() ?? []) {
    const hit = score(story.title, q);
    if (!hit) continue;
    const issueId = story.issues[0];
    const at = index.issues.get(issueId);
    const by = story.people
      .map((id) => index.personById.get(id)?.name)
      .filter(Boolean);
    stories.push({
      kind: 'story',
      story,
      issueId,
      note: [by.join(', '), at ? at.run.name + ', ' + at.issue.label : '']
        .filter(Boolean)
        .join(' · '),
      score: hit.score,
    });
  }
  stories.sort(
    (a, b) => b.score - a.score || a.story.title.localeCompare(b.story.title),
  );

  const issueScores = new Map<string, { score: number; quote?: string }>();
  for (const { id, text } of issueTexts(index)) {
    const hit = score(text, q);
    if (hit) issueScores.set(id, { score: hit.score });
  }
  for (const s of stories)
    for (const id of s.story.issues) {
      const prev = issueScores.get(id);
      if (!prev || (!prev.quote && prev.score < s.score))
        issueScores.set(id, { score: s.score, quote: s.story.title });
    }
  const issues: IssueHit[] = [];
  for (const [id, { score: sc, quote }] of issueScores) {
    const at = index.issues.get(id);
    if (!at) continue;
    issues.push({
      kind: 'issue',
      id,
      run: at.run,
      issue: at.issue,
      title: issueTitle(at.run, at.issue),
      quote,
      score: sc,
    });
  }
  issues.sort(
    (a, b) =>
      b.score - a.score || a.issue.y - b.issue.y || a.issue.m - b.issue.m,
  );

  const people = new Map<number, PersonHit>();
  for (const person of index.people) {
    const hit = score(person.name, q);
    if (hit)
      people.set(person.id, {
        kind: 'person',
        person,
        note: issuesLabel(person.total),
        score: hit.score,
      });
  }
  for (const s of stories.slice(0, 20))
    for (const id of s.story.people) {
      const person = index.personById.get(id);
      if (!person || people.has(id)) continue;
      people.set(id, {
        kind: 'person',
        person,
        note: 'Wrote “' + s.story.title + '” · ' + issuesLabel(person.total),
        score: s.score * 0.9,
      });
    }
  const peopleList = [...people.values()].sort(
    (a, b) => b.score - a.score || b.person.total - a.person.total,
  );

  return {
    query,
    issues: issues.slice(0, limit),
    people: peopleList.slice(0, limit),
    stories: stories.slice(0, limit),
    pending: !index.stories,
    total: issues.length + peopleList.length + stories.length,
  };
};

export const countsLine = (r: InstantResults) =>
  [
    [r.issues.length, 'issue', 'issues'],
    [r.people.length, 'person', 'people'],
    [r.stories.length, 'story', 'stories'],
  ]
    .map(([n, one, many]) => n + ' ' + (n === 1 ? one : many))
    .join(' · ');

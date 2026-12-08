/**
 * Facts: what matching, counting and labelling need to know about every
 * issue, built once from runs.json, credits.json and people.json. Story
 * titles live in a lazy file (public/lab/back-issues/data/stories.json) and
 * are attached the first time something asks for them.
 */

import creditsData from '../data/credits.json';
import peopleData from '../data/people.json';
import runsData from '../data/runs.json';

import { decadeOf, type Facts, type Field, type ListField } from './filters';
import {
  HUES,
  type Credits,
  type Hue,
  type IssueExtra,
  type PersonLite,
  type StoryRow,
  type Tier,
} from './model';

export type IssueRow = {
  id: string;
  y: number;
  m: number;
  label: string;
  c: string;
  s: string;
  p: string;
  a: number;
  leaves?: number;
} & Partial<IssueExtra>;

export type RunRow = {
  slug: string;
  name: string;
  from: number;
  to: number;
  issues: IssueRow[];
};

export type FactsInput = {
  runs: RunRow[];
  credits: Credits;
  people: PersonLite[];
  publicDomainBefore?: number;
};

export type Story = {
  slug: string;
  title: string;
  issues: string[];
  people: number[];
};

export type FactsIndex = {
  facts: Facts[];
  byId: Map<string, Facts>;
  issues: Map<string, { run: RunRow; issue: IssueRow }>;
  runs: RunRow[];
  people: PersonLite[];
  personBySlug: Map<string, PersonLite>;
  personById: Map<number, PersonLite>;
  /** The most typical cover colour of each hue bucket, for swatches. */
  swatch: Record<Hue, string>;
  decades: string[];
  stories?: Map<string, Story>;
};

export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const channels = (hex: string) => {
  const n = Number.parseInt(hex.replace('#', '').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
};

/** Hue bucket of a cover colour, used only when the pipeline has not set `h`. */
export const hueOf = (hex: string): Hue => {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (l < 0.14) return 'black';
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.18) return 'neutral';
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return l > 0.7 ? 'pink' : 'red';
  if (h < 40) return l < 0.4 || s < 0.45 ? 'brown' : 'orange';
  if (h < 68) return 'yellow';
  if (h < 165) return 'green';
  if (h < 255) return 'blue';
  if (h < 300) return 'purple';
  return 'pink';
};

export const tierOf = (issue: IssueRow, publicDomainBefore = 1931): Tier =>
  issue.t ?? (issue.y < publicDomainBefore ? 'A' : 'D');

export const buildFacts = ({
  runs,
  credits,
  people,
  publicDomainBefore = 1931,
}: FactsInput): FactsIndex => {
  const personById = new Map(people.map((p) => [p.id, p]));
  const personBySlug = new Map(people.map((p) => [p.slug, p]));
  const slugs = (ids: number[] | undefined) =>
    (ids ?? [])
      .map((id) => personById.get(id)?.slug)
      .filter((s): s is string => Boolean(s));
  const facts: Facts[] = [];
  const byId = new Map<string, Facts>();
  const issues = new Map<string, { run: RunRow; issue: IssueRow }>();
  const byHue = new Map<Hue, string[]>();
  const decades = new Set<string>();
  for (const run of runs) {
    let first: IssueRow | undefined;
    for (const issue of run.issues)
      if (!first || issue.y * 12 + issue.m < first.y * 12 + first.m)
        first = issue;
    for (const issue of run.issues) {
      const credit = credits[issue.id] ?? {};
      const hue = issue.h ?? hueOf(issue.p || issue.c);
      const row: Facts = {
        id: issue.id,
        run: run.slug,
        y: issue.y,
        m: issue.m,
        hue,
        readable:
          tierOf(issue, publicDomainBefore) === 'A' && Boolean(issue.leaves),
        first: issue === first,
        artists: new Set([...slugs(credit.cover), ...slugs(credit.artist)]),
        writers: new Set(slugs(credit.writer)),
        stories: new Set(),
      };
      facts.push(row);
      byId.set(issue.id, row);
      issues.set(issue.id, { run, issue });
      decades.add(decadeOf(issue.y));
      const list = byHue.get(hue) ?? [];
      list.push(issue.p || issue.c);
      byHue.set(hue, list);
    }
  }
  const swatch = {} as Record<Hue, string>;
  for (const hue of HUES) {
    const list = (byHue.get(hue) ?? []).slice().sort((a, b) => {
      const [ar, ag, ab] = channels(a);
      const [br, bg, bb] = channels(b);
      return ar + ag + ab - (br + bg + bb);
    });
    swatch[hue] = list[Math.floor(list.length / 2)] ?? 'currentColor';
  }
  return {
    facts,
    byId,
    issues,
    runs,
    people,
    personBySlug,
    personById,
    swatch,
    decades: [...decades].sort(),
  };
};

/** Give every issue its story slugs, from the lazy stories.json rows. */
export const attachStories = (index: FactsIndex, rows: StoryRow[]) => {
  const stories = new Map<string, Story>();
  for (const [title, issueId, peopleIds] of rows) {
    const slug = slugify(title);
    if (!slug) continue;
    const story = stories.get(slug) ?? { slug, title, issues: [], people: [] };
    if (!story.issues.includes(issueId)) story.issues.push(issueId);
    for (const id of peopleIds)
      if (!story.people.includes(id)) story.people.push(id);
    stories.set(slug, story);
    index.byId.get(issueId)?.stories.add(slug);
  }
  index.stories = stories;
  return index;
};

export type FieldMeta = { label: string; key: string; plural: string };

export const FIELD_META: Record<Field, FieldMeta> = {
  run: { label: 'Run', key: 'r', plural: 'runs' },
  decade: { label: 'Decade', key: 'd', plural: 'decades' },
  colour: { label: 'Colour', key: 'c', plural: 'colours' },
  artist: { label: 'Artist', key: 'a', plural: 'artists' },
  writer: { label: 'Writer', key: 'w', plural: 'writers' },
  read: { label: 'Readable here', key: 'p', plural: 'readable' },
  story: { label: 'Story', key: 's', plural: 'stories' },
  month: { label: 'Month', key: 'm', plural: 'months' },
  first: { label: 'First issues', key: 'i', plural: 'first issues' },
};

/** The fields the + Filter menu offers, in its order. */
export const MENU_FIELDS: Field[] = [
  'run',
  'decade',
  'colour',
  'artist',
  'writer',
  'read',
  'story',
  'month',
  'first',
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const valueLabel = (index: FactsIndex, field: Field, value: string) => {
  switch (field) {
    case 'run':
      return index.runs.find((r) => r.slug === value)?.name ?? value;
    case 'artist':
    case 'writer':
      return index.personBySlug.get(value)?.name ?? value;
    case 'story':
      return index.stories?.get(value)?.title ?? value.replace(/-/g, ' ');
    case 'month':
      return MONTH_NAMES[Number(value) - 1] ?? value;
    default:
      return value;
  }
};

export type ValueOption = { value: string; label: string };

/** Every value a list field can take, in the order the picker shows them. */
export const valueOptions = (
  index: FactsIndex,
  field: ListField | 'month',
): ValueOption[] => {
  switch (field) {
    case 'run':
      return index.runs.map((r) => ({ value: r.slug, label: r.name }));
    case 'decade':
      return index.decades.map((d) => ({ value: d, label: d }));
    case 'colour':
      return HUES.map((h) => ({
        value: h,
        label: h[0].toUpperCase() + h.slice(1),
      }));
    case 'artist':
    case 'writer': {
      const roles =
        field === 'artist'
          ? (['artist', 'cover'] as const)
          : (['writer'] as const);
      return index.people
        .map((p) => ({
          p,
          n: roles.reduce((sum, role) => sum + (p.n[role] ?? 0), 0),
        }))
        .filter(({ n }) => n > 0)
        .sort((a, b) => b.n - a.n || a.p.name.localeCompare(b.p.name))
        .map(({ p }) => ({ value: p.slug, label: p.name }));
    }
    case 'story':
      return [...(index.stories?.values() ?? [])]
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((s) => ({ value: s.slug, label: s.title }));
    case 'month':
      return MONTH_NAMES.map((label, i) => ({ value: String(i + 1), label }));
  }
};

/** The values one issue has for a field, for facetCounts. */
export const valuesOf =
  (field: ListField) =>
  (facts: Facts): Iterable<string> => {
    switch (field) {
      case 'run':
        return [facts.run];
      case 'decade':
        return [decadeOf(facts.y)];
      case 'colour':
        return [facts.hue];
      case 'artist':
        return facts.artists;
      case 'writer':
        return facts.writers;
      case 'story':
        return facts.stories;
    }
  };

/** A stable order for SHUFFLE: the same seed always deals the same deck. */
export const shuffled = <T>(items: T[], seed: string) => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++)
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const next = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

let index: FactsIndex | undefined;
let storiesLoad: Promise<FactsIndex> | undefined;
let version = 0;
const listeners = new Set<() => void>();

/** The facts for the real data, built on first use. */
export const getFacts = () =>
  (index ??= buildFacts({
    runs: runsData.runs as RunRow[],
    credits: creditsData as Credits,
    people: peopleData as PersonLite[],
    publicDomainBefore: runsData.publicDomainBefore,
  }));

export const STORIES_URL = '/lab/back-issues/data/stories.json';

/** Fetch stories.json once and attach it; resolves with the index. */
export const loadStories = () =>
  (storiesLoad ??= fetch(STORIES_URL)
    .then((res) => (res.ok ? (res.json() as Promise<StoryRow[]>) : []))
    .catch(() => [] as StoryRow[])
    .then((rows) => {
      attachStories(getFacts(), rows);
      version++;
      for (const listener of listeners) listener();
      return getFacts();
    }));

export const subscribeFacts = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const factsVersion = () => version;

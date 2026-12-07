/**
 * The data contract between the build-time pipeline (scripts/back-issues)
 * and the pages. Every JSON file under data/ is written by the pipeline and
 * typed here; nothing else writes them.
 *
 * Client-safe files (imported by client components, keep them small):
 *   data/runs.json     Run[] with Issue rows (extended below)
 *   data/people.json   PersonLite[]   (filter values, search, chips)
 *   data/credits.json  Credits        (issue -> person ids, for filtering)
 * Lazy client files (fetched from /lab/back-issues/data/*, never bundled):
 *   public/lab/back-issues/data/stories.json  StoryRow[] (instant search)
 * Server-only files (read by server components at build time):
 *   data/details/<run-slug>.json   Record<issueId, IssueDetail>
 *   data/people-detail.json        Record<personId, PersonDetail>
 */

/** Rights tier from WWW-34. A: 1930 or earlier (reader on). B: not renewed. C: a contribution renewed. D: renewed, 1964+, or non-US. */
export type Tier = 'A' | 'B' | 'C' | 'D';

/** Hue bucket of the dominant cover colour, the values of the colour filter. */
export const HUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'brown',
  'neutral',
  'black',
] as const;
export type Hue = (typeof HUES)[number];

/** Fields the pipeline adds to every Issue row in runs.json. */
export type IssueExtra = {
  /** Rights tier. */
  t: Tier;
  /** Hue bucket of `p` (the loudest cover colour) or `c`. */
  h: Hue;
  /** "Vol XI · No 2", when known. */
  v?: string;
};

export type Role = 'writer' | 'artist' | 'cover' | 'editor';

export type PersonLite = {
  /** Stable numeric id (the ISFDB author id where there is one, else 10_000_000 + n). */
  id: number;
  /** URL slug, unique: "virgil-finlay". Used in ?artist=virgil-finlay and /people/virgil-finlay. */
  slug: string;
  name: string;
  /** Issues this person is credited in, by role. */
  n: Partial<Record<Role, number>>;
  /** Total distinct issues. */
  total: number;
};

/** issueId -> person ids by role. Roles with no people are omitted. */
export type Credits = Record<string, Partial<Record<Role, number[]>>>;

/** [title, issueId, personIds] — one row per contents entry with a title. */
export type StoryRow = [title: string, issueId: string, people: number[]];

export type PersonRef = {
  id: number;
  /** The printed byline when it differs from the canonical name ("as by"). */
  as?: string;
};

export type ContentsEntry = {
  /** Printed page number as printed ("149", "ii"). */
  page?: string;
  /** IA leaf (0-based, as in archive.org/details/<id>/page/n<leaf>) the entry starts on. */
  leaf?: number;
  title: string;
  /** "short story", "novelette", "serial", "poem", "essay", "article", "letters", … */
  type?: string;
  /** Series or serial name ("The Giant World"). */
  series?: string;
  /** "Part 2 of 3" for serial instalments. */
  part?: string;
  writers: PersonRef[];
  artists: PersonRef[];
};

export type Ad = {
  leaf: number;
  /** IIIF region in percent of the page: [x, y, w, h], each 0–100. */
  region: [number, number, number, number];
  caption: string;
};

export type IssueDetail = {
  id: string;
  vol?: string;
  price?: string;
  /** Printed page range, "145–288". */
  pages?: string;
  leaves?: number;
  editors: PersonRef[];
  cover: PersonRef[];
  /** IA description (If, Byte), as plain text. */
  description?: string;
  contents: ContentsEntry[];
  /** Where the contents came from. */
  source: 'isfdb' | 'ia-description' | 'ocr' | 'none';
  isfdbPub?: number;
  /** Serials this issue carries a part of, with every part's issue id. */
  serials?: { title: string; parts: { id: string; part: string }[] }[];
  /** Period ads, tier A only, curated. */
  ads?: Ad[];
  /** Printed page -> leaf, for search hits and the reader ("149" -> 152). */
  pageMap?: Record<string, number>;
};

export type PersonDetail = {
  id: number;
  isfdb?: number;
  wikidata?: string;
  wikipedia?: string;
  /** One-line description from Wikidata or the enwiki summary. */
  summary?: string;
  born?: string;
  died?: string;
  /** issueId -> what they did in it ("cover", "The Ghost-Table (illustration)"). */
  credits: Record<string, string[]>;
};

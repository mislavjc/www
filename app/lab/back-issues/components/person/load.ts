import { findIssue, people } from '../../lib/data';
import {
  getIssueDetail,
  getPersonBySlug,
  peopleById,
  personName,
} from '../../lib/data-server';
import type { PersonLite, Role } from '../../lib/model';

export type CreditLine = {
  /** Issue id. */
  id: string;
  title: string;
  kind: 'illustration' | 'cover' | 'story' | 'editor';
  /** The other side of the credit: the writers of a drawing, the artists of a story. */
  with: { name: string; slug?: string }[];
};

export type Collaborator = { name: string; slug: string; count: number };

const ref = (id: number) => {
  const lite = peopleById.get(id);
  return { name: lite?.name ?? personName(id), slug: lite?.slug };
};

export const personParams = () =>
  people.filter((p) => p.total >= 2).map((p) => ({ slug: p.slug }));

export const ROLE_NAME: Record<Role, string> = {
  artist: 'Illustrator',
  cover: 'Cover artist',
  writer: 'Writer',
  editor: 'Editor',
};

/** Everything the person page shows, read at build time. */
export const loadPerson = (slug: string) => {
  const record = getPersonBySlug(slug);
  if (!record || record.minor) return undefined;
  const lite: PersonLite = peopleById.get(record.id) ?? {
    id: record.id,
    slug,
    name: record.name,
    n: {},
    total: Object.keys(record.credits).length,
  };
  const ids = Object.keys(record.credits)
    .filter((id) => findIssue(id))
    .toSorted((a, b) => {
      const x = findIssue(a)!.issue;
      const y = findIssue(b)!.issue;
      return x.y - y.y || x.m - y.m;
    });
  const lines: CreditLine[] = [];
  const partners = new Map<number, number>();
  const covers: string[] = [];
  for (const id of ids) {
    const detail = getIssueDetail(id);
    if (!detail) {
      for (const what of record.credits[id])
        lines.push({
          id,
          title: what,
          kind: what === 'cover' ? 'cover' : 'story',
          with: [],
        });
      continue;
    }
    if (detail.cover.some((p) => p.id === record.id)) {
      covers.push(id);
      lines.push({ id, title: 'Cover', kind: 'cover', with: [] });
    }
    if (detail.editors.some((p) => p.id === record.id))
      lines.push({ id, title: 'Editor', kind: 'editor', with: [] });
    for (const entry of detail.contents) {
      const drew = entry.artists.some((p) => p.id === record.id);
      const wrote = entry.writers.some((p) => p.id === record.id);
      if (!drew && !wrote) continue;
      const others = (drew ? entry.writers : entry.artists).filter(
        (p) => p.id !== record.id,
      );
      for (const o of others) partners.set(o.id, (partners.get(o.id) ?? 0) + 1);
      lines.push({
        id,
        title: entry.title + (entry.part ? ' (' + entry.part + ')' : ''),
        kind: drew ? 'illustration' : 'story',
        with: others.map((o) => ref(o.id)),
      });
    }
  }
  const collaborators: Collaborator[] = [...partners]
    .map(([id, count]) => ({ ...ref(id), count }))
    .filter(
      (c): c is Collaborator =>
        Boolean(c.slug) && !['the-editor', 'various'].includes(c.slug!),
    )
    .toSorted((a, b) => b.count - a.count)
    .slice(0, 16);
  const role = (Object.entries(lite.n) as [Role, number][]).toSorted(
    (a, b) => b[1] - a[1],
  )[0]?.[0];
  return {
    person: {
      id: record.id,
      slug,
      name: record.name,
      summary: record.summary,
      born: record.born,
      died: record.died,
      wikipedia: record.wikipedia,
      wikidata: record.wikidata,
      isfdb: record.isfdb,
      n: lite.n,
      total: lite.total,
      role: role ? ROLE_NAME[role] : undefined,
    },
    ids,
    lines,
    covers,
    collaborators,
  };
};

export type PersonData = NonNullable<ReturnType<typeof loadPerson>>;

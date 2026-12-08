'use client';

import { useMemo } from 'react';
import Link from 'next/link';

import { credits, people } from '../../lib/data';
import { useFilterState } from '../../lib/use-filters';

import { BASE, fmt } from './meta';

const byId = new Map(people.map((p) => [p.id, p]));
const HOUSE = new Set(['the-editor', 'various']);

/** The people credited most often among the issues in view. */
export const PeopleInView = () => {
  const { matching } = useFilterState();
  const top = useMemo(() => {
    const counts = new Map<number, number>();
    for (const id of matching) {
      const roles = credits[id];
      if (!roles) continue;
      const seen = new Set(Object.values(roles).flat());
      for (const pid of seen) counts.set(pid, (counts.get(pid) ?? 0) + 1);
    }
    return [...counts]
      .map(([id, n]) => ({ person: byId.get(id), n }))
      .filter(
        (x): x is { person: NonNullable<typeof x.person>; n: number } =>
          Boolean(x.person) && !HOUSE.has(x.person!.slug),
      )
      .toSorted((a, b) => b.n - a.n)
      .slice(0, 7);
  }, [matching]);
  if (!top.length) return null;
  return (
    <section
      aria-label="People in view"
      className="flex flex-wrap items-center gap-x-6 gap-y-2 max-md:hidden"
    >
      <h2 className="ds-label text-(--ds-muted)">People in view</h2>
      {top.map(({ person, n }) => (
        <Link
          key={person.id}
          href={BASE + '/people/' + person.slug}
          prefetch={false}
          className="flex min-h-10 items-center pointer-coarse:min-h-11 gap-2"
        >
          <span className="ds-body text-(--ds-ink) underline decoration-1 underline-offset-4">
            {person.name}
          </span>
          <span className="ds-num text-(--ds-muted)">{fmt(n)}</span>
        </Link>
      ))}
      <Link
        href={BASE + '/people'}
        className="ds-body flex min-h-10 items-center text-(--ds-muted) tabular-nums underline decoration-1 underline-offset-4 pointer-coarse:min-h-11"
      >
        All {fmt(people.length)}
      </Link>
    </section>
  );
};

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

import { people } from '../../lib/data';
import type { Role } from '../../lib/model';
import { BASE, fmt } from '../browse/meta';
import { TopNav } from '../nav/top-nav';

const PAGE = 120;

const ROLES: [Role | 'all', string][] = [
  ['all', 'Everyone'],
  ['artist', 'Artists'],
  ['cover', 'Cover artists'],
  ['writer', 'Writers'],
  ['editor', 'Editors'],
];

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const sorted = people
  .filter((p) => !['the-editor', 'various'].includes(p.slug))
  .toSorted((a, b) => b.total - a.total || a.name.localeCompare(b.name));
const folded = new Map(sorted.map((p) => [p.id, fold(p.name)]));

const roleLine = (n: Partial<Record<Role, number>>) =>
  (
    [
      ['writer', 'stories'],
      ['artist', 'drawings'],
      ['cover', 'covers'],
      ['editor', 'edited'],
    ] as const
  )
    .filter(([role]) => n[role])
    .map(([role, word]) => fmt(n[role]!) + ' ' + word)
    .join(' · ');

/** Everyone credited on the shelf, most issues first, filtered as you type. */
export const PeopleIndex = () => {
  const [role, setRole] = useState<Role | 'all'>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const q = fold(query.trim());
    return sorted.filter(
      (p) =>
        (role === 'all' || p.n[role]) && (!q || folded.get(p.id)!.includes(q)),
    );
  }, [role, query]);
  const more = shown < list.length;

  useEffect(() => {
    const el = end.current;
    if (!el || !more) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((n) => n + PAGE),
      { root: el.closest('.ds-shell'), rootMargin: '1200px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, shown]);

  return (
    <div className="flex flex-col gap-8 md:gap-12">
      <TopNav current="people" />
      <header className="flex flex-col gap-2">
        <h1 className="ds-title">People</h1>
        <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
          {fmt(sorted.length)} writers, artists and editors credited in the six
          runs, most issues first. Credits come from the ISFDB and the
          magazines’ own contents pages.
        </p>
      </header>
      <div className="flex flex-col gap-6 md:flex-row md:items-baseline md:justify-between">
        <fieldset className="flex flex-wrap items-baseline gap-x-6 gap-y-2 pointer-coarse:gap-y-8">
          <legend className="sr-only">Role</legend>
          {ROLES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={role === key}
              onClick={() => {
                setRole(key);
                setShown(PAGE);
              }}
              className={
                'ds-label ds-link bi-hit ' +
                (role === key
                  ? 'text-(--ds-ink) underline'
                  : 'text-(--ds-muted)')
              }
            >
              {label}
            </button>
          ))}
        </fieldset>
        <label className="-mt-2 flex items-center gap-3 border-b border-(--ds-ink) pt-2 pb-2 pointer-coarse:-mt-3 pointer-coarse:pt-3 has-focus-visible:shadow-[0_1px_0_var(--ds-ink)] md:w-80">
          <span className="sr-only">Find a person</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setShown(PAGE);
            }}
            placeholder="Find a person"
            autoComplete="off"
            spellCheck={false}
            className="ds-body min-w-0 flex-1 bg-transparent outline-none placeholder:text-(--ds-muted)"
          />
          <span className="ds-num text-(--ds-muted)" aria-live="polite">
            {fmt(list.length)}
          </span>
        </label>
      </div>
      <ol className="grid gap-x-8 md:grid-cols-3 xl:grid-cols-4">
        {list.slice(0, shown).map((person) => (
          <li key={person.id} className="border-b border-(--ds-rule)">
            <Link
              href={BASE + '/people/' + person.slug}
              prefetch={false}
              className="group flex min-h-11 items-baseline justify-between gap-4 py-2"
            >
              <span className="flex min-w-0 flex-col">
                <span className="ds-body truncate text-(--ds-ink) group-hover:underline">
                  {person.name}
                </span>
                <span className="ds-label text-pretty text-(--ds-muted)">
                  {roleLine(person.n)}
                </span>
              </span>
              <span className="ds-num shrink-0 text-(--ds-muted)">
                {fmt(person.total)} {person.total === 1 ? 'issue' : 'issues'}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {more && <div ref={end} className="h-px" />}
      {!list.length && (
        <p className="ds-body text-(--ds-muted)">
          Nobody on the shelf by that name.
        </p>
      )}
    </div>
  );
};

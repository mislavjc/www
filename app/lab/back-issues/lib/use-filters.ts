'use client';

import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { credits, people, runs } from './data';
import {
  type Facts,
  type FilterState,
  matches,
  parse,
  serialize,
} from './filters';

const slugs = new Map(people.map((p) => [p.id, p.slug]));
const named = (ids: number[] = []) =>
  new Set(
    ids.map((id) => slugs.get(id)).filter((s): s is string => Boolean(s)),
  );

const facts: Facts[] = runs.flatMap((run) =>
  run.issues.map((issue, i) => ({
    id: issue.id,
    run: run.slug,
    y: issue.y,
    m: issue.m,
    hue: issue.h,
    readable: issue.t === 'A' && Boolean(issue.leaves),
    first: i === 0,
    artists: named([
      ...(credits[issue.id]?.artist ?? []),
      ...(credits[issue.id]?.cover ?? []),
    ]),
    writers: named(credits[issue.id]?.writer),
    stories: new Set<string>(),
  })),
);

/** Placeholder until the controls branch lands; same shape as the contract. */
export const useFilterState = () => {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const state = useMemo(() => parse(params.toString()), [params]);
  const matching = useMemo(
    () => new Set(facts.filter((f) => matches(state, f)).map((f) => f.id)),
    [state],
  );
  const set = (
    next: FilterState,
    { push = false }: { push?: boolean } = {},
  ) => {
    const url = pathname + serialize(next);
    if (push) router.push(url, { scroll: false });
    else router.replace(url, { scroll: false });
  };
  return { state, set, facts, matching, count: matching.size };
};

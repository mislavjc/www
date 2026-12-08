'use client';

import { useEffect, useState } from 'react';

import { runs } from '../../lib/data';
import { lookup } from '../browse/meta';

export type PageHit = { page?: string; leaf?: number; snippet: string };
export type IssueHits = { id: string; pages: PageHit[]; total: number };
export type PagesResult =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'done'; issues: IssueHits[]; pages: number };

const COLLECTIONS = [...new Set(runs.map((run) => run.collection))];

/**
 * Full-text hits inside the scans from the Internet Archive's page search,
 * grouped per issue and limited to the issues on this shelf. Stand-in for
 * the controls branch's useFullText until it lands.
 */
export const usePages = (query: string): PagesResult => {
  const q = query.trim();
  const [answer, setAnswer] = useState<{ q: string; result: PagesResult }>({
    q: '',
    result: { status: 'idle' },
  });
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const setResult = (result: PagesResult) => setAnswer({ q, result });
    const url =
      'https://archive.org/services/search/beta/page_production/?service_backend=fts&hits_per_page=100&user_query=' +
      encodeURIComponent(
        '"' +
          q.replaceAll('"', '') +
          '" AND (' +
          COLLECTIONS.map((c) => 'collection:' + c).join(' OR ') +
          ')',
      );
    fetch(url, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        const hits: {
          fields: { identifier: string; page_num?: number };
          highlight?: { text?: string[] };
        }[] = data?.response?.body?.hits?.hits ?? [];
        const by = new Map<string, IssueHits>();
        for (const hit of hits) {
          const id = hit.fields.identifier;
          if (!lookup(id)) continue;
          const entry = by.get(id) ?? { id, pages: [], total: 0 };
          for (const text of hit.highlight?.text ?? []) {
            entry.total++;
            if (entry.pages.length < 2)
              entry.pages.push({ snippet: text.replace(/\s+/g, ' ').trim() });
          }
          by.set(id, entry);
        }
        const issues = [...by.values()].toSorted((a, b) => b.total - a.total);
        setResult({
          status: 'done',
          issues,
          pages: issues.reduce((n, i) => n + i.total, 0),
        });
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') setResult({ status: 'error' });
      });
    return () => controller.abort();
  }, [q]);
  if (q.length < 2) return { status: 'idle' };
  return answer.q === q ? answer.result : { status: 'loading' };
};

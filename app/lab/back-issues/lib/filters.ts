/**
 * Browse state and its URL form. The URL is the only store:
 *   ?q=lovecraft           search text
 *   ?run=weird-tales,byte  magazines (any of)
 *   ?decade=1950s          one decade
 *   ?sort=oldest           order (mixed when absent)
 */

/** How the wall is ordered. Mixed spreads magazines and eras; the others group by year. */
export type Sort = 'mixed' | 'oldest' | 'newest';
export const SORTS: Sort[] = ['mixed', 'oldest', 'newest'];
export const DEFAULT_SORT: Sort = 'mixed';

export type BrowseState = {
  q: string;
  runs: string[];
  decade: string;
  sort: Sort;
};

const DECADE = /^\d{3}0s$/;

export const parse = (search: string | URLSearchParams): BrowseState => {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search;
  const decade = params.get('decade') ?? '';
  return {
    q: params.get('q') ?? '',
    runs: (params.get('run') ?? '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean),
    decade: DECADE.test(decade) ? decade : '',
    sort: SORTS.find((s) => s === params.get('sort')) ?? DEFAULT_SORT,
  };
};

export const serialize = (state: BrowseState) => {
  const parts: string[] = [];
  if (state.q.trim()) parts.push('q=' + encodeURIComponent(state.q.trim()));
  if (state.runs.length)
    parts.push('run=' + state.runs.map((r) => encodeURIComponent(r)).join(','));
  if (state.decade) parts.push('decade=' + state.decade);
  if (state.sort !== DEFAULT_SORT) parts.push('sort=' + state.sort);
  return parts.length ? '?' + parts.join('&') : '';
};

export const decadeOf = (year: number) => Math.floor(year / 10) * 10 + 's';

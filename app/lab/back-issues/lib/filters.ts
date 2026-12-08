/**
 * Browse state and its URL form. The URL is the only store:
 *   ?q=lovecraft           search text
 *   ?run=weird-tales,byte  magazines (any of)
 *   ?decade=1950s          one decade
 */

export type BrowseState = {
  q: string;
  runs: string[];
  decade: string;
};

export const EMPTY: BrowseState = { q: '', runs: [], decade: '' };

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
  };
};

export const serialize = (state: BrowseState) => {
  const parts: string[] = [];
  if (state.q.trim()) parts.push('q=' + encodeURIComponent(state.q.trim()));
  if (state.runs.length)
    parts.push(
      'run=' + state.runs.map((r) => encodeURIComponent(r)).join(','),
    );
  if (state.decade) parts.push('decade=' + state.decade);
  return parts.length ? '?' + parts.join('&') : '';
};

export const decadeOf = (year: number) => Math.floor(year / 10) * 10 + 's';

export const isEmpty = (state: BrowseState) =>
  !state.q.trim() && !state.runs.length && !state.decade;

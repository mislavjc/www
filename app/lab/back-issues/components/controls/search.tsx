'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createInputHistory } from '@ui-sdk/core';
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@ui-sdk/react/autocomplete';
import { Dialog, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { useShortcut } from '@ui-sdk/react/shortcuts';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';

import { coverUrl } from '../../lib/data';
import {
  factsVersion,
  getFacts,
  loadStories,
  subscribeFacts,
} from '../../lib/facts';
import {
  countsLine,
  searchInstant,
  segments,
  type InstantResults,
} from '../../lib/search';

import { Recent, Return, Search } from './icons';

const BASE = '/lab/back-issues';
const issueHref = (run: string, id: string) => BASE + '/' + run + '/' + id;
const personHref = (slug: string) => BASE + '/people/' + slug;
export const fullTextHref = (q: string) =>
  BASE + '/search?q=' + encodeURIComponent(q.trim());

const RECENT_KEY = 'back-issues:recent';
const recentListeners = new Set<() => void>();
let recentRaw: string | null | undefined;
let recentList: string[] = [];
const NO_RECENTS: string[] = [];

const readRecents = () => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(RECENT_KEY);
  } catch {
    raw = null;
  }
  if (raw !== recentRaw) {
    recentRaw = raw;
    try {
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      recentList = Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string')
        : [];
    } catch {
      recentList = [];
    }
  }
  return recentList;
};

/** Earlier queries, oldest first, the way createInputHistory wants them. */
export const useRecents = () => {
  const recents = useSyncExternalStore(
    (cb) => {
      recentListeners.add(cb);
      return () => recentListeners.delete(cb);
    },
    readRecents,
    () => NO_RECENTS,
  );
  const remember = (q: string) => {
    const text = q.trim();
    if (text.length < 2) return;
    const next = [
      ...readRecents().filter((r) => r.toLowerCase() !== text.toLowerCase()),
      text,
    ].slice(-8);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      return;
    }
    for (const listener of recentListeners) listener();
  };
  return { recents, remember };
};

/** Instant results for a query; asks for stories.json the first time someone types. */
export const useInstantSearch = (query: string) => {
  const version = useSyncExternalStore(
    subscribeFacts,
    factsVersion,
    factsVersion,
  );
  const typing = query.trim().length > 0;
  useEffect(() => {
    if (typing) void loadStories();
  }, [typing]);
  return useMemo(() => searchInstant(getFacts(), query), [query, version]);
};

const Marked = ({ text, query }: { text: string; query: string }) => (
  <>
    {segments(text, query).map((s, i) =>
      s.match ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>,
    )}
  </>
);

/** Issues · People · Stories, as autocomplete groups whose items are links. */
const Groups = ({
  results,
  query,
}: {
  results: InstantResults;
  query: string;
}) => (
  <>
    <AutocompleteGroup
      className="bi-s-group"
      data-empty={results.issues.length ? undefined : ''}
    >
      <AutocompleteGroupLabel className="ds-label bi-c-muted bi-s-group-label">
        Issues · {results.issues.length}
      </AutocompleteGroupLabel>
      {results.issues.map((hit) => (
        <AutocompleteItem
          key={'i' + hit.id}
          value={'issue:' + hit.id}
          label={query}
          className="bi-s-item bi-s-issue"
          render={
            <NextLink
              href={issueHref(hit.run.slug, hit.id)}
              data-bi-thumb={hit.id}
            />
          }
        >
          <img
            className="bi-s-thumb ds-img"
            src={coverUrl(hit.id, 96)}
            alt=""
            width={48}
            height={64}
            loading="lazy"
          />
          <span className="bi-s-text">
            <span className="ds-label">
              <Marked text={hit.title} query={query} />
            </span>
            {hit.quote ? (
              <span className="ds-body bi-c-muted">
                “<Marked text={hit.quote} query={query} />”
              </span>
            ) : null}
          </span>
        </AutocompleteItem>
      ))}
    </AutocompleteGroup>
    <AutocompleteGroup
      className="bi-s-group"
      data-empty={results.people.length ? undefined : ''}
    >
      <AutocompleteGroupLabel className="ds-label bi-c-muted bi-s-group-label">
        People · {results.people.length}
      </AutocompleteGroupLabel>
      {results.people.map((hit) => (
        <AutocompleteItem
          key={'p' + hit.person.id}
          value={'person:' + hit.person.slug}
          label={query}
          className="bi-s-item"
          render={
            <NextLink href={personHref(hit.person.slug)} prefetch={false} />
          }
        >
          <span className="bi-s-text">
            <span className="ds-body">
              <Marked text={hit.person.name} query={query} />
            </span>
            <span className="ds-num bi-c-muted bi-s-note">{hit.note}</span>
          </span>
        </AutocompleteItem>
      ))}
    </AutocompleteGroup>
    <AutocompleteGroup
      className="bi-s-group"
      data-empty={results.stories.length ? undefined : ''}
    >
      <AutocompleteGroupLabel className="ds-label bi-c-muted bi-s-group-label">
        Stories · {results.stories.length}
      </AutocompleteGroupLabel>
      {results.stories.map((hit) => {
        const at = getFacts().issues.get(hit.issueId);
        return (
          <AutocompleteItem
            key={'s' + hit.story.slug}
            value={'story:' + hit.story.slug}
            label={query}
            className="bi-s-item"
            render={
              <NextLink
                href={at ? issueHref(at.run.slug, hit.issueId) : BASE}
              />
            }
          >
            <span className="bi-s-text">
              <span className="ds-body">
                <Marked text={hit.story.title} query={query} />
              </span>
              <span className="ds-num bi-c-muted bi-s-note">{hit.note}</span>
            </span>
          </AutocompleteItem>
        );
      })}
    </AutocompleteGroup>
  </>
);

const RecentGroup = ({ recents }: { recents: string[] }) =>
  recents.length ? (
    <AutocompleteGroup className="bi-s-recents">
      <AutocompleteGroupLabel className="ds-label bi-c-muted bi-s-group-label">
        Recent
      </AutocompleteGroupLabel>
      {recents
        .slice()
        .reverse()
        .map((q) => (
          <AutocompleteItem key={q} value={q} label={q} className="bi-c-row">
            <Recent />
            <span className="ds-label bi-c-row-label">{q}</span>
          </AutocompleteItem>
        ))}
    </AutocompleteGroup>
  ) : null;

const readableCount = () => getFacts().facts.filter((f) => f.readable).length;

/** The Enter row: search inside the scans. */
const InsideRow = ({ query, onRun }: { query: string; onRun: () => void }) => (
  <button type="button" tabIndex={-1} className="bi-s-inside" onClick={onRun}>
    <kbd className="bi-c-kbd" aria-hidden="true">
      <Return />
    </kbd>
    <span className="ds-label bi-s-wide">
      Search inside the {readableCount()} readable scans for “{query.trim()}”
    </span>
    <span className="ds-label bi-s-narrow">
      Search inside {readableCount()} scans
    </span>
    <span className="ds-num bi-c-muted bi-s-wide">
      takes 5–12 s the first time
    </span>
  </button>
);

/** Phones show what fits above "Search inside" (OXC): two issues, three people, stories only when nothing else matched. */
const phoneCut = (results: InstantResults): InstantResults => {
  const issues = results.issues.slice(0, 2);
  const people = results.people.slice(0, 3);
  return {
    ...results,
    issues,
    people,
    stories: issues.length || people.length ? [] : results.stories.slice(0, 3),
  };
};

const PHONE = '(max-width: 767px)';
const subscribePhone = (fn: () => void) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
};
/** Phone width; false on the server and the first client render. */
const usePhone = () =>
  useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );

/** Give the results room under the landing field: bring it near the top of the view first. */
const roomBelow = (el: HTMLElement | null) => {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.bottom < window.innerHeight * 0.45) return;
  el.style.scrollMarginTop = '96px';
  el.scrollIntoView({ block: 'start' });
};

type FieldProps = {
  /** Where the field lives: the big landing field, or the ⌘K dialog. */
  variant: 'page' | 'dialog';
  onDone?: () => void;
};

/**
 * Autocomplete: the text is the value. Results are instant and local;
 * Enter with nothing highlighted searches inside the scans.
 */
const SearchAutocomplete = ({ variant, onDone }: FieldProps) => {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const results = useInstantSearch(query);
  const { recents, remember } = useRecents();
  const [field, setField] = useState<HTMLFormElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const phone = usePhone();
  const [focused, setFocused] = useState(false);
  const focusMode = variant === 'page' && phone && focused;
  const cancel = () => {
    setQuery('');
    setOpen(false);
    setFocused(false);
    input.current?.blur();
  };
  const live = useRef({ query, recents });
  useEffect(() => {
    live.current = { query, recents };
  });
  const history = useRef<ReturnType<typeof createInputHistory<string>> | null>(
    null,
  );
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    history.current ??= createInputHistory<string>({
      entries: () => live.current.recents,
      read: () => live.current.query,
      write: (value) => setQuery(value),
    });
    if (history.current.keydown(event.nativeEvent)) event.preventDefault();
  };
  const typed = query.trim().length >= 2;
  const pending = typed && results.pending;
  const runInside = () => {
    if (!query.trim()) return;
    remember(query);
    setOpen(false);
    setFocused(false);
    onDone?.();
    router.push(fullTextHref(query));
  };
  return (
    <Autocomplete
      value={query}
      onValueChange={(value, details) => {
        if (details.reason === 'item-press' && !recents.includes(value)) {
          remember(query);
          setFocused(false);
          onDone?.();
          details.cancel();
          return;
        }
        setQuery(value);
        const next = value.trim().length >= 2 || (!value && recents.length > 0);
        if (
          variant === 'page' &&
          !focusMode &&
          query.trim().length < 2 &&
          value.trim().length >= 2
        )
          roomBelow(field);
        setOpen(next);
      }}
      open={open && (typed || recents.length > 0)}
      onOpenChange={setOpen}
      filter={false}
      openOnFocus={variant === 'dialog'}
      status={pending ? 'loading' : 'idle'}
      modal={false}
    >
      <form
        role="search"
        className={'bi-s-field bi-s-field-' + variant}
        ref={setField}
        data-bi-search-field=""
        data-focus-mode={focusMode ? '' : undefined}
        onSubmit={(event) => {
          event.preventDefault();
          runInside();
        }}
      >
        <Search className="bi-s-icon" size={variant === 'page' ? 24 : 16} />
        <AutocompleteInput
          ref={input}
          type="search"
          autoFocus={variant === 'dialog'}
          className={
            (variant === 'page' ? 'ds-title' : 'ds-body') + ' bi-s-input'
          }
          placeholder={
            phone ? 'Search…' : 'Search titles, stories, people, years…'
          }
          aria-label="Search Back Issues"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && focusMode && !open) cancel();
            onKeyDown(event);
          }}
          onFocus={() => setFocused(true)}
        />
        {typed ? (
          <span className="ds-num bi-c-muted bi-s-counts">
            {countsLine(results)}
          </span>
        ) : variant === 'page' ? (
          <span className="bi-s-hint" aria-hidden="true">
            <kbd className="ds-num bi-c-kbd">/</kbd>
            <span className="ds-label bi-c-muted">Search</span>
          </span>
        ) : null}
        {focusMode ? (
          <button
            type="button"
            className="bi-c-action bi-s-cancel"
            onClick={cancel}
          >
            <span className="ds-label">Cancel</span>
          </button>
        ) : null}
      </form>
      {focusMode ? <div className="bi-s-cover" aria-hidden="true" /> : null}
      <AutocompleteContent
        anchor={field}
        side="bottom"
        align="start"
        sideOffset={focusMode ? 0 : variant === 'page' ? 48 : 8}
        collisionPadding={focusMode ? 0 : undefined}
        className={
          'bi-s-results bi-s-results-' +
          variant +
          (focusMode ? ' bi-s-results-dialog bi-s-results-focus' : '')
        }
        data-pending={pending ? '' : undefined}
        aria-busy={pending || undefined}
      >
        <AutocompleteList
          className={typed ? 'bi-s-columns' : 'bi-s-recent-list'}
        >
          {typed ? (
            <Groups
              results={focusMode ? phoneCut(results) : results}
              query={query}
            />
          ) : (
            <RecentGroup recents={recents} />
          )}
        </AutocompleteList>
        {typed ? (
          <AutocompleteEmpty className="bi-s-empty ds-body bi-c-muted">
            {pending
              ? 'Searching the stories…'
              : 'Nothing for “' + query.trim() + '”. Try a name or a year.'}
          </AutocompleteEmpty>
        ) : null}
        {typed ? <InsideRow query={query} onRun={runInside} /> : null}
      </AutocompleteContent>
    </Autocomplete>
  );
};

/** The big search field on the landing page (S1). / focuses it. */
export const SearchField = () => <SearchAutocomplete variant="page" />;

const focusPageField = () => {
  const el = document.querySelector<HTMLInputElement>(
    '[data-bi-search-field] input',
  );
  if (!el || el.closest('[role="dialog"]')) return false;
  el.focus();
  return true;
};

/**
 * ⌘K anywhere, and / when the page has no search field of its own: a
 * dialog (createPopup's dialog preset) holding the same autocomplete.
 */
export const CommandK = () => {
  const [open, setOpen] = useState(false);
  const returnTo = useRef<HTMLElement | null>(null);
  const show = () => {
    const active = document.activeElement;
    returnTo.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    setOpen(true);
  };
  useShortcut('mod+k', () => (open ? setOpen(false) : show()), {
    allowInInput: 'modifier',
    description: 'Search',
  });
  useShortcut(
    '/',
    () => {
      if (!focusPageField()) show();
    },
    { description: 'Search' },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="bi-s-dialog"
        finalFocus={() =>
          returnTo.current?.isConnected ? returnTo.current : null
        }
      >
        <DialogTitle className="bi-c-sr">Search Back Issues</DialogTitle>
        {open ? (
          <SearchAutocomplete variant="dialog" onDone={() => setOpen(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

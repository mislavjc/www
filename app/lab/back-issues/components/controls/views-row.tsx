'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover';
import { useShortcut, useShortcutHint } from '@ui-sdk/react/shortcuts';

import { slugify } from '../../lib/facts';
import {
  parse,
  serialize,
  type Filter,
  type FilterState,
} from '../../lib/filters';
import { sentenceParts } from '../../lib/sentence';
import { countLabel, useFilterState } from '../../lib/use-filters';

import { Bookmark, Check, Cross, Link } from './icons';

export type SavedView = { name: string; slug: string; search: string };

const KEY = 'back-issues:views';
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: SavedView[] = [];

const readViews = (): SavedView[] => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const list = raw ? (JSON.parse(raw) as SavedView[]) : [];
    cached = Array.isArray(list)
      ? list.filter((v) => v && typeof v.search === 'string' && v.name)
      : [];
  } catch {
    cached = [];
  }
  return cached;
};

const writeViews = (views: SavedView[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(views));
  } catch {
    return;
  }
  for (const listener of listeners) listener();
};

const subscribeViews = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

const EMPTY_VIEWS: SavedView[] = [];

/** Saved views are named URLs in localStorage; the link itself is the plain filter URL. */
export const useSavedViews = () => {
  const views = useSyncExternalStore(
    subscribeViews,
    readViews,
    () => EMPTY_VIEWS,
  );
  return {
    views,
    save: (name: string, state: FilterState) => {
      const slug = slugify(name) || 'view';
      const search = serialize(state);
      writeViews([
        ...views.filter((v) => v.slug !== slug),
        { name: name.trim(), slug, search },
      ]);
    },
    forget: (slug: string) => writeViews(views.filter((v) => v.slug !== slug)),
  };
};

const currentMonth = () => new Date().getMonth() + 1;
const subscribeNothing = () => () => {};

const only = (state: FilterState, filters: Filter[]): FilterState => ({
  ...state,
  filters,
  shuffle: undefined,
});

const sameFilters = (a: FilterState, b: FilterState) =>
  serialize({ ...a, sort: 'oldest', layout: 'calendar' }) ===
  serialize({ ...b, sort: 'oldest', layout: 'calendar' });

const ViewLink = ({
  label,
  count,
  target,
  active,
  onPick,
}: {
  label: string;
  count?: number;
  target: FilterState;
  active: boolean;
  onPick: (state: FilterState) => void;
}) => (
  <a
    href={filtersHrefSafe(target)}
    className="bi-c-view"
    aria-current={active ? 'true' : undefined}
    onClick={(event) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.button !== 0
      )
        return;
      event.preventDefault();
      onPick(target);
    }}
  >
    <span className="ds-body bi-c-view-label">{label}</span>
    {count === undefined ? null : (
      <span className="ds-body bi-c-muted bi-c-tabular bi-c-view-count">
        {count.toLocaleString('en-US')}
      </span>
    )}
  </a>
);

const filtersHrefSafe = (state: FilterState) => serialize(state) || '?';

const defaultName = (state: FilterState, count: number) =>
  sentenceParts(state, count)
    .filter((p) => p.value)
    .slice(1)
    .map((p) => p.text.replace(/[“”]/g, ''))
    .filter((t) => t !== 'every run' && t !== 'anyone')
    .join(' ') || 'My view';

const SaveView = () => {
  const { state, count } = useFilterState();
  const { save } = useSavedViews();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const hint = useShortcutHint('mod+s');
  const show = (next: boolean) => {
    if (next && !open) setName(defaultName(state, count));
    setOpen(next);
  };
  useShortcut('mod+s', () => show(true), {
    allowInInput: 'modifier',
    description: 'Save this view',
  });
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger
        className="bi-c-action"
        aria-keyshortcuts={hint.ariaKeyshortcuts}
      >
        <Bookmark />
        <span className="ds-body">Save view</span>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="bi-c-panel bi-c-save"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            save(name, state);
            setOpen(false);
          }}
        >
          <PopoverTitle className="bi-c-panel-head ds-label bi-c-muted">
            Save current view
          </PopoverTitle>
          <div className="bi-c-save-row">
            <input
              autoFocus
              className="ds-body bi-c-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-label="View name"
            />
            <button type="submit" className="bi-c-action">
              <span className="ds-body">Save</span>
              <kbd className="ds-num bi-c-kbd">{hint.text}</kbd>
            </button>
          </div>
          <p className="ds-body bi-c-muted bi-c-save-url">
            {serialize(state) || 'All issues'}
          </p>
        </form>
      </PopoverContent>
    </Popover>
  );
};

const CopyLink = () => {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  return (
    <button
      type="button"
      className="bi-c-action bi-c-copy"
      data-copied={copied ? '' : undefined}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(window.location.href)
          .then(() => setCopied(true));
      }}
    >
      <span className="bi-c-copy-face" aria-hidden={copied}>
        <Link />
        <span className="ds-body">Copy link</span>
      </span>
      <span className="bi-c-copy-face bi-c-copy-done" aria-hidden={!copied}>
        <Check />
        <span className="ds-body">Link copied</span>
      </span>
      <span className="bi-c-sr" aria-live="polite">
        {copied ? 'Link copied' : ''}
      </span>
    </button>
  );
};

/**
 * VIEWS: ALL · READABLE HERE · FIRST ISSUES · THIS MONTH · SHUFFLE and your
 * saved views, each a plain link to its filter URL; then the count, SAVE
 * VIEW (⌘S) and COPY LINK.
 */
export const ViewsRow = ({ className }: { className?: string }) => {
  const { state, set, facts, count } = useFilterState();
  const { views, forget } = useSavedViews();
  const month = useSyncExternalStore(subscribeNothing, currentMonth, () => 0);
  const totals = useMemo(() => {
    let readable = 0;
    let first = 0;
    let inMonth = 0;
    for (const f of facts.facts) {
      if (f.readable) readable++;
      if (f.first) first++;
      if (f.m === month) inMonth++;
    }
    return { all: facts.facts.length, readable, first, inMonth };
  }, [facts, month]);
  const pick = (next: FilterState) => set(next);
  const builtIns: { label: string; count?: number; target: FilterState }[] = [
    { label: 'All', count: totals.all, target: only(state, []) },
    {
      label: 'Readable here',
      count: totals.readable,
      target: only(state, [{ field: 'read' }]),
    },
    {
      label: 'First issues',
      count: totals.first,
      target: only(state, [{ field: 'first' }]),
    },
    {
      label: 'This month',
      count: month ? totals.inMonth : undefined,
      target: only(state, month ? [{ field: 'month', value: month }] : []),
    },
  ];
  const shuffleSeed = state.shuffle;
  return (
    <div
      className={'bi-c-views' + (className ? ' ' + className : '')}
      data-filtered={state.filters.length ? '' : undefined}
    >
      <nav className="bi-c-views-list" aria-label="Views">
        <span className="ds-label bi-c-muted bi-c-views-title">Views</span>
        {builtIns.map((view) => (
          <ViewLink
            key={view.label}
            {...view}
            active={!shuffleSeed && sameFilters(state, view.target)}
            onPick={pick}
          />
        ))}
        <ViewLink
          label="Shuffle"
          target={{ ...state, shuffle: shuffleSeed ?? 'deal' }}
          active={Boolean(shuffleSeed)}
          onPick={(next) =>
            set({ ...next, shuffle: Math.random().toString(36).slice(2, 8) })
          }
        />
        {views.map((view) => {
          const target = parse(view.search);
          return (
            <span key={view.slug} className="bi-c-saved">
              <ViewLink
                label={view.name}
                target={target}
                active={sameFilters(state, target)}
                onPick={pick}
              />
              <button
                type="button"
                className="bi-c-forget"
                aria-label={'Forget the view ' + view.name}
                onClick={() => forget(view.slug)}
              >
                <Cross />
              </button>
            </span>
          );
        })}
      </nav>
      <div className="bi-c-views-actions">
        <span
          className="ds-body bi-c-tabular bi-c-count-slot"
          aria-live="polite"
        >
          {countLabel(count)}
        </span>
        <SaveView />
        <CopyLink />
      </div>
    </div>
  );
};

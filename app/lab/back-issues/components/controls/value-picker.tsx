'use client';

import { useEffect, useMemo, useReducer, useState } from 'react';
import { createVirtualizer } from '@ui-sdk/core';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  type ListData,
} from '@ui-sdk/react/combobox';

import {
  FIELD_META,
  loadStories,
  valueOptions,
  valuesOf,
  type ValueOption,
} from '../../lib/facts';
import {
  facetCounts,
  getFilter,
  matches,
  operatorLabel,
  removeFilter,
  setFilter,
  type ListField,
} from '../../lib/filters';
import { score, segments } from '../../lib/search';
import { useFilterState } from '../../lib/use-filters';

import { Check } from './icons';

export type PickerField = ListField | 'month';

const VIRTUAL_FROM = 40;
const LIST_PAD = 4;

/** The row height the panel's CSS settles on (--bi-row: 32px, 44px on touch, 48px in a sheet). */
const rowOf = (el: HTMLElement | null) =>
  (el && parseFloat(getComputedStyle(el).getPropertyValue('--bi-row'))) || 32;

type Row = ValueOption & { count: number };

/** Rows in view only, from createVirtualizer; rebuilt when the match count changes. */
const VirtualRows = ({
  items,
  scroller,
  render,
}: {
  items: Row[];
  scroller: HTMLElement | null;
  render: (item: Row, index: number, top?: number) => React.ReactNode;
}) => {
  const n = items.length;
  const row = rowOf(scroller);
  const virtual = useMemo(
    () =>
      createVirtualizer({
        count: () => n,
        estimate: () => row,
        overscan: 6,
        scrollMargin: LIST_PAD,
      }),
    [n, row],
  );
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => virtual.subscribe(bump), [virtual]);
  useEffect(
    () => (scroller ? virtual.connect(scroller) : undefined),
    [virtual, scroller],
  );
  return (
    <div className="bi-c-virtual" style={{ height: n * row }}>
      {virtual
        .items()
        .map((v) =>
          items[v.index] ? render(items[v.index], v.index, v.start) : null,
        )}
    </div>
  );
};

/** Scroll a fixed-row list just far enough to show a row. */
const reveal = (el: HTMLElement | null, index: number, reset = false) => {
  if (!el || index < 0) return;
  if (reset) {
    el.scrollTop = 0;
    return;
  }
  const row = rowOf(el);
  const top = LIST_PAD + index * row;
  if (top < el.scrollTop) el.scrollTop = top;
  else if (top + row > el.scrollTop + el.clientHeight)
    el.scrollTop = top + row - el.clientHeight;
};

/**
 * Pick the values of one field: Combobox with `multiple` (createPopup +
 * createListbox + createSelection), createVirtualizer for the people and
 * story lists. Counts are facet-minus-itself, so each row says what picking
 * it gives; zero rows stay reachable and read muted.
 */
export const ValuePicker = ({
  field,
  open,
  anchor,
  onOpenChange,
  onClosed,
}: {
  field: PickerField;
  open: boolean;
  anchor: HTMLElement | { getBoundingClientRect: () => DOMRect } | null;
  onOpenChange: (open: boolean) => void;
  onClosed?: () => void;
}) => {
  const { state, set, facts, count } = useFilterState();
  const [query, setQuery] = useState('');
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const loading = field === 'story' && !facts.stories;
  useEffect(() => {
    if (open && loading) void loadStories();
  }, [open, loading]);

  const rows = useMemo<Row[]>(() => {
    if (!open) return [];
    const options = valueOptions(facts, field);
    if (field === 'month') {
      const counts = new Map<number, number>();
      for (const f of facts.facts)
        if (matches(state, f, 'month'))
          counts.set(f.m, (counts.get(f.m) ?? 0) + 1);
      return options.map((o) => ({
        ...o,
        count: counts.get(Number(o.value)) ?? 0,
      }));
    }
    const counts = facetCounts(state, facts.facts, field, valuesOf(field));
    const out = options.map((o) => ({ ...o, count: counts.get(o.value) ?? 0 }));
    if (field === 'artist' || field === 'writer')
      out.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return out;
  }, [open, facts, field, state, loading]);
  const byValue = useMemo(() => new Map(rows.map((r) => [r.value, r])), [rows]);

  const filter = getFilter(state, field);
  const listFilter = filter && 'values' in filter ? filter : undefined;
  const values =
    field === 'month'
      ? filter && 'value' in filter
        ? [String(filter.value)]
        : []
      : (listFilter?.values ?? []);
  const op = listFilter?.op ?? 'is';
  const heading =
    FIELD_META[field].label +
    ' ' +
    operatorLabel(op, Math.max(values.length, 1));

  const commit = (next: string[]) => {
    if (field === 'month') {
      const value = Number(next.at(-1));
      set(
        value
          ? setFilter(state, { field: 'month', value })
          : removeFilter(state, 'month'),
      );
      onOpenChange(false);
      return;
    }
    set(
      next.length
        ? setFilter(state, { field, op, values: next })
        : removeFilter(state, field),
    );
  };

  const virtualize = rows.length > VIRTUAL_FROM;

  const renderRow = (item: Row, index: number, top?: number) => (
    <ComboboxItem
      key={item.value}
      value={item.value}
      label={item.label}
      index={index}
      className="bi-c-row"
      data-zero={item.count === 0 ? '' : undefined}
      style={top === undefined ? undefined : { top }}
    >
      {field === 'colour' ? (
        <span
          className="bi-c-swatch"
          style={{
            background: facts.swatch[item.value as keyof typeof facts.swatch],
          }}
        />
      ) : null}
      <span className="ds-body bi-c-row-label" title={item.label}>
        {segments(item.label, query).map((s, i) =>
          s.match ? (
            <mark key={i}>{s.text}</mark>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )}
      </span>
      <span className="ds-body bi-c-muted bi-c-count">
        {item.count.toLocaleString('en-US')}
      </span>
      <span className="bi-c-check">
        <ComboboxItemIndicator>
          <Check />
        </ComboboxItemIndicator>
      </span>
    </ComboboxItem>
  );

  return (
    <Combobox<string, boolean>
      multiple={field !== 'month'}
      value={field === 'month' ? (values[0] ?? null) : values}
      onValueChange={(next: string | string[] | null) =>
        commit(next === null ? [] : Array.isArray(next) ? next : [next])
      }
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery('');
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed?.();
      }}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        reveal(scroller, 0, true);
      }}
      items={rows as unknown as ListData<string>}
      filter={(item, q) => (q.trim() ? (score(item.label, q)?.score ?? 0) : 1)}
      itemToLabel={(value) => byValue.get(value)?.label ?? value}
      status={loading ? 'loading' : 'idle'}
      presentation="auto"
      modal="pointer"
      onHighlight={(_, { index }) => {
        if (virtualize) reveal(scroller, index);
      }}
    >
      <ComboboxContent
        anchor={anchor}
        side="bottom"
        align="start"
        sideOffset={8}
        className="bi-c-panel bi-c-picker"
        data-field={field}
      >
        <div className="bi-c-panel-head">
          <ComboboxInput
            autoFocus
            className="ds-body bi-c-input"
            placeholder={heading}
            aria-label={heading}
          />
          <span className="ds-num bi-c-muted">
            {count.toLocaleString('en-US')} in view
          </span>
        </div>
        <div className="bi-c-scroller" ref={setScroller}>
          <ComboboxList className="bi-c-list">
            {(list) => {
              const items = list.items as unknown as Row[];
              if (!virtualize)
                return items.map((item, i) => renderRow(item, i));
              return (
                <VirtualRows
                  items={items}
                  scroller={scroller}
                  render={renderRow}
                />
              );
            }}
          </ComboboxList>
          <ComboboxEmpty className="bi-c-empty ds-body">
            {loading
              ? 'Loading the stories…'
              : 'No ' +
                FIELD_META[field].plural +
                ' match “' +
                query.trim() +
                '”.'}
          </ComboboxEmpty>
        </div>
      </ComboboxContent>
    </Combobox>
  );
};

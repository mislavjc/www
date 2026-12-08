'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  type ListData,
} from '@ui-sdk/react/combobox';
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@ui-sdk/react/menu';
import { useShortcut } from '@ui-sdk/react/shortcuts';

import {
  FIELD_META,
  MENU_FIELDS,
  loadStories,
  valueLabel,
  valueOptions,
  valuesOf,
  type FactsIndex,
} from '../../lib/facts';
import {
  facetCounts,
  getFilter,
  isList,
  isListField,
  operatorLabel,
  removeFilter,
  setFilter,
  type Field,
  type Filter,
  serialize,
  type FilterState,
  type ListField,
} from '../../lib/filters';
import { score, segments } from '../../lib/search';
import { countLabel, useFilterState } from '../../lib/use-filters';

import { ChipItem, ChipRow } from './chip-row';
import { Check, Cross, FieldIcon, Link, Plus } from './icons';
import { ValuePicker, type PickerField } from './value-picker';

const subscribeNothing = () => () => {};

type Anchor = { getBoundingClientRect: () => DOMRect };

const Marked = ({ text, query }: { text: string; query: string }) => (
  <>
    {segments(text, query).map((s, i) =>
      s.match ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>,
    )}
  </>
);

/** The shelf, or whatever the page marks as where Esc goes back to. */
const backToShelf = () => {
  const shelf = document.querySelector<HTMLElement>('[data-bi-shelf]');
  if (shelf) {
    if (!shelf.hasAttribute('tabindex')) shelf.setAttribute('tabindex', '-1');
    shelf.focus({ preventScroll: true });
    shelf.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else (document.activeElement as HTMLElement | null)?.blur();
};

type OpChoice = 'is' | 'not' | 'any';

const opChoice = (filter: Filter): OpChoice =>
  isList(filter)
    ? filter.op === 'not'
      ? 'not'
      : filter.values.length > 1
        ? 'any'
        : 'is'
    : 'is';

const OP_LABEL: Record<OpChoice, string> = {
  is: 'is',
  not: 'is not',
  any: 'is any of',
};

const OperatorMenu = ({
  filter,
  main,
  onChange,
}: {
  filter: Filter & { op: 'is' | 'not'; values: string[] };
  main: React.RefObject<HTMLButtonElement | null>;
  onChange: (choice: OpChoice) => void;
}) => {
  const label = operatorLabel(filter.op, filter.values.length);
  return (
    <Menu>
      <MenuTrigger
        tabIndex={-1}
        className="ds-body bi-chip-op"
        aria-label={'Operator: ' + label}
      >
        <span className="bi-chip-op-text">{label}</span>
      </MenuTrigger>
      <MenuContent
        side="bottom"
        align="start"
        sideOffset={8}
        className="bi-c-panel bi-c-menu"
        finalFocus={() => main.current}
      >
        <MenuRadioGroup
          value={opChoice(filter)}
          onValueChange={(v) => onChange(v as OpChoice)}
        >
          <MenuGroupLabel className="bi-c-panel-head">
            <span className="ds-label bi-c-muted">Operator</span>
            <kbd className="ds-num bi-c-kbd bi-c-head-kbd">O</kbd>
          </MenuGroupLabel>
          {(['is', 'not', 'any'] as const).map((choice) => (
            <MenuRadioItem
              key={choice}
              value={choice}
              label={OP_LABEL[choice]}
              closeOnSelect
              className="bi-c-row"
            >
              <span className="ds-body bi-c-row-label">{OP_LABEL[choice]}</span>
              <span className="bi-c-check">
                <MenuItemIndicator>
                  <Check />
                </MenuItemIndicator>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
};

const valuesText = (facts: FactsIndex, filter: Filter) => {
  if (filter.field === 'month')
    return valueLabel(facts, 'month', String(filter.value));
  if (!isList(filter)) return '';
  return filter.values
    .map((v) => {
      const label = valueLabel(facts, filter.field, v);
      return filter.field === 'colour'
        ? label[0].toUpperCase() + label.slice(1)
        : label;
    })
    .join(', ');
};

const Chip = ({
  filter,
  index,
  facts,
  pending,
  register,
  onEdit,
  onRemove,
  onOperator,
}: {
  filter: Filter;
  index: number;
  facts: FactsIndex;
  pending?: boolean;
  register: (field: Field, el: HTMLElement | null) => void;
  onEdit: (field: Field) => void;
  onRemove: (field: Field) => void;
  onOperator: (filter: Filter, choice: OpChoice | 'cycle') => void;
}) => {
  const main = useRef<HTMLButtonElement>(null);
  const meta = FIELD_META[filter.field];
  const list = isList(filter) ? filter : undefined;
  const text = pending ? '' : valuesText(facts, filter);
  const editable = isListField(filter.field) || filter.field === 'month';
  const sentence =
    meta.label +
    (list ? ' ' + operatorLabel(list.op, list.values.length) : '') +
    (text ? ' ' + text : '');
  const swatches = filter.field === 'colour' && list ? list.values : [];
  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onRemove(filter.field);
    } else if ((event.key === 'o' || event.key === 'O') && list) {
      event.preventDefault();
      onOperator(filter, 'cycle');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      backToShelf();
    }
  };
  return (
    <div
      className="bi-chip"
      data-bi-chip={filter.field}
      data-pending={pending ? '' : undefined}
      ref={(el) => register(filter.field, el)}
    >
      <span
        className="bi-chip-field"
        onClick={editable ? () => onEdit(filter.field) : undefined}
      >
        <FieldIcon field={filter.field} />
        <span className={'ds-label ' + (editable ? 'bi-c-muted' : '')}>
          {meta.label}
        </span>
      </span>
      {list ? (
        <OperatorMenu
          filter={list}
          main={main}
          onChange={(choice) => onOperator(filter, choice)}
        />
      ) : filter.field === 'month' ? (
        <span className="ds-body bi-chip-op bi-chip-op-static">is</span>
      ) : null}
      {editable ? (
        <ChipItem
          ref={main}
          value={filter.field}
          index={index}
          className="bi-chip-main"
          aria-label={
            sentence +
            '. Enter edits, Backspace removes, O changes the operator.'
          }
          aria-keyshortcuts="Enter Backspace O"
          aria-haspopup="listbox"
          title={text}
          onClick={() => onEdit(filter.field)}
          onKeyDown={onKeyDown}
        >
          {swatches.map((v) => (
            <span
              key={v}
              className="bi-c-swatch"
              style={{
                background: facts.swatch[v as keyof typeof facts.swatch],
              }}
            />
          ))}
          <span className="ds-body bi-chip-values">{text || '…'}</span>
          {list && list.values.length > 1 ? (
            <span className="ds-body bi-chip-values-short">
              {list.values.length} {meta.plural}
            </span>
          ) : null}
        </ChipItem>
      ) : (
        <ChipItem
          ref={main}
          value={filter.field}
          index={index}
          className="bi-chip-main bi-chip-toggle"
          aria-label={sentence + '. Backspace removes.'}
          aria-keyshortcuts="Backspace"
          onKeyDown={onKeyDown}
        />
      )}
      <button
        type="button"
        tabIndex={-1}
        className="bi-chip-remove"
        aria-label={'Remove ' + meta.label + ' filter'}
        onClick={() => onRemove(filter.field)}
      >
        <Cross />
      </button>
    </div>
  );
};

type MenuRow =
  | { value: string; label: string; kind: 'field'; field: Field }
  | {
      value: string;
      label: string;
      kind: 'value';
      field: ListField;
      v: string;
      count: number;
    };

const FIELD_SEARCH: Field[] = [
  'run',
  'decade',
  'colour',
  'artist',
  'writer',
  'story',
];

const GROUP_CAP = 3;

const menuRows = (
  facts: FactsIndex,
  state: FilterState,
  query: string,
): MenuRow[] => {
  const q = query.trim();
  const fields = MENU_FIELDS.map((field) => ({
    value: 'f:' + field,
    label: FIELD_META[field].label,
    kind: 'field' as const,
    field,
  }));
  if (!q) return fields;
  const key = q.length === 1 ? q.toLowerCase() : '';
  const matched: { row: MenuRow; score: number }[] = [];
  for (const row of fields) {
    if (key && FIELD_META[row.field].key === key)
      matched.push({ row, score: 2 });
    else {
      const hit = score(row.label, q);
      if (hit) matched.push({ row, score: hit.score });
    }
  }
  matched.sort((a, b) => b.score - a.score);
  const values: { row: MenuRow & { count: number }; score: number }[] = [];
  if (q.length >= 2)
    for (const field of FIELD_SEARCH as ListField[]) {
      if (field === 'story' && !facts.stories) continue;
      const counts = facetCounts(state, facts.facts, field, valuesOf(field));
      const group: (typeof values)[number][] = [];
      for (const option of valueOptions(facts, field)) {
        const count = counts.get(option.value) ?? 0;
        if (!count) continue;
        const hit = score(option.label, q);
        if (!hit) continue;
        group.push({
          row: {
            value: 'v:' + field + ':' + option.value,
            label: option.label,
            kind: 'value',
            field,
            v: option.value,
            count,
          },
          score: hit.score,
        });
      }
      group.sort((a, b) => b.row.count - a.row.count || b.score - a.score);
      values.push(...group.slice(0, GROUP_CAP));
    }
  values.sort((a, b) => b.row.count - a.row.count || b.score - a.score);
  return [...matched, ...values].slice(0, 8).map((r) => r.row);
};

/**
 * + Filter: a popover (createPopup) with a listbox (createListbox) that
 * matches fields and values at once; typed letters are marked with
 * matchSegments. A field opens its value picker on a pending chip; a value
 * adds the chip and keeps focus on it.
 */
const AddFilter = ({
  open,
  onOpenChange,
  anchor,
  onPick,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: HTMLElement | null;
  onPick: (row: MenuRow) => void;
  onClosed: () => void;
}) => {
  const { state, facts } = useFilterState();
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (open && !facts.stories) void loadStories();
  }, [open, facts.stories]);
  const rows = useMemo(
    () => (open ? menuRows(facts, state, query) : []),
    [open, facts, state, query, facts.stories],
  );
  const byValue = useMemo(() => new Map(rows.map((r) => [r.value, r])), [rows]);
  return (
    <Combobox<string>
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery('');
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed();
      }}
      value={null}
      onValueChange={(value) => {
        const row = value ? byValue.get(value) : undefined;
        if (row) onPick(row);
      }}
      query={query}
      onQueryChange={setQuery}
      items={rows as unknown as ListData<string>}
      filter={false}
      autoHighlight={query.trim() ? true : false}
      presentation="auto"
      modal="pointer"
    >
      <ComboboxContent
        anchor={anchor}
        side="bottom"
        align="start"
        sideOffset={8}
        className="bi-c-panel bi-c-fields"
      >
        <div className="bi-c-panel-head">
          <ComboboxInput
            autoFocus
            className="ds-body bi-c-input"
            placeholder="Filter by…"
            aria-label="Filter by"
          />
        </div>
        <div className="bi-c-scroller">
          <ComboboxList className="bi-c-list">
            {(list) =>
              (list.items as unknown as MenuRow[]).map((row, i) => (
                <ComboboxItem
                  key={row.value}
                  value={row.value}
                  label={row.label}
                  index={i}
                  className="bi-c-row"
                >
                  <FieldIcon field={row.field} />
                  {row.kind === 'field' ? (
                    <span
                      className="ds-label bi-c-row-label bi-c-typeahead"
                      title={row.label}
                    >
                      <Marked text={row.label} query={query} />
                    </span>
                  ) : (
                    <span
                      className="bi-c-row-label bi-c-pair"
                      title={row.label}
                    >
                      <span className="ds-label bi-c-muted">
                        {FIELD_META[row.field].label}
                      </span>
                      <span className="ds-body bi-c-typeahead">
                        <Marked text={row.label} query={query} />
                      </span>
                    </span>
                  )}
                  {row.kind === 'field' ? (
                    <kbd className="ds-num bi-c-kbd">
                      {FIELD_META[row.field].key.toUpperCase()}
                    </kbd>
                  ) : (
                    <span className="ds-body bi-c-muted bi-c-count">
                      {row.count.toLocaleString('en-US')}
                    </span>
                  )}
                </ComboboxItem>
              ))
            }
          </ComboboxList>
          <ComboboxEmpty className="bi-c-empty ds-body">
            No field matches “{query.trim()}”.
          </ComboboxEmpty>
        </div>
      </ComboboxContent>
    </Combobox>
  );
};

/** The live URL under the bar: the state, readable, as a shareable link. */
export const UrlLine = () => {
  const { state, count } = useFilterState();
  const here = useSyncExternalStore(
    subscribeNothing,
    () => window.location.host + window.location.pathname,
    () => '',
  );
  const href = here ? here + serialize(state) : '';
  return (
    <div className="bi-c-url">
      <Link className="bi-c-url-icon" />
      <span className="ds-body bi-c-muted bi-c-url-text">{href}</span>
      <span className="ds-num bi-c-url-count" aria-live="polite">
        {count.toLocaleString('en-US')}
      </span>
    </div>
  );
};

/**
 * Linear-style chips (direction A): one Tab stop for the row, ←/→ between
 * chips, ⌫ removes the focused chip and focus moves to the next, O cycles
 * the operator, Enter edits, Esc goes back to the shelf, F opens + Filter.
 */
export const FilterBar = ({
  url = true,
  className,
}: {
  url?: boolean;
  className?: string;
}) => {
  const { state, set, facts, count } = useFilterState();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<PickerField | null>(null);
  const chips = useRef(new Map<Field, HTMLElement>());
  const add = useRef<HTMLButtonElement>(null);
  const [addEl, setAddEl] = useState<HTMLButtonElement | null>(null);
  const focusAfter = useRef<Field | 'add' | null>(null);

  const register = (field: Field, el: HTMLElement | null) => {
    if (el) chips.current.set(field, el);
    else chips.current.delete(field);
  };
  const focusChip = (target: Field | 'add' | null) => {
    requestAnimationFrame(() => {
      const el =
        target && target !== 'add'
          ? chips.current
              .get(target)
              ?.querySelector<HTMLElement>('.bi-chip-main')
          : add.current;
      (el ?? add.current)?.focus();
    });
  };

  useShortcut('f', () => setAdding(true), { description: 'Add a filter' });

  const onRemove = (field: Field) => {
    set(removeFilter(state, field));
  };
  const onOperator = (filter: Filter, choice: OpChoice | 'cycle') => {
    if (!isList(filter)) return;
    if (choice === 'cycle') {
      set(
        setFilter(state, { ...filter, op: filter.op === 'is' ? 'not' : 'is' }),
      );
      return;
    }
    if (choice === 'not') set(setFilter(state, { ...filter, op: 'not' }));
    else if (choice === 'is')
      set(
        setFilter(state, {
          ...filter,
          op: 'is',
          values: filter.values.slice(0, 1),
        }),
      );
    else {
      set(setFilter(state, { ...filter, op: 'is' }));
      if (filter.values.length < 2)
        setTimeout(() => setEditing(filter.field), 0);
    }
  };
  const onPick = (row: MenuRow) => {
    if (row.kind === 'value') {
      const prev = getFilter(state, row.field);
      const values =
        prev && !prev.values.includes(row.v)
          ? [...prev.values, row.v]
          : prev
            ? prev.values
            : [row.v];
      set(setFilter(state, { field: row.field, op: prev?.op ?? 'is', values }));
      focusAfter.current = row.field;
      setAdding(false);
      return;
    }
    if (row.field === 'read' || row.field === 'first') {
      if (!getFilter(state, row.field))
        set(setFilter(state, { field: row.field }));
      focusAfter.current = row.field;
      setAdding(false);
      return;
    }
    focusAfter.current = null;
    setAdding(false);
    setEditing(row.field as PickerField);
  };

  const filters: { filter: Filter; pending?: boolean }[] = state.filters.map(
    (filter) => ({ filter }),
  );
  if (editing && !getFilter(state, editing))
    filters.push({
      pending: true,
      filter:
        editing === 'month'
          ? { field: 'month', value: 0 }
          : { field: editing, op: 'is', values: [] },
    });

  const editAnchor: Anchor | null = editing
    ? {
        getBoundingClientRect: () =>
          (
            chips.current.get(editing) ??
            add.current ??
            document.body
          ).getBoundingClientRect(),
      }
    : null;

  return (
    <div className={'bi-filterbar' + (className ? ' ' + className : '')}>
      <ChipRow
        className="bi-chips"
        aria-label={'Filters, ' + countLabel(count)}
      >
        {filters.map(({ filter, pending }, i) => (
          <Chip
            key={filter.field}
            filter={filter}
            index={i}
            facts={facts}
            pending={pending}
            register={register}
            onEdit={(field) => setEditing(field as PickerField)}
            onRemove={onRemove}
            onOperator={onOperator}
          />
        ))}
        <ChipItem
          ref={(el: HTMLButtonElement | null) => {
            add.current = el;
            setAddEl(el);
          }}
          value="+filter"
          index={filters.length}
          className="bi-chip bi-chip-add"
          aria-haspopup="listbox"
          aria-expanded={adding}
          aria-keyshortcuts="F"
          onClick={() => setAdding(true)}
          onKeyDown={(event: React.KeyboardEvent) => {
            if (event.key === 'Escape') backToShelf();
          }}
        >
          <Plus />
          <span className="ds-body">Filter</span>
          <kbd className="ds-num bi-c-kbd" aria-hidden="true">
            F
          </kbd>
        </ChipItem>
        {state.filters.length ? null : (
          <>
            <span
              className="ds-label bi-c-muted bi-filter-hint"
              aria-hidden="true"
            >
              F to filter · / to search
            </span>
            <span className="ds-body bi-c-tabular bi-filter-count">
              {countLabel(count)}
            </span>
          </>
        )}
      </ChipRow>
      {url ? <UrlLine /> : null}
      <AddFilter
        open={adding}
        onOpenChange={setAdding}
        anchor={addEl}
        onPick={onPick}
        onClosed={() => {
          if (editing) return;
          focusChip(focusAfter.current ?? 'add');
          focusAfter.current = null;
        }}
      />
      {editing ? (
        <ValuePicker
          key={editing}
          field={editing}
          open
          anchor={editAnchor}
          onOpenChange={(open) => {
            if (!open) {
              const field = editing;
              setEditing(null);
              focusChip(field);
            }
          }}
        />
      ) : null}
    </div>
  );
};

'use client';

import type { FilterState, Layout, Sort } from '../../lib/filters';

const Toggle = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) => (
  <fieldset className="flex items-baseline gap-4">
    <legend className="sr-only">{label}</legend>
    <span className="ds-label text-(--ds-muted)">{label}</span>
    {options.map(([key, text]) => (
      <button
        key={key}
        type="button"
        aria-pressed={value === key}
        onClick={() => onChange(key)}
        className={
          'ds-label ds-link bi-hit pointer-coarse:min-w-11 ' +
          (value === key ? 'text-(--ds-ink) underline' : 'text-(--ds-muted)')
        }
      >
        {text}
      </button>
    ))}
  </fieldset>
);

/** The results sentence as the heading, with sort and view beside it. */
export const ResultsHeader = ({
  sentence,
  detail,
  state,
  onChange,
}: {
  sentence: string;
  detail?: string;
  state: FilterState;
  onChange: (state: FilterState) => void;
}) => (
  <header className="flex flex-col gap-3 border-t border-(--ds-rule) pt-4 md:flex-row md:items-baseline md:gap-6">
    <div className="flex min-w-0 flex-1 items-baseline gap-3">
      <h2
        title={sentence}
        className="ds-title min-w-0 max-md:line-clamp-2 md:truncate md:text-nowrap!"
      >
        {sentence}
      </h2>
      {detail && (
        <p className="ds-num shrink-0 text-(--ds-muted) max-md:hidden">
          {detail}
        </p>
      )}
    </div>
    <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 pointer-coarse:gap-y-8">
      <Toggle<Sort>
        label="Sort"
        value={state.sort}
        options={[
          ['oldest', 'Oldest'],
          ['newest', 'Newest'],
        ]}
        onChange={(sort) => onChange({ ...state, sort, shuffle: undefined })}
      />
      <Toggle<Layout>
        label="View"
        value={state.layout}
        options={[
          ['calendar', 'Calendar'],
          ['wall', 'Wall'],
        ]}
        onChange={(layout) => onChange({ ...state, layout })}
      />
    </div>
  </header>
);

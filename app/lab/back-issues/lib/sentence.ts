import {
  type FilterState,
  isList,
  type ListField,
  type ListFilter,
} from './filters';

const getFilter = (state: FilterState, field: ListField) =>
  state.filters.find((f): f is ListFilter => isList(f) && f.field === field);
import { runs } from './data';

/** Placeholder until the controls branch lands. */
export const resultsSentence = (state: FilterState, count: number) => {
  const run = getFilter(state, 'run');
  const decade = getFilter(state, 'decade');
  const colour = getFilter(state, 'colour');
  const names = run
    ? run.values
        .map((v) => runs.find((r) => r.slug === v)?.name ?? v)
        .join(' or ')
    : 'every run';
  return (
    count.toLocaleString('en-US') +
    (count === 1 ? ' issue of ' : ' issues of ') +
    names +
    (decade ? ' from the ' + decade.values.join(' or ') : '') +
    (colour ? ' in ' + colour.values.join(' or ') : '')
  );
};

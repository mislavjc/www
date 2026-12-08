import { people, runs } from '../../lib/data';
import {
  type Field,
  type FilterState,
  isList,
  type ListField,
  type ListFilter,
} from '../../lib/filters';

const names = new Map(people.map((p) => [p.slug, p.name]));

const titled = (slug: string) =>
  slug
    .split('-')
    .map((w) =>
      w.length === 1 ? w.toUpperCase() + '.' : w[0].toUpperCase() + w.slice(1),
    )
    .join(' ');

/** How a filter value reads in a sentence: the run's name, a person's name. */
export const valueName = (field: Field, value: string) => {
  if (field === 'run') return runs.find((r) => r.slug === value)?.name ?? value;
  if (field === 'artist' || field === 'writer')
    return names.get(value) ?? titled(value);
  if (field === 'colour') return value;
  return value;
};

/** The list filter on a field. (getFilter's Extract collapses to never for list fields.) */
export const listFilter = (state: FilterState, field: ListField) =>
  state.filters.find((f): f is ListFilter => isList(f) && f.field === field);

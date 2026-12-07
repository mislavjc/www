'use client';

import { useFilterState } from '../../lib/use-filters';

import { Browse } from './browse';
import { Landing } from './landing';

/** No filters: the landing. Any filter: the shelf with its results. */
export const Home = () => {
  const { state } = useFilterState();
  return state.filters.length || state.shuffle || state.layout === 'wall' ? (
    <Browse />
  ) : (
    <Landing />
  );
};

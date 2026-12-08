'use client';

import { useEffect } from 'react';

import { useFilterState } from '../../lib/use-filters';

import { Browse } from './browse';
import { Landing } from './landing';

/** No filters: the landing. Any filter: the shelf with its results. */
export const Home = () => {
  const { state } = useFilterState();
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      document.getElementById('bi-pending')?.remove(),
    );
    return () => cancelAnimationFrame(id);
  }, []);
  return state.filters.length || state.shuffle || state.layout === 'wall' ? (
    <Browse />
  ) : (
    <Landing />
  );
};

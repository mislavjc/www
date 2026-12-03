'use client';

import {
  startTransition,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';

import { useVariant } from '../../lib/variants';

import type { OpenRequest } from './context';
import { createFlight, FlightCard, setDone } from './fly';
import { findSource } from './source';
import { flies, readers } from './variants';

const useMedia = (query: string) =>
  useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

/** Phones and reduced motion always get the quiet 2D reader. */
export const use3D = (choice: string) => {
  const narrow = useMedia('(max-width: 767px)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  return choice === '3d' && !narrow && !reduced;
};

/**
 * Picks the reader: the switcher's choice, unless use3D rules it out. With
 * fly d the DOM card takes off in the click's own commit, and the 3D scene
 * mounts two frames later, in a transition, so its first render and draw
 * never hold the flight's first moved frames back.
 */
export const ReaderHost = ({
  request,
  onClose,
  onSwitch,
}: {
  request: OpenRequest;
  onClose: () => void;
  onSwitch: (request: OpenRequest) => void;
}) => {
  const choice = useVariant('reader', readers);
  const three = use3D(choice);
  const fly = useVariant('fly', flies) === 'd';
  const dom = three && fly;
  const source = useMemo(() => findSource(request), [request]);
  const [flight] = useState(createFlight);
  const [mounted, setMounted] = useState(!dom);
  const { Component } = readers[three || choice !== '3d' ? choice : '2d'];

  useLayoutEffect(() => {
    setDone(flight, () => {
      source.hide(false);
      onClose();
    });
  });

  useLayoutEffect(() => {
    if (mounted) return;
    const ids = [0, 0];
    ids[0] = requestAnimationFrame(() => {
      ids[1] = requestAnimationFrame(() =>
        startTransition(() => setMounted(true)),
      );
    });
    return () => ids.forEach(cancelAnimationFrame);
  }, [mounted]);

  return (
    <>
      {dom ? (
        <FlightCard request={request} source={source} flight={flight} />
      ) : null}
      {mounted ? (
        <Component
          request={request}
          source={source}
          onClose={onClose}
          onSwitch={onSwitch}
          flight={dom ? flight : undefined}
        />
      ) : null}
    </>
  );
};

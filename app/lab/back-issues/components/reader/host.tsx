'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import type { Issue } from '../../lib/data';
import { MORPH } from '../../lib/morph';
import { morphHooks } from '../issue/morph';

import { loadReader3d, reader3d } from './chunks';
import { readerStore, useReaderRequest, type ReaderRequest } from './context';

const hosts = { owner: 0, next: 0 };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const loadNow = (issue?: Issue) =>
  loadReader3d().then(() => {
    if (issue) reader3d.preload?.(issue);
    notify();
  });

/**
 * Ahead of any "Read the issue": load the reader's code, mount its canvas,
 * and fetch the issue's cover and first spread as textures, so the hand-off
 * waits on nothing.
 */
export const warmReader = (issue?: Issue) => {
  void loadNow(issue);
};

/** warmReader once the Morph has landed and the main thread is idle, so nothing competes with the open. */
export const warmReaderLater = (issue: Issue) => {
  const state = { timer: 0, idle: 0 };
  state.timer = window.setTimeout(() => {
    if (typeof window.requestIdleCallback === 'function')
      state.idle = window.requestIdleCallback(() => warmReader(issue), {
        timeout: 1000,
      });
    else warmReader(issue);
  }, MORPH.open);
  return () => {
    window.clearTimeout(state.timer);
    if (state.idle) window.cancelIdleCallback(state.idle);
  };
};

/** A Read for this issue is waiting on the reader's code. */
export const useReaderPending = (issue: Issue) => {
  const request = useReaderRequest();
  const loaded = useSyncExternalStore(
    subscribe,
    () => Boolean(reader3d.gl && reader3d.scene),
    () => false,
  );
  return request?.issue.id === issue.id && !loaded;
};

/**
 * Mounts the paper reader. The WebGL canvas mounts as soon as the reader's
 * code is in (warmReader, on a readable issue) and stays, so "Read the issue"
 * skips context creation and shader compiles. Render it anywhere an issue can
 * be read from; if several are mounted, the first one owns the reader. It
 * portals into .bi-root, outside the issue overlay, so the overlay can go
 * inert underneath it.
 */
export const ReaderHost = () => {
  const [id] = useState(() => ++hosts.next);
  const owner = useSyncExternalStore(
    subscribe,
    () => hosts.owner,
    () => 0,
  );
  const loaded = useSyncExternalStore(
    subscribe,
    () => Boolean(reader3d.gl && reader3d.scene),
    () => false,
  );
  const request = useReaderRequest();
  useEffect(() => {
    if (!hosts.owner) {
      hosts.owner = id;
      notify();
    }
    return () => {
      if (hosts.owner !== id) return;
      hosts.owner = 0;
      notify();
    };
  }, [id]);
  useEffect(() => {
    if (request) warmReader(request.issue);
  }, [request]);

  const root =
    owner === id && loaded ? document.querySelector('.bi-root') : null;
  const GL = reader3d.gl;
  const Scene = reader3d.scene;
  if (!root || !GL || !Scene) return null;
  return createPortal(
    <div data-bi-layer>
      <GL />
      {request ? (
        <Reading key={request.issue.id} request={request} Scene={Scene} />
      ) : null}
    </div>,
    root,
  );
};

const Reading = ({
  request,
  Scene,
}: {
  request: ReaderRequest;
  Scene: NonNullable<(typeof reader3d)['scene']>;
}) => {
  useEffect(() => {
    const layer = document.querySelector('[data-bi-layer]');
    const under = [
      ...document.querySelectorAll<HTMLElement>('.bi-root > *'),
    ].filter((el) => el !== layer && !el.inert);
    for (const el of under) el.inert = true;
    morphHooks.beforeClose = () => readerStore.close();
    return () => {
      for (const el of under) el.inert = false;
      morphHooks.beforeClose = null;
      const trigger = request.trigger;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [request]);
  return <Scene request={request} onClose={readerStore.close} />;
};

'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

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

/** Load the reader's code and mount its canvas, ahead of any "Read the issue". */
export const warmReader = () => {
  if (reader3d.gl && reader3d.scene) return;
  void loadReader3d().then(notify);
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
    if (request) warmReader();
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
    const under =
      document.querySelector<HTMLElement>('[data-bi-overlay]') ??
      document.querySelector<HTMLElement>('[data-bi-issue-page]');
    if (under) under.inert = true;
    morphHooks.beforeClose = () => readerStore.close();
    return () => {
      if (under) under.inert = false;
      morphHooks.beforeClose = null;
      const trigger = request.trigger;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [request]);
  return <Scene request={request} onClose={readerStore.close} />;
};

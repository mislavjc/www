'use client';

import { useEffect, useState, type ComponentType } from 'react';

type Hosts = { Morph: ComponentType; Reader: ComponentType };

/**
 * Mounts the Morph's listeners and the paper reader once the page is idle,
 * so their code and the run index they read stay out of the first load.
 * Before then a cover still opens its issue, just without the Morph.
 */
export const IdleHosts = () => {
  const [hosts, setHosts] = useState<Hosts | null>(null);

  useEffect(() => {
    const state = { live: true, idle: 0, timer: 0 };
    const load = () =>
      void Promise.all([
        import('./issue/morph-root'),
        import('./reader/host'),
        import('./issue/modal'),
      ]).then(([morph, reader]) => {
        if (state.live)
          setHosts({ Morph: morph.MorphRoot, Reader: reader.ReaderHost });
      });
    if (typeof window.requestIdleCallback === 'function')
      state.idle = window.requestIdleCallback(load, { timeout: 1000 });
    else state.timer = window.setTimeout(load, 200);
    return () => {
      state.live = false;
      if (state.idle) window.cancelIdleCallback(state.idle);
      window.clearTimeout(state.timer);
    };
  }, []);

  if (!hosts) return null;
  return (
    <>
      <hosts.Morph />
      <hosts.Reader />
    </>
  );
};

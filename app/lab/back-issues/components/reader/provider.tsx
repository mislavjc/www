'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';

import { useVariant } from '../../lib/variants';

import { ReaderContext, type OpenRequest } from './context';
import { glStore } from './gl-store';
import { ReaderHost, use3D } from './host';
import { warmSound } from './sound';
import { preloadScene, readers } from './variants';

const ReaderGL = dynamic(() => import('./gl'), { ssr: false });

/**
 * Mounts the 3D reader's canvas once the page is idle, so three.js, the
 * WebGL context and the shaders are ready before anyone opens an issue.
 */
const useWarmGL = () => {
  const on = use3D(useVariant('reader', readers));
  const warm = useSyncExternalStore(
    glStore.subscribe,
    glStore.warm,
    () => false,
  );
  useEffect(() => {
    glStore.enable(on);
    if (!on) return;
    const idle =
      window.requestIdleCallback ?? ((fn) => window.setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(
      () => {
        glStore.warmUp();
        void preloadScene();
      },
      { timeout: 3000 },
    );
    return () => cancel(id);
  }, [on]);
  return warm;
};

export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const [request, setRequest] = useState<OpenRequest | null>(null);
  const warm = useWarmGL();
  useEffect(warmSound, []);
  const open = useCallback(
    (next: OpenRequest) => setRequest((current) => current ?? next),
    [],
  );
  const close = useCallback(() => setRequest(null), []);
  return (
    <ReaderContext value={open}>
      {children}
      {warm ? <ReaderGL /> : null}
      {request ? (
        <ReaderHost
          key={request.issue.id}
          request={request}
          onClose={close}
          onSwitch={setRequest}
        />
      ) : null}
    </ReaderContext>
  );
};

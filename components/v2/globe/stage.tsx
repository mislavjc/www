'use client';

import { useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';

import { LazyMount } from 'components/v2/lazy-mount';

import styles from './globe.module.css';

const GlobeScene = dynamic(() => import('./scene'), { ssr: false });

const REDUCED = '(prefers-reduced-motion: reduce)';
const subscribeReduced = (onChange: () => void) => {
  const mq = matchMedia(REDUCED);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};

export const GlobeStage = ({ alt }: { alt: string }) => {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => matchMedia(REDUCED).matches,
    () => false,
  );
  const [optedIn, setOptedIn] = useState(false);
  const [ready, setReady] = useState(false);
  const interactive = !reduced || optedIn;

  return (
    <div className={styles.stage} data-ready={ready ? '' : undefined}>
      <picture>
        <source
          media="(max-width: 759px)"
          srcSet="/v2/globe/still-mobile.webp"
          width={700}
          height={936}
        />
        <img
          className={styles.still}
          src="/v2/globe/still.webp"
          alt={alt}
          width={1200}
          height={1000}
          decoding="async"
        />
      </picture>
      {interactive ? (
        <div className={styles.layer}>
          <LazyMount minHeight="100%">
            <GlobeScene intro={!reduced} onReady={() => setReady(true)} />
          </LazyMount>
        </div>
      ) : (
        <button
          type="button"
          className={styles.load}
          onClick={() => setOptedIn(true)}
        >
          Show the interactive globe
        </button>
      )}
    </div>
  );
};

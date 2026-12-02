'use client';

import { useState } from 'react';

import styles from './projects.module.css';

const tabs = [
  { id: 'stamped', name: 'stamped.today', url: 'https://stamped.today' },
  { id: 'doseg', name: 'Doseg', url: 'https://doseg.hr' },
  {
    id: 'const',
    name: 'Constellator',
    url: 'https://github.com/mislavjc/constellator',
  },
  { id: 'cadro', name: 'Cadro', url: 'https://cadro.us' },
] as const;

export const Projects = () => {
  const [active, setActive] = useState<(typeof tabs)[number]['id']>('doseg');

  return (
    <div className={styles.wrap}>
      <div className={styles.frame}>
        {tabs.map((tab) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tab.id}
            src={`/v2/projects/${tab.id}.webp`}
            srcSet={`/v2/projects/${tab.id}-800.webp 800w, /v2/projects/${tab.id}.webp 1600w`}
            sizes="(max-width: 760px) 100vw, 1360px"
            alt={`${tab.name} open in Safari on the Studio Display`}
            loading={tab.id === active ? 'eager' : 'lazy'}
            decoding="async"
            className={styles.shot}
            data-active={tab.id === active}
          />
        ))}
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Projects">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={tab.id === active}
            onClick={() => setActive(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </div>
      <p className="v2-label">
        Interim stills from round 5 · the live tabbed Safari scene mounts here
        when its handoff lands
      </p>
    </div>
  );
};

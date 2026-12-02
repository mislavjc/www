'use client';

import { type KeyboardEvent, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

import styles from './rolodex.module.css';

export type RolodexCard = {
  key: string;
  company: string;
  role: string;
  dates: string;
  description: string;
};

const angleFor = (offset: number) => {
  if (offset === 0) return -26;
  if (offset < 0) return -122 + offset * 3;
  return -14 + offset * 7;
};

export const Rolodex = ({ cards }: { cards: RolodexCard[] }) => {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();

  const go = (delta: number) =>
    setActive((index) =>
      Math.min(cards.length - 1, Math.max(0, index + delta)),
    );

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    }
  };

  const current = cards[active];

  return (
    <div className={styles.wrap}>
      <div className={styles.stage} aria-hidden>
        <div className={styles.knob} data-side="left" />
        <div className={styles.knob} data-side="right" />
        <div className={styles.rod} />
        <div className={styles.axle}>
          {cards.map((card, index) => {
            const offset = index - active;
            return (
              <m.div
                key={card.key}
                className={styles.card}
                initial={false}
                animate={{ rotateX: angleFor(offset) }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : {
                        type: 'spring',
                        stiffness: 160,
                        damping: 20,
                        delay: Math.abs(offset) * 0.015,
                      }
                }
                style={{ zIndex: cards.length - Math.abs(offset) }}
                onClick={() => go(offset >= 0 ? 1 : -1)}
                data-flipped={offset < 0}
              >
                <span className={styles.top}>
                  <span className="v2-strong">{card.company}</span>
                  <span className="v2-label">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </span>
                <span>{card.role}</span>
                <span className="v2-mute">{card.dates}</span>
                <span className={styles.desc}>{card.description}</span>
              </m.div>
            );
          })}
        </div>
        <div className={styles.base} />
      </div>
      <div
        className={styles.controls}
        onKeyDown={onKeyDown}
        role="toolbar"
        aria-label="Experience"
        tabIndex={-1}
      >
        <button type="button" onClick={() => go(-1)} disabled={active === 0}>
          ↑ Newer
        </button>
        <span aria-live="polite">
          <span className="v2-mute">
            {active + 1} / {cards.length} ·{' '}
          </span>
          {current?.role}, {current?.company}, {current?.dates}.{' '}
          {current?.description}
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={active === cards.length - 1}
        >
          Older ↓
        </button>
      </div>
      <p className="v2-label">Experience · first draft, placeholder</p>
    </div>
  );
};

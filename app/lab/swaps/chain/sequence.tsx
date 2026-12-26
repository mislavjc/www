'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { m, useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { chain } from '../data';
import { Photo } from '../photo';

const SEEN_KEY = 'sw-chain-seen';
const noop = () => () => {};
const EASE = [0.23, 1, 0.32, 1] as const;

/**
 * The chain builds one swap at a time: each "Make the swap" draws the line
 * down, then the next ad rises in. The headline's second half lands with the
 * house. Keyboard steps are instant; a repeat visit starts complete.
 */
export function Sequence() {
  const repeat = useSyncExternalStore(
    noop,
    () => sessionStorage.getItem(SEEN_KEY) !== null,
    () => false,
  );
  const [stepped, setCount] = useState(1);
  const [chosenInstant, setInstant] = useState(false);
  const reduce = useReducedMotion();
  const count = repeat ? chain.length : stepped;
  const instant = repeat || chosenInstant;
  const done = count === chain.length;

  useEffect(() => {
    if (done) sessionStorage.setItem(SEEN_KEY, '1');
  }, [done]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowDown') return;
      setInstant(true);
      setCount((c) => Math.min(chain.length, c + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const step = (all: boolean) => {
    setInstant(all);
    setCount((c) => (all ? chain.length : Math.min(chain.length, c + 1)));
  };

  const timing = (delay: number) =>
    instant ? { duration: 0 } : { duration: 0.32, ease: EASE, delay };

  return (
    <section className="sw-chain">
      <h1 className="sw-t3">
        <span className="sw-faint">28 metres of firewood,</span>{' '}
        <m.span
          initial={false}
          animate={{ opacity: done ? 1 : 0 }}
          transition={timing(0.5)}
        >
          then a house in Sarajevo’s old town.
        </m.span>
      </h1>
      <p className="sw-label" style={{ marginTop: 'var(--sp-4)' }}>
        Three swaps. Four real ads on OLX.ba. Each one takes what the one before
        it offers.
      </p>
      <ol className="sw-chain-steps">
        {chain.slice(0, count).map((item, i) => (
          <li key={item.slug}>
            {i > 0 ? (
              <div className="sw-chain-link" aria-hidden>
                <m.span
                  initial={{ scaleY: instant ? 1 : 0 }}
                  animate={{ scaleY: 1 }}
                  transition={timing(0)}
                />
              </div>
            ) : null}
            <m.div
              className="sw-chain-step"
              initial={
                i === 0 || instant ? false : { opacity: 0, y: reduce ? 0 : 12 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={timing(0.24)}
            >
              <a href={item.url} target="_blank" rel="noreferrer noopener">
                <Photo
                  slug={item.slug}
                  alt={item.item}
                  width={480}
                  radius="var(--r-1)"
                />
              </a>
              <div className="sw-chain-body">
                <p className="sw-label">
                  {String(i + 1).padStart(2, '0')} · {item.town} ·{' '}
                  <span className="sw-num">{item.price}</span>
                </p>
                <p className="sw-t2 sw-medium">{item.item}</p>
                <p className="sw-t2 sw-faint" lang="bs">
                  {item.itemOrig}
                </p>
                <p className="sw-t2">
                  <span className="sw-label">
                    {i === 0 ? 'Wants ' : 'Takes '}
                  </span>
                  {item.ask}{' '}
                  <span className="sw-faint" lang="bs">
                    {item.askOrig}
                  </span>
                </p>
              </div>
            </m.div>
          </li>
        ))}
      </ol>
      <div className="sw-chain-actions sw-nav sw-t1">
        {done ? (
          <m.p
            className="sw-label sw-ink"
            initial={instant ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={timing(0.7)}
          >
            The house is 11.000 KM cheaper than the flat.
          </m.p>
        ) : (
          <>
            <button
              type="button"
              className="sw-press sw-ink"
              onClick={() => step(false)}
            >
              Make the swap →
            </button>
            <button type="button" onClick={() => step(true)}>
              Show all
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export function ChainHeader() {
  return (
    <header className="sw-head">
      <Link href="/lab/swaps/wall" className="sw-wordmark">
        Will Swap For
      </Link>
      <nav className="sw-nav sw-t1">
        <Link href="/lab/swaps">Cards</Link>
        <Link href="/lab/swaps/wall">Wall</Link>
      </nav>
    </header>
  );
}

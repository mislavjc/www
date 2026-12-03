'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, domMax, LazyMotion, m } from 'motion/react';
import Link from 'next/link';

import { photoSrc, type Swap, swaps } from './data';
import { Photo } from './photo';

type Variant = 'fields' | 'line';
type Move = { dir: 1 | -1; how: 'gesture' | 'click' | 'key' };

const EASE = [0.32, 0.72, 0, 1] as const;
const TRAVEL = 56;

const sizeFor = (...texts: string[]) => {
  const longest = Math.max(...texts.map((text) => text.length));
  if (longest <= 16) return 'xl';
  if (longest <= 28) return 'lg';
  if (longest <= 44) return 'md';
  return 'sm';
};

const lowerFirst = (text: string) =>
  /^[A-Z](?:[a-z]|\s)/.test(text) && !text.startsWith('Lotto')
    ? text[0].toLowerCase() + text.slice(1)
    : text;

const placeOf = (swap: Swap) =>
  [swap.platform, swap.town].filter(Boolean).join(' · ');

function Fields({ swap }: { swap: Swap }) {
  return (
    <div className="sw-fields" data-size={sizeFor(swap.item, swap.ask)}>
      <div className="sw-field">
        <p className="sw-label">Offered</p>
        <p className="sw-big sw-grey">{swap.item}</p>
        {swap.itemOrig ? (
          <p className="sw-orig" lang={swap.lang}>
            {swap.itemOrig}
          </p>
        ) : null}
        <p className="sw-price">{swap.price ?? 'No price given'}</p>
      </div>
      <div className="sw-field sw-field-ask">
        <p className="sw-label sw-ink">Will swap for</p>
        <p className="sw-big">{swap.ask}</p>
        <p className="sw-orig" lang={swap.lang}>
          {swap.askOrig}
        </p>
      </div>
    </div>
  );
}

function Line({ swap }: { swap: Swap }) {
  return (
    <div className="sw-line-wrap">
      <p className="sw-line" data-size={sizeFor(swap.item + swap.ask)}>
        <span className="sw-grey">{swap.item}.</span> Will swap for{' '}
        {lowerFirst(swap.ask)}.
      </p>
      <p className="sw-orig sw-orig-line" lang={swap.lang}>
        {swap.askOrig}
      </p>
      <p className="sw-price">{swap.price ?? 'No price given'}</p>
    </div>
  );
}

export function Gallery({
  start,
  variant: initialVariant,
}: {
  start: number;
  variant: Variant;
}) {
  const [index, setIndex] = useState(start);
  const [move, setMove] = useState<Move>({ dir: 1, how: 'key' });
  const [variant, setVariant] = useState<Variant>(initialVariant);
  const mounted = useRef(false);
  const swap = swaps[index];

  const go = useCallback((dir: 1 | -1, how: Move['how']) => {
    setMove({ dir, how });
    setIndex((i) => (i + dir + swaps.length) % swaps.length);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') go(1, 'key');
      if (event.key === 'ArrowLeft') go(-1, 'key');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  useEffect(() => {
    for (const dir of [1, -1]) {
      const next = swaps[(index + dir + swaps.length) % swaps.length];
      new Image().src = photoSrc(next.slug);
    }
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const query = variant === 'line' ? '?v=line' : '';
    window.history.replaceState(null, '', `/lab/swaps/${swap.slug}${query}`);
    document.title = `${swap.item}, for ${swap.ask.toLowerCase()} · Will Swap For`;
  }, [index, variant, swap]);

  const enter =
    move.how === 'gesture'
      ? { type: 'spring' as const, visualDuration: 0.4, bounce: 0 }
      : { duration: move.how === 'click' ? 0.24 : 0, ease: EASE };
  const exit = { duration: move.how === 'key' ? 0 : 0.16, ease: EASE };

  return (
    <LazyMotion features={domMax}>
      <div className="sw-gallery">
        <header className="sw-head">
          <Link href="/lab/swaps/wall" className="sw-title">
            Will Swap For
          </Link>
          <div className="sw-head-right sw-mono">
            <span className="sw-switch">
              {(['fields', 'line'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={variant === name}
                  onClick={() => setVariant(name)}
                >
                  {name}
                </button>
              ))}
            </span>
            <span aria-live="polite">
              {String(index + 1).padStart(2, '0')} / {swaps.length}
            </span>
          </div>
        </header>

        <div className="sw-stage">
          <AnimatePresence mode="popLayout" initial={false} custom={move}>
            <m.article
              key={swap.slug}
              className="sw-card"
              custom={move}
              variants={{
                enter: (mv: Move) =>
                  mv.how === 'key'
                    ? { x: 0, opacity: 1 }
                    : { x: mv.dir * TRAVEL, opacity: 0 },
                center: { x: 0, opacity: 1, transition: enter },
                exit: (mv: Move) =>
                  mv.how === 'key'
                    ? { opacity: 0, transition: exit }
                    : { x: mv.dir * -TRAVEL, opacity: 0, transition: exit },
              }}
              initial="enter"
              animate="center"
              exit="exit"
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.5}
              dragDirectionLock
              onDragEnd={(_, info) => {
                const swipe = info.offset.x + info.velocity.x * 0.2;
                if (swipe < -72) go(1, 'gesture');
                else if (swipe > 72) go(-1, 'gesture');
              }}
            >
              <div className="sw-photo-card">
                <Photo
                  slug={swap.slug}
                  alt={`${swap.item}, as photographed by the seller`}
                  eager
                />
              </div>
              <div className="sw-text">
                <div className="sw-meta sw-mono">
                  <span>
                    {placeOf(swap)} · {swap.countryName}
                  </span>
                  <a
                    href={swap.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="sw-ink sw-link"
                  >
                    See the ad ↗
                  </a>
                </div>
                {variant === 'fields' ? (
                  <Fields swap={swap} />
                ) : (
                  <Line swap={swap} />
                )}
              </div>
            </m.article>
          </AnimatePresence>
        </div>

        <footer className="sw-foot sw-mono">
          <nav className="sw-foot-links">
            <Link href="/lab/swaps/wall" className="sw-link">
              Wall
            </Link>
            <Link href="/lab/swaps/chain" className="sw-link">
              Chain
            </Link>
          </nav>
          <div className="sw-foot-nav">
            <button
              type="button"
              className="sw-ink sw-press"
              onClick={() => go(-1, 'click')}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="sw-ink sw-press"
              onClick={() => go(1, 'click')}
            >
              Next →
            </button>
          </div>
        </footer>
      </div>
    </LazyMotion>
  );
}

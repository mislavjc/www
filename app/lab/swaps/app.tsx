'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { domMax, LazyMotion, m } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { DIRECTIONS, type Direction } from './cards';
import { swaps } from './data';
import { Deck, type DeckHandle } from './deck';
import type { Shown } from './reveal';
import { Specimen } from './specimen';
import { Wall } from './wall';

const BASE = '/lab/swaps';
const BEAT_MS = 650;
const SEEN_KEY = 'sw-seen';

type View = 'card' | 'wall';
type Arrival = 'gesture' | 'click' | 'key' | 'wall' | 'load';

const indexFromPath = (pathname: string) => {
  const slug = pathname.slice(BASE.length + 1);
  return Math.max(
    0,
    swaps.findIndex((swap) => swap.slug === slug),
  );
};

const viewFromPath = (pathname: string): View =>
  pathname === `${BASE}/wall` ? 'wall' : 'card';

const root = () => document.getElementById('sw-root');

export function SwapsShell({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isChain = pathname.startsWith(`${BASE}/chain`);

  return (
    <LazyMotion features={domMax}>
      <m.div id="sw-root" className={`sw-root ${className}`} layoutScroll>
        {isChain ? children : <SwapsApp pathname={pathname} />}
      </m.div>
    </LazyMotion>
  );
}

function SwapsApp({ pathname }: { pathname: string }) {
  const [view, setView] = useState<View>(() => viewFromPath(pathname));
  const [index, setIndex] = useState(() => indexFromPath(pathname));
  const [direction, setDirection] = useState<Direction>('punch');
  const [specimen, setSpecimen] = useState(false);
  const [shown, setShown] = useState<Record<string, Shown>>({});
  const [entering, setEntering] = useState(false);
  const deck = useRef<DeckHandle>(null);
  const seen = useRef(new Set<string>());
  const beat = useRef<{ slug: string; timer: number } | null>(null);
  const wallScroll = useRef(0);
  const swap = swaps[index];

  const query = (dir: Direction) => (dir === 'punch' ? '' : `?v=${dir}`);

  const reveal = useCallback((slug: string, how: Shown) => {
    seen.current.add(slug);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen.current]));
    setShown((all) => ({ ...all, [slug]: how }));
  }, []);

  const arrive = useCallback(
    (i: number, how: Arrival) => {
      if (beat.current) window.clearTimeout(beat.current.timer);
      beat.current = null;
      const slug = swaps[i].slug;
      if (how === 'key' || seen.current.has(slug)) {
        reveal(slug, 'instant');
        return;
      }
      setShown((all) => ({ ...all, [slug]: 'hidden' }));
      beat.current = {
        slug,
        timer: window.setTimeout(
          () => {
            beat.current = null;
            reveal(slug, 'animate');
          },
          how === 'wall' ? BEAT_MS + 250 : BEAT_MS,
        ),
      };
    },
    [reveal],
  );

  const skipBeat = useCallback(() => {
    if (!beat.current) return;
    window.clearTimeout(beat.current.timer);
    const { slug } = beat.current;
    beat.current = null;
    reveal(slug, 'animate');
  }, [reveal]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('v');
    if (v === 'paper' || v === 'photo') setDirection(v);
    setSpecimen(params.has('specimen'));
    try {
      const stored = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]');
      for (const slug of stored) seen.current.add(slug);
    } catch {}
    if (viewFromPath(window.location.pathname) === 'card') {
      arrive(indexFromPath(window.location.pathname), 'load');
    }
    // Mount only: later arrivals come from the handlers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const nextView = viewFromPath(pathname);
    const nextIndex = indexFromPath(pathname);
    if (nextView !== view) setView(nextView);
    if (nextView === 'card' && nextIndex !== index) {
      deck.current?.stop();
      setIndex(nextIndex);
      arrive(nextIndex, 'key');
    }
    // Only react to the URL; state changes write the URL themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const indexRef = useRef(index);
  indexRef.current = index;

  const commit = useCallback(
    (step: 1 | -1, how: Arrival) => {
      const next = (indexRef.current + step + swaps.length) % swaps.length;
      indexRef.current = next;
      setIndex(next);
      window.history.replaceState(
        null,
        '',
        `${BASE}/${swaps[next].slug}${query(direction)}`,
      );
      arrive(next, how);
    },
    [arrive, direction],
  );

  useEffect(() => {
    if (view !== 'card') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        deck.current?.stop();
        commit(event.key === 'ArrowRight' ? 1 : -1, 'key');
        return;
      }
      if (event.key === ' ' || event.key === 'Enter') skipBeat();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, commit, skipBeat]);

  useEffect(() => {
    document.title =
      view === 'wall'
        ? 'Wall · Will Swap For'
        : `${swap.item}, for ${swap.ask.toLowerCase()} · Will Swap For`;
  }, [view, swap]);

  useLayoutEffect(() => {
    const scroller = root();
    if (!scroller) return;
    if (view === 'card') {
      scroller.scrollTop = 0;
      return;
    }
    scroller.scrollTop = wallScroll.current;
    const tile = document.querySelector(`[data-tile="${swap.slug}"]`);
    const rect = tile?.getBoundingClientRect();
    if (tile && rect && (rect.top < 0 || rect.bottom > window.innerHeight)) {
      tile.scrollIntoView({ block: 'center' });
    }
    // Scroll before Motion measures the shared photo, on view switches only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    const scroller = root();
    if (view !== 'wall' || !scroller) return;
    const save = () => {
      wallScroll.current = scroller.scrollTop;
    };
    scroller.addEventListener('scroll', save, { passive: true });
    return () => scroller.removeEventListener('scroll', save);
  }, [view]);

  const openCard = (i: number) => {
    setIndex(i);
    setEntering(true);
    window.setTimeout(() => setEntering(false), 700);
    setView('card');
    arrive(i, 'wall');
    window.history.pushState(
      null,
      '',
      `${BASE}/${swaps[i].slug}${query(direction)}`,
    );
  };

  const openWall = () => {
    deck.current?.stop();
    setView('wall');
    window.history.pushState(null, '', `${BASE}/wall${query(direction)}`);
  };

  const pickDirection = (next: Direction) => {
    setDirection(next);
    const path = view === 'wall' ? `${BASE}/wall` : `${BASE}/${swap.slug}`;
    window.history.replaceState(null, '', `${path}${query(next)}`);
  };

  if (specimen) {
    return (
      <div className="sw-app">
        <header className="sw-head">
          <span className="sw-wordmark">Will Swap For</span>
          <span className="sw-label">Specimen</span>
        </header>
        <Specimen />
      </div>
    );
  }

  if (view === 'wall') {
    return (
      <div className="sw-app">
        <header className="sw-head">
          <span className="sw-wordmark">Will Swap For</span>
          <nav className="sw-nav sw-t1">
            <button type="button" onClick={() => openCard(index)}>
              Cards
            </button>
            <Link href={`${BASE}/chain`}>Chain</Link>
          </nav>
        </header>
        <Wall onOpen={openCard} />
      </div>
    );
  }

  return (
    <div className="sw-app">
      <header className={`sw-head${entering ? ' sw-enter' : ''}`}>
        <button type="button" className="sw-wordmark" onClick={openWall}>
          Will Swap For
        </button>
        <nav className="sw-nav sw-t1" aria-label="Direction">
          {DIRECTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={direction === id}
              onClick={() => pickDirection(id)}
            >
              {label}
            </button>
          ))}
          <span className="sw-num sw-mid" aria-live="polite">
            {String(index + 1).padStart(2, '0')}/{swaps.length}
          </span>
        </nav>
      </header>

      <div className="sw-stage" data-entering={entering || undefined}>
        <Deck
          ref={deck}
          index={index}
          direction={direction}
          shownFor={(slug) => shown[slug] ?? 'hidden'}
          onCommit={(step) => commit(step, 'gesture')}
          onTouch={skipBeat}
        />
      </div>

      <footer className={`sw-foot${entering ? ' sw-enter' : ''}`}>
        <nav className="sw-nav sw-t1">
          <button type="button" onClick={openWall}>
            Wall
          </button>
          <Link href={`${BASE}/chain`}>Chain</Link>
        </nav>
        <nav className="sw-nav sw-t1">
          <button
            type="button"
            className="sw-press sw-ink"
            onClick={() => deck.current?.go(-1)}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="sw-press sw-ink"
            onClick={() => deck.current?.go(1)}
          >
            Next →
          </button>
        </nav>
      </footer>
    </div>
  );
}

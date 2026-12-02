'use client';

import { useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { Book, LEAVES } from './book';
import { Cover } from './cover';
import { issue, mobileFaces, PAGE_COUNT } from './data';
import { FaceView } from './faces';
import { pageWidth, ZineFooter } from './layout';

const subscribeResize = (onChange: () => void) => {
  addEventListener('resize', onChange);
  return () => removeEventListener('resize', onChange);
};

const REDUCED = '(prefers-reduced-motion: reduce)';
const subscribeReduced = (onChange: () => void) => {
  const mq = matchMedia(REDUCED);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};

const MobileList = ({ pw }: { pw: number }) => (
  <div className="mlist">
    {mobileFaces.map((f, i) => (
      <section
        key={i}
        className="mpage face"
        style={{ width: pw, height: pw * 1.414 }}
        aria-label={`Page ${i + 1} of ${mobileFaces.length}`}
      >
        <FaceView f={f} side={i % 2 ? 'r' : 'l'} pw={pw} n={i + 1} live />
      </section>
    ))}
  </div>
);

const Zine = () => {
  const w = useSyncExternalStore(
    subscribeResize,
    () => innerWidth,
    () => 1440,
  );
  const h = useSyncExternalStore(
    subscribeResize,
    () => innerHeight,
    () => 900,
  );
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => matchMedia(REDUCED).matches,
    () => false,
  );
  const mobile = w < 720;
  const pw = pageWidth(w, h);
  const ph = Math.round(pw * 1.414);
  const [t, setT] = useState(0);
  const [mOpen, setMOpen] = useState(false);
  const isOpen = mobile ? mOpen : t > 0;

  const open = () => (mobile ? setMOpen(true) : setT(1));
  const close = () => (mobile ? setMOpen(false) : setT(0));
  const step = (d: number) =>
    setT((x) => Math.max(0, Math.min(LEAVES - 1, x + d)));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (!isOpen) return;
      close();
      e.preventDefault();
      return;
    }
    if (mobile) return;
    if (
      !isOpen &&
      (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')
    ) {
      if ((e.target as HTMLElement).closest('button') && e.key !== 'ArrowRight')
        return;
      open();
      e.preventDefault();
      return;
    }
    if (!isOpen) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') step(-1);
    else if (e.key === 'Home') setT(1);
    else if (e.key === 'End') setT(LEAVES - 1);
    else return;
    e.preventDefault();
  };

  const status = !isOpen
    ? `${issue.title}, closed. Press Enter to open.`
    : mobile
      ? 'Open, scroll to read'
      : `Pages ${2 * t - 1}–${2 * t} of ${PAGE_COUNT}`;
  const spring = reduced
    ? { duration: 0.18 }
    : { type: 'spring' as const, stiffness: 140, damping: 22 };

  return (
    <div
      role="group"
      aria-label="Photography zine"
      className="zine-live"
      style={{ ['--pw' as string]: `${pw}px` }}
      onKeyDown={onKeyDown}
    >
      <section
        className={
          'zine-stage' + (mobile ? ' m' : '') + (isOpen ? ' open' : '')
        }
        aria-roledescription="zine"
        aria-label={issue.title}
        tabIndex={-1}
      >
        {mobile ? (
          <AnimatePresence mode="wait" initial={false}>
            {!mOpen ? (
              <motion.button
                key="cover"
                type="button"
                className="mcover face"
                style={{ width: pw, height: ph }}
                onClick={open}
                aria-label="Open the zine"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0, rotateY: 0 }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { rotateY: -75, x: -pw * 0.25, opacity: 0 }
                }
                transition={spring}
              >
                <Cover />
              </motion.button>
            ) : (
              <motion.div
                key="list"
                className="mwrap"
                initial={{ opacity: 0, y: reduced ? 0 : 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={spring}
              >
                <MobileList pw={pw} />
              </motion.div>
            )}
          </AnimatePresence>
        ) : (
          <div className="desk" style={{ perspective: pw * 4 }}>
            <button
              type="button"
              className="hit"
              aria-label="Open the zine"
              onClick={open}
              tabIndex={isOpen ? -1 : 0}
            />
            <Book pw={pw} ph={ph} reduced={reduced} t={t} setT={setT} />
          </div>
        )}
      </section>
      <ZineFooter
        status={status}
        hint={mobile ? 'Tap the cover to open' : undefined}
      >
        {isOpen && !mobile ? (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous spread"
              disabled={t <= 1}
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next spread"
              disabled={t >= LEAVES - 1}
            >
              →
            </button>
          </>
        ) : null}
        <button type="button" onClick={isOpen ? close : open}>
          {isOpen ? 'Close' : 'Open'}
        </button>
      </ZineFooter>
    </div>
  );
};

export default Zine;

// The prompt bar: where you are, then what you can do from here, each with the key that does it. Holding a thing
// (a record, the open passport, seated at a site), it steps back to the one way out. Keys live in ./keys.ts.
// In between places it is one travel pill, "→ Records": it starts where the pressed prompt was and slides in. Every
// change runs in one order: the leaving items go, then the shell resizes, then the new items fade in, so nothing
// visible ever sits outside the shell's edge. The next place's prompts start LEAD ms before the camera lands so they
// settle with it. A move retargeted mid-way only swaps the pill's label; nothing remounts.
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, MotionConfig, useReducedMotion, type Variants } from 'motion/react';
import { usePlace, useHere, same, type Place } from '../nav';
import { room, useRoom } from '../store';
import { ui2d, engine } from '../world/client';
import { clock } from '../engine/clock';
import { usePhoneScreen } from '../screen/Screen';
import { firstPaint } from '../screen/live';
import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { ariaKeyshortcuts } from '@ui-sdk/react/shortcuts';
import { prompts, holding, keyHint, onPressed, runPrompt, sdkKey, AT, type Prompt } from './keys';
import { PHOTO } from '../binder3d/photos';
import { PhoneBar } from './PhoneBar';
import { RoomSounds } from './RoomSounds';
import { shows } from '../tickets/shows';
// oxlint-disable-next-line import/no-unassigned-import -- the stylesheet is a side-effect import
import './hud.css';
const printLabel = (n: number) => PHOTO(n)?.place?.split(',')[0] || 'Print ' + n;

// one order, every change: the leaving items go (EXIT), then the shell resizes (SHELL), then the new items fade in
// (ENTER), so nothing visible is ever outside the shell's current edge
const SHELL = 0.2,
  EXIT = 0.12,
  ENTER = EXIT + SHELL + 0.02;
const LEAD = Math.round((ENTER + 3 * 0.025 + 0.2) * 1000);
const EASE_OUT = [0.23, 1, 0.32, 1] as const,
  EASE_IN = [0.4, 0, 1, 1] as const;
const MORPH = { type: 'tween', duration: 0.2, ease: EASE_OUT } as const;
const IN_OUT = [0.65, 0, 0.35, 1] as const;
// a fixed-clock recorder steps frames itself: an onUpdate keeps Motion on its JS driver (rAF, which the recorder's fake
// clock advances) instead of WAAPI, whose timeline runs on wall time
const JS = clock.fixed ? () => {} : undefined;
const DEST: Record<Place['at'], string> = {
  desk: 'Desk',
  shelf: 'Records',
  record: 'Record',
  table: 'Table',
  shows: 'Shows',
  passport: 'Passport',
  screen: 'Projects',
  photos: 'Photographs',
  print: 'Print',
};

// moving: the camera is still more than LEAD ms from where the visitor asked to be (or hasn't set off yet)
function travelling(place: Place, here: Place) {
  if (place.at === 'shows' && here.at === 'shows') return false;
  const rig = engine?.rig,
    rem = rig?.moving ? rig.t0 + rig.dur - clock.now() : 0;
  // before the room is up (a header link pressed on a cold load) the pill already says where it's going
  if (!same(place, here)) return !(rig?.moving && rem <= LEAD);
  return !!rig?.moving && rem > LEAD;
}
function useTravel(place: Place, here: Place) {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const v = travelling(place, here),
    last = useRef(v);
  last.current = v;
  useEffect(() => {
    let raf = 0,
      n = 0;
    const tick = () => {
      if (travelling(place, here) !== last.current) bump();
      if (engine?.rig.moving || !same(place, here) || n++ < 4) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [place, here]);
  return v;
}

const light = (id: string | null) => {
  room.set({ hover: id });
  (window as unknown as { __invalidate?: () => void }).__invalidate?.();
};
function Bar({ fallback }: { fallback: boolean }) {
  const place = usePlace(),
    here = useHere();
  useRoom((s) => s.hover);
  const targets = useRoom((s) => s.targets);
  const reduce = useReducedMotion() ?? false;
  const travel = useTravel(place, here);
  const list: Prompt[] = prompts(place);
  const held = holding(place);
  const shown = held ? list.filter((p) => p.kind === 'up') : list;
  const listRef = useRef(list);
  listRef.current = list;
  // flash: the press state (a key or a click); from: the prompt that started this move, until the move ends
  const [flash, setFlash] = useState<string | null>(null);
  const [from, setFrom] = useState<{ id: string; key: string; label: string; dx: number | null } | null>(null);
  const atRef = useRef(place.at);
  atRef.current = place.at;
  const [handed, setHanded] = useState(true);
  useEffect(() => {
    let t = 0,
      h = 0;
    const off = onPressed((id) => {
      const p = listRef.current.find((x) => x.id === id);
      setFlash(id);
      clearTimeout(t);
      t = window.setTimeout(() => setFlash(null), 160);
      if (p && p.kind !== 'pick' && p.kind !== 'side') {
        const b = el.current?.querySelector(`[data-pid="${id}"]`)?.getBoundingClientRect(),
          sh = el.current?.querySelector('.hb')?.getBoundingClientRect();
        setFrom({
          id: atRef.current + ':' + id,
          key: p.key,
          label: p.label,
          dx: b && sh ? b.left + b.width / 2 - (sh.left + sh.width / 2) : null,
        });
        setHanded(false);
        clearTimeout(h);
        h = window.setTimeout(() => setHanded(true), 150);
      }
    });
    return () => {
      off();
      clearTimeout(t);
      clearTimeout(h);
    };
  }, []); // eslint-disable-line react/exhaustive-effect-dependencies -- subscribes once; it reads the latest prompts through refs
  useEffect(() => {
    if (!travel) setFrom(null);
  }, [travel]);
  // the room's own controls (record pill, passport) keep clear of the bar
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      ui2d.bottom = (el.current?.offsetHeight ?? 0) + 64;
    });
    if (el.current) ro.observe(el.current, { box: 'border-box' });
    return () => {
      ro.disconnect();
      ui2d.bottom = 64;
    };
  }, []);
  // the bar's width follows its content, measured, so the shell morphs while items cross-fade inside it (a scale-based
  // layout morph squeezes the items it reveals)
  const inner = useRef<HTMLDivElement>(null);
  const [w, setW] = useState<number | 'auto'>('auto');
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      if (inner.current) setW(inner.current.offsetWidth);
    });
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  // reduced: the same order, as fades (leave 120 ms, resize 150 ms, then the new items fade in)
  const shellT = reduce
    ? { duration: 0.15, ease: 'linear' as const, delay: 0.12 }
    : { duration: SHELL, ease: IN_OUT, delay: EXIT };
  const dest =
    place.at === 'record'
      ? (targets.find((t) => t.id === 'rec' + place.n)?.label ?? DEST.record)
      : place.at === 'print'
        ? printLabel(place.n)
        : DEST[place.at];
  const item: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 4, filter: reduce ? 'blur(0px)' : 'blur(3px)' },
    shown: (i = 0) => ({
      opacity: 1,
      x: 0,
      y: 0,
      filter: 'blur(0px)',
      transition: {
        duration: reduce ? 0.15 : 0.2,
        ease: EASE_OUT,
        delay: reduce ? 0.27 : ENTER + i * 0.025,
        x: { duration: 0.24, ease: EASE_OUT },
      },
    }),
    // exits leave together (AnimatePresence hands exiting children its own custom, so no per-item delay there)
    gone: {
      opacity: 0,
      y: reduce ? 0 : -3,
      filter: reduce ? 'blur(0px)' : 'blur(3px)',
      transition: { duration: reduce ? 0.12 : EXIT, ease: EASE_IN },
    },
  };
  const glyphSwap: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 5 },
    shown: { opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE_OUT } },
    gone: { opacity: 0, y: reduce ? 0 : -5, transition: { duration: 0.12, ease: EASE_IN } },
  };
  const swap: Variants = {
    ...glyphSwap,
    shown: { opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE_OUT, delay: reduce ? 0.27 : ENTER } },
  };
  const glyph = from && !handed ? from.key : '→';
  // the hand-off is read once, when the move starts: the pill begins at the pressed prompt's place (dx from the shell's
  // centre) at full opacity and slides to the middle; a retarget keeps the pill where it is. Its label shows from the
  // first frame only when it's the pressed prompt's own label, in the pressed prompt's own box
  const hand = useRef<number | null>(null),
    started = useRef(false);
  if (!travel) {
    started.current = false;
    hand.current = null;
  } else if (!started.current) {
    started.current = true;
    hand.current = from && !reduce ? from.dx : null;
  }
  const sameLabel = hand.current != null && from?.label === dest;
  return (
    <MotionConfig transition={MORPH} reducedMotion="never">
      <nav className="hb-wrap" aria-label="Room" ref={el} data-at={place.at} data-travel={travel || undefined}>
        <Toolbar
          aria-label="What you can do here"
          loop={false}
          render={
            <motion.div
              onUpdate={JS}
              className={'hb' + (held && !travel ? ' held' : '') + (travel ? ' go' : '')}
              initial={false}
              animate={{ width: w }}
              transition={shellT}
            />
          }
        >
          <div className="hb-in" ref={inner}>
            <AnimatePresence initial={false} mode="popLayout">
              {travel ? (
                <motion.output
                  onUpdate={JS}
                  key="travel"
                  className="hb-go"
                  aria-live="polite"
                  variants={item}
                  custom={0}
                  initial={hand.current != null ? { opacity: 1, x: hand.current, y: 0, filter: 'blur(0px)' } : 'hidden'}
                  animate="shown"
                  exit="gone"
                >
                  <span className="hb-glyph" aria-hidden="true">
                    <AnimatePresence initial={false} mode="sync">
                      <motion.kbd
                        onUpdate={JS}
                        key={glyph}
                        data-pressed={glyph !== '→' || undefined}
                        variants={glyphSwap}
                        initial="hidden"
                        animate="shown"
                        exit="gone"
                      >
                        {glyph}
                      </motion.kbd>
                    </AnimatePresence>
                  </span>
                  <span className="hb-dest">
                    <AnimatePresence initial={!sameLabel} mode="sync">
                      <motion.span
                        onUpdate={JS}
                        key={dest}
                        variants={swap}
                        initial="hidden"
                        animate="shown"
                        exit="gone"
                      >
                        <span className="sr-only">Going to </span>
                        {dest}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </motion.output>
              ) : (
                [
                  !held && (
                    <motion.span
                      onUpdate={JS}
                      key={'at-' + place.at}
                      className="hb-at"
                      aria-live="polite"
                      variants={item}
                      custom={0}
                      initial="hidden"
                      animate="shown"
                      exit="gone"
                    >
                      {place.at === 'shows' ? `Ticket ${place.n} of ${shows.length}` : AT[place.at]}
                    </motion.span>
                  ),
                  ...shown.map((p, i) => (
                    <ToolbarButton
                      key={place.at + ':' + p.id}
                      {...keyHint(p.key)}
                      data-pid={p.id}
                      render={
                        <motion.button
                          onUpdate={JS}
                          variants={item}
                          custom={i + 1}
                          initial="hidden"
                          animate="shown"
                          exit="gone"
                        />
                      }
                      className={'hb-p k-' + p.kind}
                      data-pressed={flash === p.id || undefined}
                      onClick={() => runPrompt(p)}
                      aria-keyshortcuts={ariaKeyshortcuts(p.keys.map(sdkKey).join(' '))}
                      onPointerEnter={(e: React.PointerEvent) => {
                        if (e.pointerType === 'mouse' && p.kind === 'in') light(p.id);
                      }}
                      onPointerLeave={(e: React.PointerEvent) => {
                        if (e.pointerType === 'mouse' && p.kind === 'in') light(null);
                      }}
                    >
                      <kbd aria-hidden="true">{p.key}</kbd>
                      <span>{p.label}</span>
                    </ToolbarButton>
                  )),
                ]
              )}
            </AnimatePresence>
            {!fallback && place.at !== 'screen' && <RoomSounds />}
          </div>
        </Toolbar>
      </nav>
    </MotionConfig>
  );
}

export default function Hud() {
  const place = usePlace();
  const phone = usePhoneScreen();
  const fallback = useRoom((s) => s.fallback);
  const [live, setLive] = useState(false);
  useEffect(() => {
    void firstPaint.then(() => setLive(true));
  }, []);
  const host = document.getElementById('stage-body');
  if (host && phone) {
    if (place.at === 'screen' || (fallback && place.at !== 'desk')) return null;
    return createPortal(<PhoneBar live={live && !fallback} />, host);
  }
  return host && ((live && !fallback) || place.at === 'desk') ? createPortal(<Bar fallback={fallback} />, host) : null;
}

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Button } from '@ui-sdk/react/button';
import { roomSound } from '../roomSound';
import { createPortal } from 'react-dom';
import { nav, phoneQuery, usePlace, useHere, parse, same, type Place } from '../nav';
import { room, useRoom, domRefs, type Target } from '../store';
import { flip, cycleRecord, turnBinder, cyclePrint, cycleTicket } from '../actions';
import { showLabel } from '../tickets/shows';
import type { PageSource } from '../engine/pages';
import { PHOTO, caption as printCaption } from '../binder3d/photos';
import { SPREAD_COUNT } from '../passport40/spreads';
import { byId } from '../content';
import { perf } from '../perf';
import { engine, pickDesk } from '../world/client';
import { Icon } from './Icon';
import { AnimatePresence } from 'motion/react';
import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { Tooltip, TooltipContent, createTooltipController } from '@ui-sdk/react/tooltip';
import { PhoneSafari } from '../screen/PhoneSafari';
import { usePhoneScreen, useTab } from '../screen/Screen';
import { pressKey } from '../hud/keys';

// the scene's hover label: one shared tooltip, anchored to the point over the hovered object the frame loop projects
const tagTip = createTooltipController<string>();
const tagAnchor = {
  getBoundingClientRect() {
    const c = document.querySelector('#root canvas')?.getBoundingClientRect(),
      p = domRefs.tagAt;
    return new DOMRect((c?.left ?? 0) + (p?.x ?? 0), (c?.top ?? 0) + (p?.y ?? 0), 0, 0);
  },
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function placeTitle(p: Place, targets: Target[]) {
  switch (p.at) {
    case 'desk':
      return 'At the desk';
    case 'shows':
      return showLabel(p.n);
    case 'screen':
      return 'At the screen: ' + byId[p.tab].word;
    case 'table':
      return 'On the table';
    case 'passport':
      return 'The passport, 54 countries';
    case 'photos':
      return 'Photographs, 12 prints';
    case 'print': {
      const ph = PHOTO(p.n);
      return ph ? printCaption(ph) : 'Photographs';
    }
    case 'shelf':
      return 'Top artists, on the shelf';
    case 'record': {
      const t = targets.find((x) => x.id === 'rec' + p.n);
      return t ? `${t.label}, ${t.sub}` : 'Top artists';
    }
  }
}

function Caption() {
  const place = usePlace(),
    here = useHere();
  const spread = useRoom((s) => s.spread);
  const targets = useRoom((s) => s.targets);
  const title = placeTitle(place, targets);
  const moving = !same(place, here) && !(place.at === 'shows' && here.at === 'shows');
  const recs = targets.filter((t) => t.in === 'shelf');
  const pn =
    place.at === 'record'
      ? `${recs.findIndex((t) => t.id === 'rec' + place.n) + 1} of ${recs.length}`
      : place.at === 'passport'
        ? spread > 0
          ? `page ${spread} of ${SPREAD_COUNT}`
          : 'closed'
        : place.at === 'print'
          ? `${place.n} of 12`
          : '';
  return (
    <>
      {/* no longer shown: the prompt bar says where you are and where you're going (its travel pill is the loading cue);
          this stays for screen readers only, announced politely */}
      <span className="here" aria-live="polite">
        {moving ? 'Going to ' : ''}
        {title}
      </span>
      <span className="pn" aria-live="polite">
        {pn}
      </span>
    </>
  );
}

function SceneTooltip({ targets, disabled }: { targets: Target[]; disabled: boolean }) {
  const hover = useRoom((s) => s.hover);
  const tagId = !disabled && targets.some((t) => t.id === hover) ? hover : null;
  useEffect(() => {
    if (!tagId) {
      domRefs.tagMoved = null;
      tagTip.close();
      return;
    }
    const show = () => {
      void tagTip.open({ payload: tagId, anchor: tagAnchor });
    };
    domRefs.tagMoved = show;
    show();
    return () => {
      domRefs.tagMoved = null;
    };
  }, [tagId]);
  return (
    <Tooltip controller={tagTip} delay={0} closeDelay={0}>
      <TooltipContent<string> className="tag" side="top" sideOffset={10} anchor={tagAnchor}>
        {(st: { payload?: string }) => {
          const t = targets.find((x) => x.id === st.payload);
          return t ? (
            <>
              {t.label}
              {t.sub && <small>{t.sub}</small>}
            </>
          ) : null;
        }}
      </TooltipContent>
    </Tooltip>
  );
}

// the pill's buttons take focus when clicked, and a toolbar moves focus between its buttons on ←/→: in a book the
// arrows always turn the page, so the pill hands them to the same page model the room's keys use
const arrows = (turn: (d: number, src: PageSource) => void) => (e: React.KeyboardEvent) => {
  if (
    e.defaultPrevented ||
    e.nativeEvent.isComposing ||
    (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey
  )
    return;
  e.preventDefault();
  e.stopPropagation();
  pressKey(e.nativeEvent);
  turn(e.key === 'ArrowRight' ? 1 : -1, e.repeat ? 'repeat' : 'key');
};
function RoomSounds() {
  const on = useSyncExternalStore(roomSound.subscribe, roomSound.enabled);
  useEffect(() => {
    if (!on) return;
    const off = nav.subscribe(roomSound.stopVinyl);
    const arrived = nav.subscribeHere(() => {
      if (nav.here().at === 'record') roomSound.play('vinyl');
    });
    return () => {
      off();
      arrived();
      roomSound.mute();
    };
  }, [on]);
  return (
    <Button
      className="room-sound"
      type="button"
      aria-label="Room sounds"
      title={on ? 'Mute room sounds' : 'Enable room sounds'}
      aria-pressed={on}
      onClick={(e) => roomSound.toggle(e.nativeEvent)}
    >
      <Icon name={on ? 'sound' : 'muted'} size={18} />
    </Button>
  );
}

export function Ui({ onProjectReady }: { onProjectReady: () => void }) {
  const place = usePlace();
  const here = useHere();
  const targets = useRoom((s) => s.targets);
  const spread = useRoom((s) => s.spread);
  const turning = useRoom((s) => s.turning);
  const pp = useRef<HTMLDivElement>(null),
    rc = useRef<HTMLDivElement>(null),
    bp = useRef<HTMLDivElement>(null);
  const cap = useRef(document.getElementById('caption'));
  useEffect(() => {
    domRefs.pp = pp.current;
    domRefs.rec = rc.current;
    domRefs.bp = bp.current;
  }, []);
  const rec = place.at === 'record' ? targets.find((t) => t.id === 'rec' + place.n) : null;
  const phone = usePhoneScreen();
  const atPassport = !phone && here.at === 'passport' && place.at === 'passport';
  const atRecord = !phone && here.at === 'record' && place.at === 'record';
  const tab = useTab();
  const fallback = useRoom((s) => s.fallback);
  const atScreen = (phone || fallback) && place.at === 'screen';
  const previous = useRef(atScreen);
  useLayoutEffect(() => {
    const entering = !previous.current;
    previous.current = atScreen;
    if (!atScreen) return;
    const stage = document.getElementById('stage')!;
    const r = stage.getBoundingClientRect();
    if (r.top >= -2 && r.bottom <= innerHeight + 2) return;
    const smooth = entering && !reduced();
    stage.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
  }, [atScreen]);
  const bspread = useRoom((s) => s.bspread);
  const atBinder =
    !phone && (here.at === 'photos' || here.at === 'print') && (place.at === 'photos' || place.at === 'print');
  const pr = place.at === 'print' ? PHOTO(place.n) : null;

  useEffect(() => {
    const stage = document.getElementById('stage')!;
    stage.tabIndex = -1;
    if (
      nav.get().at !== 'desk' &&
      !((phoneQuery.matches || room.get().fallback) && nav.get().at === 'screen') &&
      scrollY === 0 &&
      stage.getBoundingClientRect().bottom > innerHeight + 2
    )
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    const stageY = () => stage.getBoundingClientRect().top + scrollY;
    let previousY = stageY();
    let width = innerWidth;
    let pinned = Math.abs(previousY - scrollY) <= 2;
    const rememberScroll = () => {
      if (width === innerWidth) pinned = Math.abs(previousY - scrollY) <= 2;
    };
    const align = () => {
      const nextY = stageY();
      const rotated = width !== innerWidth && phoneQuery.matches && scrollY > 0;
      const projectInView = nav.get().at === 'screen' && Math.abs(nextY - scrollY) < innerHeight / 2;
      if (
        (Math.abs(previousY - scrollY) <= 2 || (rotated && (pinned || projectInView))) &&
        Math.abs(nextY - scrollY) > 2
      )
        scrollTo({ top: nextY, behavior: 'instant' });
      width = innerWidth;
      previousY = nextY;
      rememberScroll();
    };
    const resize = new ResizeObserver(align);
    resize.observe(document.getElementById('top')!);
    addEventListener('resize', align);
    addEventListener('scroll', rememberScroll, { passive: true });
    // the sentence names the places: its links move the camera instead of loading a page
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.<HTMLAnchorElement>('a[data-place]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      const next = parse(new URL(a.href));
      const opening = next.at === 'screen' && nav.get().at !== 'screen' && (phoneQuery.matches || room.get().fallback);
      nav.go(next);
      if (opening) return;
      const r = stage.getBoundingClientRect();
      if (r.top < -2 || r.bottom > innerHeight + 2)
        stage.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    };
    const mark = () =>
      document.querySelectorAll<HTMLAnchorElement>('a[data-place]').forEach((a) => {
        const p = parse(new URL(a.href)),
          cur = nav.get();
        const on =
          same(p, cur) || (p.at === 'shelf' && cur.at === 'record') || (p.at === 'passport' && cur.at === 'passport');
        if (on) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    mark();
    const off = nav.subscribe(mark);
    // in a book (passport, binder, a lifted print), a horizontal swipe across the stage turns a page (left: next, right: back); the click that
    // follows a swipe is ignored by the scene (it moved more than 6 px)
    let start: PointerEvent | null = null;
    let dragging = false;
    let ticketWidth = 1;
    const cv = () => document.querySelector('#root canvas');
    const inBook = () => {
      const a = nav.get().at;
      return a === 'passport' || a === 'photos' || a === 'print' || a === 'shows';
    };
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      start = e.button === 0 && inBook() && e.target === cv() ? e : null;
      if (start && nav.get().at === 'shows') {
        if (e.isTrusted) (e.target as Element).setPointerCapture(e.pointerId);
        const rect = stage.getBoundingClientRect();
        ticketWidth = Math.min(rect.width * 0.86, rect.height * 1.04);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (start?.pointerId !== e.pointerId || nav.get().at !== 'shows' || reduced()) return;
      const dx = start.clientX - e.clientX,
        dy = start.clientY - e.clientY;
      if (!dragging && (Math.abs(dx) <= (e.pointerType === 'touch' ? 10 : 6) || Math.abs(dx) < Math.abs(dy) * 1.2))
        return;
      dragging = true;
      engine?.ticketDrag(dx / ticketWidth);
    };
    const cancel = () => {
      if (dragging) engine?.ticketDrag(0);
      dragging = false;
      start = null;
    };
    const cancelOnTravel = nav.subscribe(cancel);
    const onUp = (e: PointerEvent) => {
      if (start?.pointerId !== e.pointerId) return;
      const dx = e.clientX - start.clientX,
        dy = e.clientY - start.clientY;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        const d = dx < 0 ? 1 : -1,
          a = nav.get().at;
        if (a === 'passport') flip(d, 'swipe');
        else if (a === 'photos') turnBinder(d, 'swipe');
        else if (a === 'print') cyclePrint(d, 'swipe');
        else if (a === 'shows') {
          dragging = false;
          cycleTicket(d, 'swipe');
        }
      }
      cancel();
    };
    addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('blur', cancel);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', cancel);
    document.addEventListener('click', onClick);
    const poster = document.getElementById('poster')!;
    poster.addEventListener('click', pickDesk);
    return () => {
      resize.disconnect();
      removeEventListener('scroll', rememberScroll);
      removeEventListener('resize', align);
      off();
      cancelOnTravel();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('blur', cancel);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', cancel);
      document.removeEventListener('click', onClick);
      poster.removeEventListener('click', pickDesk);
    };
  }, []);

  return (
    <div id="ui">
      {!fallback && place.at !== 'screen' && <RoomSounds />}
      {cap.current && createPortal(<Caption />, cap.current)}
      <SceneTooltip targets={targets} disabled={phone || !!rec} />
      <Toolbar
        ref={pp}
        aria-label="Passport pages"
        onKeyDownCapture={arrows(flip)}
        inert={!atPassport || undefined}
        className="ctl"
      >
        <ToolbarButton
          aria-label={spread <= 1 ? 'Close the passport' : 'Previous page'}
          disabled={spread <= 0}
          onClick={() => flip(-1)}
        >
          <Icon name="chevron-left" />
        </ToolbarButton>
        <span className="count" aria-live="polite" aria-busy={turning || undefined} data-turning={turning || undefined}>
          {spread > 0 ? `${spread} / ${SPREAD_COUNT}` : 'Closed'}
        </span>
        <ToolbarButton aria-label="Next page" disabled={spread >= SPREAD_COUNT} onClick={() => flip(1)}>
          <Icon name="chevron-right" />
        </ToolbarButton>
      </Toolbar>
      <Toolbar
        ref={rc}
        aria-label="Records"
        onKeyDownCapture={arrows(cycleRecord)}
        inert={!atRecord || undefined}
        className="ctl"
      >
        <ToolbarButton aria-label="Previous record" onClick={() => cycleRecord(-1)}>
          <Icon name="chevron-left" />
        </ToolbarButton>
        <span className="t" aria-live="polite">
          <b>{rec?.label ?? ''}</b>
          <small>{rec?.sub ?? ''}</small>
        </span>
        <ToolbarButton aria-label="Next record" onClick={() => cycleRecord(1)}>
          <Icon name="chevron-right" />
        </ToolbarButton>
      </Toolbar>
      <Toolbar
        ref={bp}
        aria-label={pr ? 'Prints' : 'Binder pages'}
        onKeyDownCapture={arrows(place.at === 'print' ? cyclePrint : turnBinder)}
        inert={!atBinder || undefined}
        className="ctl"
      >
        {pr && place.at === 'print' ? (
          <>
            <ToolbarButton aria-label="Previous print" onClick={() => cyclePrint(-1)}>
              <Icon name="chevron-left" />
            </ToolbarButton>
            <span className="t" aria-live="polite">
              <b>{pr.place?.split(',')[0] || pr.date}</b>
              <small>
                {place.n} / 12{pr.place ? ' · ' + pr.date : ''}
              </small>
            </span>
            <ToolbarButton aria-label="Next print" onClick={() => cyclePrint(1)}>
              <Icon name="chevron-right" />
            </ToolbarButton>
          </>
        ) : (
          <>
            <ToolbarButton
              aria-label={bspread <= 1 ? 'Close the binder' : 'Previous sleeve'}
              disabled={bspread <= 0}
              onClick={() => turnBinder(-1)}
            >
              <Icon name="chevron-left" />
            </ToolbarButton>
            <span className="count" aria-live="polite">
              {bspread > 0 ? `${bspread} / 8` : 'Closed'}
            </span>
            <ToolbarButton aria-label="Next sleeve" disabled={bspread >= 8} onClick={() => turnBinder(1)}>
              <Icon name="chevron-right" />
            </ToolbarButton>
          </>
        )}
      </Toolbar>
      {createPortal(
        <AnimatePresence>{atScreen && <PhoneSafari active={tab} onReady={onProjectReady} />}</AnimatePresence>,
        document.getElementById('stage-body')!,
      )}
      <Hud />
      {/* PROTOTYPE nav-hud (?nav=a|b|c|d): one mount block, delete with the decision */}
    </div>
  );
}
// PROTOTYPE nav-hud

function Hud() {
  const ref = useRef<HTMLDivElement>(null);
  const on = new URLSearchParams(location.search).has('hud');
  useEffect(() => {
    if (!on) return;
    let lastR = perf.renders;
    const id = setInterval(() => {
      const s = perf.stats(),
        m = engine?.monitor.mode;
      const r = perf.renders,
        rps = ((r - lastR) * 2).toFixed(0);
      lastR = r;
      if (ref.current)
        ref.current.textContent = `screen ${m} · ${rps} renders/s · at ${nav.get().at}\nframe p50 ${s.p50.toFixed(1)} p95 ${s.p95.toFixed(1)} ms · cpu p50 ${s.cpuP50.toFixed(1)} ms · gpu ${s.gpuMs < 0 ? 'n/a (no timer query)' : `last ${s.gpuMs.toFixed(2)} p50 ${s.gpuP50.toFixed(2)} p95 ${s.gpuP95.toFixed(2)} ms`}\nper frame: ${s.calls} calls · ${(s.tris / 1000).toFixed(0)}k tris · ${s.programs} programs · ${s.tex} textures · ${s.geo} geometries\ndpr ${s.dpr} · first frame ${perf.tti.toFixed(0)} ms`;
    }, 500);
    return () => clearInterval(id);
  }, [on]);
  if (!on) return null;
  return (
    <div className="hud">
      <div>
        {['hic', 'snap', 'css3d'].map((m) => (
          <a key={m} href={location.pathname + '?hud&screen=' + m}>
            {m}
          </a>
        ))}
      </div>
      <div ref={ref} />
    </div>
  );
}

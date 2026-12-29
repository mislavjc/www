import { useEffect, useSyncExternalStore, type RefObject } from 'react';
import { clock } from '../engine/clock';
import type { ProjectId } from './data';
import { nav, usePlace } from '../nav';

// The worker serves the project sites same-origin under /__site/<id>/ (worker/proxy.ts),
// with frame headers dropped, so the page can sit in an iframe inside the
// monitor's HTML-in-canvas element: Chrome paints same-origin frames into the canvas and forwards input to them.
// A service worker (public/__site-sw.js) keeps each site's requests on its proxy; it must be active before a frame loads.
export const LIVE: Partial<Record<ProjectId, string>> = {
  stoop: 'stoop.run',
  ferry: 'ferry.mislavjc.com',
  rack: 'rack.mislavjc.com',
  stamped: 'stamped.today',
  doseg: 'doseg.hr',
  photography: 'photos.mislavjc.com',
  acj: 'acj-aims.hr',
  logokod: import.meta.env.VITE_PR_PREVIEW === 'true' ? undefined : 'logokod.hr',
};
export const liveSrc = (id: ProjectId) => `/__site/${id}/`;
export function reloadSrc(id: ProjectId) {
  const host = LIVE[id];
  const addr = urls[id];
  if (!host || !addr) return liveSrc(id);
  const url = new URL(`https://${addr}`);
  return `/__site/${id}${url.pathname}${url.search}${url.hash}`;
}

// The desktop monitor waits for the room's first frame; an opened phone project can start sooner.
export const firstPaint = new Promise<void>((res) => {
  const ck = () => {
    if (document.documentElement.classList.contains('live')) {
      mo.disconnect();
      res();
    }
  };
  const mo = new MutationObserver(ck);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  ck();
});

async function registerSites() {
  if (!('serviceWorker' in navigator) || new URLSearchParams(location.search).has('nolive')) return;
  try {
    const r = await navigator.serviceWorker.register('/__site-sw.js', { scope: '/__site/' });
    const w = r.active ?? r.waiting ?? r.installing;
    if (w && w.state !== 'activated')
      await new Promise<void>((res) => {
        const f = () => {
          if (w.state === 'activated' || w.state === 'redundant') {
            w.removeEventListener('statechange', f);
            res();
          }
        };
        w.addEventListener('statechange', f);
        f();
      });
    return r.active?.state === 'activated';
  } catch (e) {
    console.warn('site worker', e);
  }
}
let registration: ReturnType<typeof registerSites> | undefined;
export const prepareSites = () => (registration ??= registerSites());
export const swReady = firstPaint.then(prepareSites);

// what each tab's address bar shows: the site's host and the path the visitor navigated to inside it
const urls: Partial<Record<ProjectId, string>> = {};
const subs = new Set<() => void>();
const set = (id: ProjectId, u: string) => {
  if (urls[id] !== u) {
    urls[id] = u;
    subs.forEach((f) => f());
  }
};
export const resetLiveUrl = (id: ProjectId) => set(id, LIVE[id]!);
export const useLiveUrl = (id: ProjectId, fallback: string) =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => urls[id] ?? fallback,
  );

export function safariShortcut(e: KeyboardEvent, monitor: Element | null) {
  if (!monitor || !e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || e.defaultPrevented || e.isComposing) return;
  const key = e.key.toLowerCase();
  if (key !== 'r' && key !== 'l') return;
  const control = monitor.querySelector<HTMLElement>(key === 'r' ? '.saf-tools button' : '.saf-tools input');
  if (!control) return;
  e.preventDefault();
  if (e.repeat) return;
  if (control instanceof HTMLInputElement) {
    control.focus({ preventScroll: true });
    control.select();
  } else control.click();
}

function watchFerryDemo(doc: Document, visit: (demo: Document) => void, signal?: AbortSignal) {
  const win = doc.defaultView;
  if (!win || !win.location.pathname.startsWith(liveSrc('ferry'))) return;
  const inspect = (frame: HTMLIFrameElement) => {
    if (frame.contentDocument) visit(frame.contentDocument);
  };
  doc.querySelectorAll('iframe').forEach(inspect);
  doc.addEventListener(
    'load',
    (event) => {
      if (event.target instanceof win.HTMLIFrameElement) inspect(event.target);
    },
    { capture: true, signal },
  );
}

// hook a loaded frame: keep the address bar in step with its navigation, give Escape back to the room, and keep its
// scrolling from chaining out into the page around the stage
export function attach(frame: HTMLIFrameElement, id: ProjectId, changed: () => void) {
  const w = frame.contentWindow as (Window & typeof globalThis) | null;
  if (!w) return false;
  let d: Document;
  try {
    d = w.document;
  } catch {
    return false;
  }
  const entry = w.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (
    d.contentType !== 'text/html' ||
    (id === 'ferry' ? !w.location.pathname.startsWith(liveSrc(id)) : w.location.pathname.startsWith('/__site/')) ||
    (entry && entry.responseStatus >= 400)
  )
    return false;
  const host = LIVE[id]!;
  const read = () => {
    const p = w.location.pathname.replace(/^\/__site\/[a-z]+/, '') || '/';
    set(id, host + (p === '/' ? '' : p) + w.location.search + w.location.hash);
    changed();
  };
  for (const k of ['pushState', 'replaceState'] as const) {
    const orig = w.history[k].bind(w.history);
    w.history[k] = (...a: Parameters<History['pushState']>) => {
      orig(...a);
      read();
    };
  }
  w.addEventListener('popstate', read);
  w.addEventListener('hashchange', read);
  const onKey = (e: KeyboardEvent) => {
    safariShortcut(e, frame.closest('.scr:not([inert])'));
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      nav.up();
      (frame.ownerDocument.activeElement as HTMLElement | null)?.blur();
    }
  };
  w.addEventListener('keydown', onKey);
  watchFerryDemo(d, (demo) => demo.defaultView?.addEventListener('keydown', onKey));
  d.documentElement.style.overscrollBehavior = 'contain';
  // full page loads: the site's own pages stay on the proxy; anything else (Spotify sign-in, GitHub, mail) opens in a real
  // tab, since a frame on another origin is never painted into the canvas (and most sign-in pages refuse frames)
  const navApi = (w as unknown as { navigation?: EventTarget }).navigation;
  navApi?.addEventListener('navigate', (ev) => {
    const e = ev as Event & {
      destination: { url: string; sameDocument: boolean };
      cancelable: boolean;
      downloadRequest: string | null;
    };
    if (e.destination.sameDocument || !e.cancelable || e.downloadRequest !== null) return;
    const u = new URL(e.destination.url),
      dom = host.replace(/^www\./, '');
    const own = u.origin === location.origin,
      site = u.host.replace(/^www\./, '') === dom || u.host.endsWith('.' + dom);
    if (own && u.pathname.startsWith('/__site/')) return;
    e.preventDefault();
    if (own || (site && u.host.replace(/^www\./, '') === dom))
      w.location.assign(`/__site/${id}${u.pathname}${u.search}${u.hash}`);
    else window.open(u.href, '_blank', 'noopener');
  });
  read();
  return true;
}

export function watchPhoneSite(frame: HTMLIFrameElement, id: ProjectId, ready: (live: boolean) => void) {
  let current: Document | undefined;
  let revealed = false;
  let raf = 0;
  const check = () => {
    raf = 0;
    const body = current?.body;
    if (current !== frame.contentDocument || !body?.getClientRects().length || !body.innerText.trim()) return;
    // Stoop renders a loading skeleton first; the still already shows what replaces it
    if (body.querySelector(':scope > .animate-pulse')) return;
    revealed = true;
    changes.disconnect();
    ready(true);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(check);
  };
  const changes = new MutationObserver(schedule);
  const inspect = (load?: Event) => {
    const doc = frame.contentDocument;
    if (doc?.URL === 'about:blank' || (!load && (!doc || doc.readyState === 'loading'))) return;
    clearInterval(probe);
    if (doc === current) {
      if (!revealed) schedule();
      return;
    }
    changes.disconnect();
    if (!doc || !attach(frame, id, () => {})) {
      ready(false);
      return;
    }
    current = doc;
    if (revealed) return;
    changes.observe(doc.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['hidden', 'class', 'style'],
    });
    schedule();
  };
  const probe = setInterval(inspect, 50);
  frame.addEventListener('load', inspect);
  return () => {
    clearInterval(probe);
    frame.removeEventListener('load', inspect);
    changes.disconnect();
    cancelAnimationFrame(raf);
  };
}

export function useMonitorPaint(ref: RefObject<HTMLIFrameElement | null>, doc: Document | null, onChange?: () => void) {
  const place = usePlace().at;
  useEffect(() => {
    const frame = ref.current;
    if (!onChange || !frame || !doc || (place !== 'desk' && place !== 'screen')) return;
    if (place === 'screen' && !document.activeElement?.closest('.saf-tab, .saf-tools'))
      frame.focus({ preventScroll: true });
    if (clock.fixed || !frame.closest('canvas')) return;
    let raf = 0,
      until = 0;
    const draw = () => {
      raf = 0;
      if (document.hidden) return;
      onChange();
      if (
        performance.now() < until ||
        Array.from(doc.querySelectorAll('video')).some((video) => !video.paused && !video.ended)
      )
        raf = requestAnimationFrame(draw);
    };
    const refresh = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const interact = () => {
      until = performance.now() + 320;
      refresh();
    };
    const changes = new MutationObserver(refresh);
    const abort = new AbortController();
    const watch = (target: Document) => {
      changes.observe(target, { subtree: true, childList: true, characterData: true, attributes: true });
      for (const type of [
        'scroll',
        'pointermove',
        'pointerup',
        'keydown',
        'input',
        'transitionrun',
        'animationstart',
        'animationend',
        'load',
        'playing',
        'seeked',
      ])
        target.addEventListener(type, interact, { capture: true, passive: true, signal: abort.signal });
    };
    watch(doc);
    watchFerryDemo(doc, watch, abort.signal);
    document.addEventListener('visibilitychange', refresh, { signal: abort.signal });
    refresh();
    return () => {
      cancelAnimationFrame(raf);
      changes.disconnect();
      abort.abort();
    };
  }, [ref, doc, place, onChange]);
}

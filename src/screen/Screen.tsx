import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import { ORDER, SafariDesk, site, type TabParts } from './SafariTabs';
import { projects, type ProjectId } from './data';
import { nav, phoneQuery, usePlace } from '../nav';
import { mountPage } from '../engine/page';
import { clock } from '../engine/clock';
import { LIVE, attach, liveSrc, swReady, useLiveUrl } from './live';

const subscribe = (notify: () => void) => {
  phoneQuery.addEventListener('change', notify);
  return () => phoneQuery.removeEventListener('change', notify);
};
export const usePhoneScreen = () => useSyncExternalStore(subscribe, () => phoneQuery.matches);

// The monitor: macOS with Safari (WWW-9's SafariDesk, 1600x900 CSS px), six project tabs, the address bar showing the
// URL, and the page inside. It renders into the DOM element the room draws onto the screen (HTML-in-canvas), so the
// tabs and pages are real DOM: clickable when seated, scrollable, repainted on change. Constellator is the live page
// (our own DOM); the others are live sites through the proxy, each with a full-page capture: their sites can't be drawn into a canvas from an iframe
// (cross-origin content is never painted into WebGL), so a capture is what HTML-in-canvas can show.
export const tabOf = (p = nav.get()): ProjectId | null => (p.at === 'screen' ? p.tab : null);
let lastTab: ProjectId = tabOf() ?? 'photography';
export const selectTab = (t: ProjectId) =>
  nav.go({ at: 'screen', tab: t }, nav.get().at === 'screen' ? 'replace' : 'push');
export function useTab() {
  const place = usePlace();
  const t = tabOf(place);
  if (t) lastTab = t;
  return t ?? lastTab;
}

// the tab strip as plain DOM with click handlers (WWW-9 used UI SDK Tabs; this keeps the same markup and look)
// stable component identities: a new set per render would remount the pages (and reload the live frames) whenever the
// address bar changes
const ActiveTab = createContext<ProjectId>('photography');
const PARTS: TabParts = {
  Root: ({ children }) => <>{children}</>,
  List: ({ children, style, className }) => (
    <div role="tablist" aria-label="Projects" className={className} style={style}>
      {children}
    </div>
  ),
  Tab: function Tab({ children, style, className, value }) {
    const active = useContext(ActiveTab);
    return (
      <div
        role="tab"
        aria-selected={value === active}
        tabIndex={value === active ? 0 : -1}
        className={className}
        style={style}
        onClick={() => selectTab(value as ProjectId)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectTab(value as ProjectId);
          }
        }}
      >
        {children}
      </div>
    );
  },
  Panel: ({ children, style, className }) => (
    <div role="tabpanel" className={className} style={style}>
      {children}
    </div>
  ),
};

export function Constellator({
  active,
  compact = false,
  onChange,
}: {
  active: boolean;
  compact?: boolean;
  onChange: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const page = useRef<ReturnType<typeof mountPage> | null>(null);
  useEffect(() => {
    page.current = mountPage(ref.current!, onChange, compact);
    return () => page.current?.stop();
  }, []); // eslint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) page.current?.run();
  }, [active]);
  return <div ref={ref} />;
}

const facets = new URL('./gallery-facets.webp', import.meta.url).href;

function Capture({ id, src }: { id: ProjectId; src: string }) {
  const { name, url } = projects.find((p) => p.id === id)!;
  const image = <img src={src} alt={name + ' website'} decoding="async" />;
  return (
    <div
      className="scr-cap"
      style={id === 'photography' ? { background: `white url(${facets}) 0 0/100% auto no-repeat` } : undefined}
    >
      {LIVE[id] ? (
        image
      ) : (
        <a href={url} target="_blank" rel="noreferrer">
          {image}
        </a>
      )}
    </div>
  );
}

function Live({ id, active, onChange }: { id: ProjectId; active: boolean; onChange: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ok, setOk] = useState(false);
  const place = usePlace().at;
  const [doc, setDoc] = useState<Document | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (place !== 'screen' || !active || ok) return;
    let cancelled = false;
    void swReady.then(() => {
      if (!cancelled) setOk(true);
    });
    return () => {
      cancelled = true;
    };
  }, [active, place, ok]);
  useEffect(() => {
    const frame = ref.current;
    if (!active || !frame || !loaded || !doc || (place !== 'desk' && place !== 'screen')) return;
    if (place === 'screen') frame.focus({ preventScroll: true });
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
    changes.observe(doc, { subtree: true, childList: true, characterData: true, attributes: true });
    const abort = new AbortController();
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
      doc.addEventListener(type, interact, { capture: true, passive: true, signal: abort.signal });
    document.addEventListener('visibilitychange', refresh, { signal: abort.signal });
    refresh();
    return () => {
      cancelAnimationFrame(raf);
      changes.disconnect();
      abort.abort();
    };
  }, [active, loaded, doc, place, onChange]);
  // until the frame has loaded, the site's own capture stands in (Photography is the tab at the desk on a cold load:
  // the monitor is never blank while the live site arrives)
  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => setLoaded(true), 400);
    return () => clearTimeout(timer);
  }, [doc]);
  useEffect(() => {
    if (loaded) onChange();
  }, [loaded, onChange]);
  return (
    <>
      {!loaded && <Capture id={id} src={'/sites/' + id + '.webp'} />}
      {/* eslint-disable-next-line react/iframe-missing-sandbox -- same-origin through our proxy, and the room hooks into its document (attach): a sandbox would need allow-scripts with allow-same-origin, which voids it */}
      {ok && (
        <iframe
          ref={ref}
          className="scr-live"
          style={loaded ? undefined : { position: 'absolute', inset: 0, visibility: 'hidden' }}
          src={liveSrc(id)}
          title={site[id].title}
          onLoad={() => {
            if (!attach(ref.current!, id, onChange)) {
              setLoaded(false);
              setDoc(null);
              return;
            }
            setDoc(ref.current!.contentDocument);
          }}
        />
      )}
    </>
  );
}

function Pages({ active, onChange }: { active: ProjectId; onChange: () => void }) {
  const [visited, setVisited] = useState<ProjectId[]>([active]);
  useEffect(() => setVisited((v) => (v.includes(active) ? v : [...v, active])), [active]);
  return (
    <>
      {visited.map((id) => (
        <div key={id} className="scr-page" style={{ visibility: id === active ? 'visible' : 'hidden' }}>
          {id === 'constellator' ? (
            <Constellator active={id === active} onChange={onChange} />
          ) : LIVE[id] ? (
            <Live id={id} active={id === active} onChange={onChange} />
          ) : (
            <Capture id={id} src={'/sites/' + id + '.webp'} />
          )}
        </div>
      ))}
    </>
  );
}

function Screen({ onChange }: { onChange: () => void }) {
  const tab = useTab();
  const phone = usePhoneScreen();
  const covered = usePlace().at === 'screen' && phone;
  const [deskTab, setDeskTab] = useState(tab);
  useEffect(() => {
    if (!covered) setDeskTab(tab);
  }, [covered, tab]);
  const active = covered ? deskTab : tab;
  useLayoutEffect(() => {
    onChange();
  });
  const addr = useLiveUrl(active, site[active].url);
  return (
    <ActiveTab.Provider value={active}>
      <div inert={phone} style={{ display: 'contents' }}>
        <SafariDesk
          tabs={ORDER}
          active={active}
          addr={addr}
          bar={false}
          parts={PARTS}
          page={
            phone && active !== 'constellator' ? (
              <div className="scr-page">
                <Capture id={active} src={'/sites/' + active + '.webp'} />
              </div>
            ) : (
              <Pages active={active} onChange={onChange} />
            )
          }
        />
      </div>
    </ActiveTab.Provider>
  );
}

const CSS = `
.scr .saf-tab{user-select:none}
@media (hover:hover) and (pointer:fine){.scr .saf-tab[aria-selected=false]:hover{background:#E3E3E6 !important;color:#1D1D1F !important}}
.scr-page{position:absolute;inset:0}
.scr-page > div{position:absolute;inset:0}
.scr-cap{overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;background:#fff}
.scr-live{display:block;width:100%;height:100%;border:0;background:#fff}
.scr-cap img{display:block;width:100%;height:auto}
`;
export function mountScreen(el: HTMLElement, onChange: () => void) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  // a scrolled capture repaints the screen too
  el.addEventListener('scroll', onChange, { capture: true, passive: true });
  el.addEventListener('load', onChange, { capture: true });
  const root = createRoot(el);
  root.render(<Screen onChange={onChange} />);
  return () => {
    st.remove();
    queueMicrotask(() => root.unmount());
  };
}
export type { ReactNode };

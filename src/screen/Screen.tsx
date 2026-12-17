import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { SafariDesk, site } from './SafariTabs';
import { projects, type ProjectId } from './data';
import { nav, phoneQuery, usePlace } from '../nav';
import { mountPage } from '../engine/page';
import {
  LIVE,
  attach,
  liveSrc,
  reloadSrc,
  resetLiveUrl,
  safariShortcut,
  swReady,
  useLiveUrl,
  useMonitorPaint,
} from './live';
import { Photography } from './Photography';

const subscribe = (notify: () => void) => {
  phoneQuery.addEventListener('change', notify);
  return () => phoneQuery.removeEventListener('change', notify);
};
export const usePhoneScreen = () => useSyncExternalStore(subscribe, () => phoneQuery.matches);

// Safari is real DOM, drawn into the monitor or projected over it. Constellator runs here;
// the other projects use same-origin frames through the proxy, with captures as fallbacks.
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
  }, []); // eslint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active || !page.current) return;
    page.current.run();
    return page.current.stop;
  }, [active]);
  return <div ref={ref} />;
}

function Capture({ id, src, linked = false, href }: { id: ProjectId; src: string; linked?: boolean; href?: string }) {
  if (id === 'photography') return <div className="gallery-preview" />;
  const { name, url } = projects.find((p) => p.id === id)!;
  const image = <img src={src} alt={name + ' website'} decoding="async" />;
  return (
    <div className="scr-cap">
      {linked || (id === 'logokod' && !LIVE[id]) ? (
        <a href={href ?? url} target="_blank" rel="noreferrer">
          {image}
        </a>
      ) : (
        image
      )}
    </div>
  );
}

function Live({ id, active, onChange, src }: { id: ProjectId; active: boolean; onChange: () => void; src: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ok, setOk] = useState(false);
  const place = usePlace().at;
  const [doc, setDoc] = useState<Document | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const linkCapture = id === 'ferry' || id === 'rack';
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
  useMonitorPaint(ref, active && loaded ? doc : null, onChange);
  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => setLoaded(true), 400);
    return () => clearTimeout(timer);
  }, [doc]);
  useEffect(() => {
    if (!ok || doc) return;
    const timer = setTimeout(() => setFailed(true), 12000);
    return () => clearTimeout(timer);
  }, [ok, doc]);
  useEffect(() => {
    if (loaded) onChange();
  }, [loaded, onChange]);
  return (
    <>
      {!loaded && (
        <Capture
          id={id}
          src={'/sites/' + id + '.webp'}
          linked={failed && linkCapture}
          href={id === 'rack' ? src.replace(liveSrc(id), `https://${LIVE.rack}/`) : undefined}
        />
      )}
      {failed && !linkCapture && (
        <output className="saf-failed">Couldn’t load the live page. Showing a preview.</output>
      )}
      {/* eslint-disable-next-line react/iframe-missing-sandbox -- same-origin through our proxy, and the room hooks into its document (attach): a sandbox would need allow-scripts with allow-same-origin, which voids it */}
      {ok && (
        <iframe
          ref={ref}
          className="scr-live"
          style={loaded ? undefined : { position: 'absolute', inset: 0, visibility: 'hidden' }}
          src={src}
          title={site[id].title}
          onLoad={() => {
            if (!attach(ref.current!, id, onChange)) {
              setFailed(true);
              setLoaded(false);
              setDoc(null);
              return;
            }
            setFailed(false);
            setDoc(ref.current!.contentDocument);
          }}
        />
      )}
    </>
  );
}

type Reloads = Partial<Record<ProjectId, { revision: number; src: string }>>;

function Pages({ active, onChange, reloads }: { active: ProjectId; onChange: () => void; reloads: Reloads }) {
  const open = usePlace().at === 'screen';
  const [visited, setVisited] = useState<ProjectId[]>([active]);
  if (!visited.includes(active)) setVisited([...visited, active]);
  return (
    <>
      {visited.map((id) => (
        <div
          key={`${id}:${reloads[id]?.revision ?? 0}`}
          className="scr-page"
          style={{ visibility: id === active ? 'visible' : 'hidden' }}
        >
          {id === 'constellator' ? (
            <Constellator active={id === active} onChange={onChange} />
          ) : id === 'photography' ? (
            open && id === active ? (
              <Photography onChange={onChange} src={reloads[id]?.src} />
            ) : (
              <div className="gallery-preview" />
            )
          ) : LIVE[id] ? (
            <Live id={id} active={id === active} onChange={onChange} src={reloads[id]?.src ?? liveSrc(id)} />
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
  const place = usePlace();
  const covered = place.at === 'screen' && phone;
  useLayoutEffect(() => {
    if (!covered && place.at === 'screen' && place.issue) resetLiveUrl('rack', place.issue);
  }, [covered, place]);
  const [deskTab, setDeskTab] = useState(tab);
  useEffect(() => {
    if (!covered) setDeskTab(tab);
  }, [covered, tab]);
  const active = covered ? deskTab : tab;
  useLayoutEffect(() => {
    onChange();
  });
  const addr = useLiveUrl(active, site[active].url);
  const [reloads, setReloads] = useState<Reloads>({});
  const [lastPlace, setLastPlace] = useState<typeof place | null>(null);
  if (place !== lastPlace) {
    setLastPlace(place);
    if (place.at === 'screen' && place.tab === 'rack' && place.issue) {
      setReloads({
        ...reloads,
        rack: { revision: (reloads.rack?.revision ?? 0) + 1, src: `/__site/rack${place.issue}` },
      });
    }
  }
  const reload = () => {
    const src = reloadSrc(active);
    setReloads((prev) => ({ ...prev, [active]: { revision: (prev[active]?.revision ?? 0) + 1, src } }));
  };
  return (
    <div inert={phone} style={{ display: 'contents' }}>
      <SafariDesk active={active} addr={addr} onSelect={selectTab} onReload={reload} onChange={onChange}>
        {phone && active !== 'constellator' ? (
          <div className="scr-page">
            <Capture id={active} src={'/sites/' + active + '.webp'} />
          </div>
        ) : (
          <Pages active={active} onChange={onChange} reloads={reloads} />
        )}
      </SafariDesk>
    </div>
  );
}

const CSS = `
.scr .saf-tab{user-select:none}
.scr .saf-action{display:grid;place-items:center;background:none;border:0;border-radius:7px;width:34px;height:100%;padding:0;cursor:pointer}
.scr .saf-action:hover{background:#0001}
.scr .saf-action:focus-visible{outline:2px solid #0a64d8;outline-offset:-2px}
.saf-tools{position:relative;z-index:2;display:flex;width:620px;height:34px;padding:0 3px 0 12px;background:#e3e3e6;border-radius:10px;font-size:15px}
.saf-tools label{position:relative;display:flex;align-items:center;flex:1;gap:9px;min-width:0;cursor:text}
.saf-tools label span{position:absolute;left:28px;right:8px;text-align:center;pointer-events:none;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.saf-tools label:focus-within span{visibility:hidden}
.saf-tools input{flex:1;min-width:0;border:0;padding:0;height:100%;background:none;outline:0;font:inherit;color:inherit;opacity:0;cursor:text}
.saf-tools input:focus{opacity:1}
.saf-tools:has(input:focus){box-shadow:0 0 0 3px #448ceb;background:white}
#saf-options{position:absolute;top:42px;left:0;right:0;background:#fff;padding:6px;border-radius:12px;box-shadow:0 0 0 1px #0002,0 8px 24px #0002}
#saf-options [role=option]{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:7px;cursor:pointer;background:none;border:0;color:inherit;font:inherit;width:100%}
#saf-options [aria-selected=true]{background:#e1edff;color:#093e89}
#saf-options [role=option]:hover{background:#eeeef1;color:#1d1d1f}
#saf-options b{font-weight:550;flex:none}
#saf-options span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.saf-failed{position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:9px 14px;background:#fff;color:#1d1d1f;box-shadow:0 1px 8px #0002;border-radius:8px}
.scr .saf-tab:focus-visible{outline:2px solid #0A64D8;outline-offset:-2px}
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
  const shortcut = (event: KeyboardEvent) => safariShortcut(event, el);
  el.addEventListener('keydown', shortcut);
  const root = createRoot(el);
  root.render(<Screen onChange={onChange} />);
  return () => {
    el.removeEventListener('scroll', onChange, true);
    el.removeEventListener('load', onChange, true);
    el.removeEventListener('keydown', shortcut);
    st.remove();
    queueMicrotask(() => root.unmount());
  };
}

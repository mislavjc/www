import { projects, type Project, type ProjectId } from './data';
import { useEffect, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { zagrebMs } from '../engine/wallclock';

export const ORDER: ProjectId[] = ['photography', 'doseg', 'stamped', 'logokod', 'acj', 'constellator', 'cadro'];

// The tab strip's parts. The first paint uses these inert stand-ins (same markup, no behaviour) so the entry
// chunk carries no UI SDK; the Browser chunk passes UI SDK Tabs in their place.
type Part = ComponentType<
  { children?: ReactNode; style?: CSSProperties; className?: string } & Record<string, unknown>
>;
export type TabParts = { Root: Part; List: Part; Tab: Part; Panel: Part };
const Pass: Part = ({ children }) => <>{children}</>;
const Box: Part = ({ children, style, className }) => (
  <div className={className} style={style}>
    {children}
  </div>
);
export const STILL_TABS: TabParts = { Root: Pass, List: Box, Tab: Box, Panel: Box };

const font = '"Inter Variable", "Inter", -apple-system, system-ui, sans-serif';
export const W = 1600;
export const H = 900;

export const site: Record<ProjectId, { title: string; url: string; fav: string; h: number }> = {
  stamped: {
    title: 'Stamped - Collect Your Favorite Artists',
    url: 'stamped.today',
    fav: '/sites/fav/stamped.svg',
    h: 1131,
  },
  doseg: {
    title: 'Doseg: ZET vozni redovi, linije, stanice i kvartovi Zagreba',
    url: 'doseg.hr',
    fav: '/sites/fav/doseg.png',
    h: 5141,
  },
  constellator: {
    title: 'Constellator — your GitHub stars as an Awesome list',
    url: 'mislavjc.com/constellator',
    fav: '/sites/fav/constellator-star.svg',
    h: 9000,
  },
  photography: {
    title: 'Photography Portfolio',
    url: 'photography.mislavjc.com',
    fav: '/sites/fav/photography.png',
    h: 1131,
  },
  cadro: { title: 'Cadro', url: 'cadro.us', fav: '/sites/fav/cadro.png', h: 1131 },
  logokod: {
    title: 'Logokod: označavanje, kodiranje i automatizacija linija',
    url: 'logokod.hr',
    fav: '/sites/fav/logokod.svg',
    h: 9000,
  },
  acj: {
    title: 'Operativni kontroling i strategija - ACJ AIMS',
    url: 'www.acj-aims.hr',
    fav: '/sites/fav/acj.png',
    h: 9000,
  },
};

const MENU = 30;
const TOOL = 52;
const TABS = 34;
const BAR = 34;
export const VIEW = H - MENU - TOOL - TABS - BAR;
export const VIEW_BARE = H - MENU - TOOL - TABS;
export const pageH = (id: ProjectId) => Math.round((site[id].h * W) / 2400);

const icon = (d: string, w = 18, h = 16, s: CSSProperties = {}) => (
  <svg width={w} height={h} viewBox={'0 0 ' + w + ' ' + h} aria-hidden style={s}>
    <path d={d} fill="none" stroke="#5E5E63" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Apple() {
  return (
    <svg width={15} height={18} viewBox="0 0 20 24" aria-hidden>
      <path
        fill="#111"
        d="M16.4 12.7c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.8-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 1.9.8 3.3.8 1.4 0 2.2-1.3 3-2.5.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.7-4.2zM13.9 5.1c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z"
      />
    </svg>
  );
}

function Menu() {
  return (
    <div
      style={{
        height: MENU,
        background: '#ECECEE',
        display: 'flex',
        alignItems: 'center',
        gap: 22,
        padding: '0 20px',
        fontSize: 14.5,
        color: '#111',
        letterSpacing: '-0.01em',
      }}
    >
      <Apple />
      <span style={{ fontWeight: 700 }}>Safari</span>
      {['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'].map((i) => (
        <span key={i} style={{ fontWeight: 450 }}>
          {i}
        </span>
      ))}
      <span style={{ flex: 1 }} />
      <svg width={18} height={14} viewBox="0 0 18 14" aria-hidden>
        <path
          d="M9 12.5 1.5 4.8a10.6 10.6 0 0 1 15 0z"
          fill="none"
          stroke="#111"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <path d="M9 12.5 5.6 9a4.8 4.8 0 0 1 6.8 0z" fill="#111" />
      </svg>
      <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden>
        <circle cx={6.5} cy={6.5} r={4.8} fill="none" stroke="#111" strokeWidth={1.7} />
        <path d="m10.2 10.2 4 4" stroke="#111" strokeWidth={1.8} strokeLinecap="round" />
      </svg>
      <MenuClock />
    </div>
  );
}

// the menu bar's clock is the wall clock's: Zagreb's day and minute
const menuFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const menuNow = () => menuFmt.format(new Date(zagrebMs())).replace(/,/g, '');
function MenuClock() {
  const [t, setT] = useState(menuNow);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setT(menuNow());
      id = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    id = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    return () => clearTimeout(id);
  }, []);
  return <span style={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{t}</span>;
}

function Fav({ id, size = 16 }: { id: ProjectId; size?: number }) {
  return <img src={site[id].fav} alt="" width={size} height={size} style={{ borderRadius: 3, flex: 'none' }} />;
}

export function SafariDesk({
  tabs,
  active,
  scroll = 0,
  enter = 1,
  onSelect,
  onClose,
  onEject,
  onReload,
  bar = true,
  page,
  parts = STILL_TABS,
  favs = true,
  addr,
}: {
  addr?: string;
  tabs: ProjectId[];
  active: ProjectId | null;
  scroll?: number;
  enter?: number;
  onSelect?: (id: ProjectId) => void;
  onClose?: (id: ProjectId) => void;
  onEject?: () => void;
  onReload?: () => void;
  bar?: boolean;
  page?: ReactNode;
  parts?: TabParts;
  favs?: boolean;
}) {
  const { Root: Tabs, List: TabsList, Tab: TabsTab, Panel: TabsPanel } = parts;
  const p: Project | undefined = projects.find((x) => x.id === active);
  const s = active ? site[active] : null;
  const last = tabs[tabs.length - 1];
  const weights = tabs.map((t) => (t === last ? enter : 1));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const tabW = (W - 24) / Math.max(total, 1);
  return (
    <div
      style={{
        position: 'relative',
        width: W,
        height: H,
        overflow: 'hidden',
        fontFamily: font,
        WebkitFontSmoothing: 'antialiased',
        background: '#F2F2F4',
        color: '#1D1D1F',
      }}
    >
      <Menu />
      <div
        style={{
          height: TOOL,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          padding: '0 18px',
          background: '#F2F2F4',
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <div
              key={c}
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                background: c,
                boxShadow: 'inset 0 0 0 .5px rgba(0,0,0,.18)',
              }}
            />
          ))}
        </div>
        {icon('M2 2.5h14v11H2zM7 2.5v11', 18, 16)}
        {icon('M11 2 5 8l6 6', 16, 16)}
        {icon('M5 2l6 6-6 6', 16, 16, { opacity: 0.35 })}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              width: 620,
              height: 34,
              borderRadius: 10,
              background: '#E3E3E6',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              padding: '0 14px',
              fontSize: 14.5,
            }}
          >
            {icon('M4 7h10v8H4zM6.5 7V5a2.5 2.5 0 0 1 5 0v2', 18, 16, { flex: 'none' })}
            <span style={{ flex: 1, textAlign: 'center', marginRight: 24 }}>
              {addr ?? (s ? s.url : 'Search or enter website name')}
            </span>
            {onReload ? (
              <button
                type="button"
                aria-label="Reload page"
                onClick={onReload}
                style={{
                  display: 'flex',
                  padding: 0,
                  border: 0,
                  background: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                {icon('M14 8a5.5 5.5 0 1 1-1.6-3.9M14 2.5v3h-3', 16, 16, { flex: 'none' })}
              </button>
            ) : (
              <span aria-hidden style={{ display: 'flex' }}>
                {icon('M14 8a5.5 5.5 0 1 1-1.6-3.9M14 2.5v3h-3', 16, 16, { flex: 'none' })}
              </span>
            )}
          </div>
        </div>
        {icon('M9 10V2M5.5 5 9 1.5 12.5 5M4 7.5H3v8h12v-8h-1', 18, 17)}
        {icon('M9 3v12M3 9h12', 18, 18)}
        {icon('M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM10 10h6v6h-6z', 18, 18)}
      </div>
      <Tabs
        value={active}
        onValueChange={(v: string | null) => {
          if (v) onSelect?.(v as ProjectId);
        }}
        activation="manual"
        loop
        render={<div style={{ display: 'contents' }} />}
      >
        <TabsList
          aria-label="Projects"
          style={{
            height: TABS,
            display: 'flex',
            alignItems: 'stretch',
            padding: '0 12px 4px',
            gap: 0,
            background: '#F2F2F4',
            borderBottom: '1px solid #D9D9DC',
          }}
        >
          {tabs.map((t) => {
            const on = t === active;
            const w = tabW * (t === last ? enter : 1);
            return (
              <TabsTab
                key={t}
                value={t}
                className="saf-tab"
                style={{
                  width: w,
                  flex: 'none',
                  overflow: 'hidden',
                  border: 0,
                  padding: '0 10px',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  borderRadius: 7,
                  background: on ? '#FFFFFF' : 'transparent',
                  boxShadow: on ? '0 0 0 .5px rgba(0,0,0,.12), 0 1px 2px rgba(0,0,0,.06)' : 'none',
                  fontFamily: font,
                  fontSize: 13,
                  fontWeight: on ? 500 : 400,
                  color: on ? '#1D1D1F' : '#5E5E63',
                  cursor: 'pointer',
                  opacity: t === last ? Math.min(1, enter * 1.6) : 1,
                  position: 'relative',
                }}
              >
                {/* the close mark is mouse-only: it sits inside the tab, which is the keyboard's control */}
                {on && onClose && (
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                  <span
                    aria-hidden
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose?.(t);
                    }}
                    style={{ width: 16, flex: 'none', color: '#8E8E93', fontSize: 15, lineHeight: '16px' }}
                  >
                    ×
                  </span>
                )}
                <span
                  style={{
                    flex: 1,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  {favs ? <Fav id={t} /> : <span style={{ width: 16, height: 16, flex: 'none' }} />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {site[t].title}
                  </span>
                </span>
                {!on && (
                  <span
                    style={{ position: 'absolute', right: 0, top: 8, bottom: 8, width: 1, background: '#D4D4D8' }}
                  />
                )}
              </TabsTab>
            );
          })}
        </TabsList>
        {p && bar && (
          <div
            style={{
              height: BAR,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0 16px',
              background: '#FAFAFB',
              borderBottom: '1px solid #E2E2E5',
              fontSize: 13,
            }}
          >
            <span style={{ fontWeight: 600 }}>{p.name}</span>
            <span style={{ color: '#6E6E73', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {p.description}
            </span>
            <span style={{ flex: 1 }} />
            {[p.year, p.role, p.stack.join(' · ')]
              .filter((v) => !v.startsWith('TBC'))
              .map((v) => (
                <span key={v} style={{ color: '#3A3A3C', whiteSpace: 'nowrap' }}>
                  {v}
                </span>
              ))}
            <button
              type="button"
              className="eject-hit"
              aria-label={'Eject ' + p.name}
              onClick={onEject}
              style={{
                border: 0,
                borderRadius: 6,
                padding: '3px 10px',
                fontFamily: font,
                fontSize: 12.5,
                background: '#fff',
                color: '#1D1D1F',
                boxShadow: '0 0 0 .5px rgba(0,0,0,.2)',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <svg width={10} height={10} viewBox="0 0 12 12" aria-hidden>
                <path d="M6 1.5 11 7H1z" fill="#1D1D1F" />
                <rect x={1} y={8.6} width={10} height={1.8} rx={0.6} fill="#1D1D1F" />
              </svg>
              Eject
            </button>
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 12.5, color: '#0A64D8', textDecoration: 'none', whiteSpace: 'nowrap' }}
            >
              Visit ↗
            </a>
          </div>
        )}
        <TabsPanel
          value={active ?? ''}
          keepMounted
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: MENU + TOOL + TABS + (bar ? BAR : 0),
            bottom: 0,
            overflow: 'hidden',
            background: '#fff',
          }}
        >
          {page ? (
            page
          ) : active ? (
            <img
              src={'/sites/' + active + '.webp'}
              alt={(p?.name ?? '') + ' website'}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: W,
                height: pageH(active),
                transform: 'translateY(' + -Math.min(scroll, Math.max(0, pageH(active) - VIEW)) + 'px)',
              }}
            />
          ) : (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                color: '#8E8E93',
                fontSize: 15,
              }}
            >
              Insert a disc to open a project.
            </div>
          )}
        </TabsPanel>
      </Tabs>
    </div>
  );
}

export function SafariStill() {
  const q = new URLSearchParams(location.search);
  const tabs = (q.get('tabs') ?? 'stamped,doseg,cadro').split(',') as ProjectId[];
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <div id="ui" style={{ width: W, height: H }}>
        <SafariDesk
          tabs={tabs}
          active={(q.get('active') as ProjectId) ?? tabs[tabs.length - 1]}
          scroll={Number(q.get('scroll') ?? 0)}
          enter={Number(q.get('enter') ?? 1)}
        />
      </div>
    </div>
  );
}

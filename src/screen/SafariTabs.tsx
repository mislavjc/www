import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { SITES as ORDER, type Site as ProjectId } from '../places';
import { zagrebMs } from '../engine/zagreb';
import { projects } from './data';

export { ORDER };

const font = '"Inter Variable", "Inter", -apple-system, system-ui, sans-serif';
const W = 1600;
const H = 900;

export const site: Record<ProjectId, { title: string; url: string; fav: string }> = {
  stoop: { title: 'stoop', url: 'stoop.run', fav: '/sites/fav/stoop.svg' },
  ferry: {
    title: 'Ferry — Send books to your Kindle over USB on Mac',
    url: 'ferry.mislavjc.com',
    fav: '/sites/fav/ferry.png',
  },
  rack: {
    title: 'Rack',
    url: 'rack.mislavjc.com',
    fav: '/sites/fav/rack.svg',
  },
  stamped: {
    title: 'Stamped - Collect Your Favorite Artists',
    url: 'stamped.today',
    fav: '/sites/fav/stamped.svg',
  },
  doseg: {
    title: 'Doseg: ZET vozni redovi, linije, stanice i kvartovi Zagreba',
    url: 'doseg.hr',
    fav: '/sites/fav/doseg.png',
  },
  constellator: {
    title: 'Constellator — your GitHub stars as an Awesome list',
    url: 'mislavjc.com/constellator',
    fav: '/sites/fav/constellator-star.svg',
  },
  photography: {
    title: 'Photography Portfolio',
    url: 'photography.mislavjc.com',
    fav: '/sites/fav/photography.png',
  },
  logokod: {
    title: 'Logokod: označavanje, kodiranje i automatizacija linija',
    url: 'logokod.hr',
    fav: '/sites/fav/logokod.svg',
  },
  acj: {
    title: 'Operativni kontroling i strategija - ACJ AIMS',
    url: 'www.acj-aims.hr',
    fav: '/sites/fav/acj.png',
  },
};

const MENU = 30;
const TOOL = 52;
const TABS = 34;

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

function Menu({ search }: { search: () => void }) {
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
      <button type="button" className="saf-action" aria-label="Search projects or the web" onClick={search}>
        <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden>
          <circle cx={6.5} cy={6.5} r={4.8} fill="none" stroke="#111" strokeWidth={1.7} />
          <path d="m10.2 10.2 4 4" stroke="#111" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      </button>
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

function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const last = ORDER.length - 1;
  let next: number;
  switch (event.key) {
    case 'ArrowLeft':
      next = index === 0 ? last : index - 1;
      break;
    case 'ArrowRight':
      next = index === last ? 0 : index + 1;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = last;
      break;
    default:
      return;
  }
  event.preventDefault();
  document.getElementById(`project-tab-${ORDER[next]}`)?.focus({ preventScroll: true });
}

type TabProps = { active: ProjectId; onSelect: (id: ProjectId) => void };

function ProjectTabs({ active, onSelect }: TabProps) {
  const [focused, setFocused] = useState<ProjectId | null>(null);
  return (
    <div
      role="tablist"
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
      {ORDER.map((t, index) => {
        const on = t === active;
        return (
          <button
            type="button"
            role="tab"
            key={t}
            id={`project-tab-${t}`}
            aria-selected={on}
            aria-controls="project-panel"
            tabIndex={(focused ?? active) === t ? 0 : -1}
            onFocus={() => setFocused(t)}
            onBlur={() => setFocused(null)}
            onClick={() => onSelect(t)}
            onKeyDown={(event) => moveFocus(event, index)}
            className="saf-tab"
            style={{
              flex: '1 1 0',
              minWidth: 0,
              justifyContent: 'center',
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
              position: 'relative',
            }}
          >
            <img src={site[t].fav} alt="" width={16} height={16} style={{ borderRadius: 3, flex: 'none' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{site[t].title}</span>
            {!on && (
              <span style={{ position: 'absolute', right: 0, top: 8, bottom: 8, width: 1, background: '#D4D4D8' }} />
            )}
          </button>
        );
      })}
    </div>
  );
}

type Tools = TabProps & { addr: string; onReload: () => void; onChange: () => void };
const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');
const entries = projects.map(({ id, name, url }) => ({
  id,
  name,
  keys: [id, name, url, site[id].url, site[id].title, ...(id === 'photography' ? ['photos.mislavjc.com'] : [])].map(
    normalize,
  ),
}));

function Address({ addr, onSelect, onReload, onChange, field }: Tools & { field: RefObject<HTMLInputElement | null> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const query = draft?.trim() ?? '';
  const key = normalize(query);
  const matches = entries.filter((entry) => entry.keys.some((k) => k.includes(key)));
  const exact = matches.find((entry) => entry.keys.includes(key));
  const show = draft !== addr && !!query;
  const options = exact ? [exact, ...matches.filter((m) => m !== exact)] : matches;
  const count = options.length + 1;
  useLayoutEffect(onChange);
  function submit(i: number) {
    field.current?.blur();
    if (!show) {
      if (draft === null || draft === addr) onReload();
      return;
    }
    const match = options[i];
    if (match) onSelect(match.id);
    else window.open('https://www.google.com/search?q=' + encodeURIComponent(query), '_blank', 'noopener,noreferrer');
  }
  return (
    <form
      className="saf-tools"
      onSubmit={(e) => {
        e.preventDefault();
        submit(index);
      }}
    >
      <label>
        {icon('M4 7h10v8H4zM6.5 7V5a2.5 2.5 0 0 1 5 0v2', 18, 16, { flex: 'none' })}
        <span aria-hidden>{addr}</span>
        <input
          ref={field}
          aria-label="Search projects or enter an address"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={show ? 'saf-options' : undefined}
          aria-activedescendant={show ? `saf-option-${index}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Search projects or the web"
          value={draft ?? addr}
          onMouseDown={(e) => {
            if (e.button !== 0 || document.activeElement === e.currentTarget) return;
            e.preventDefault();
            e.currentTarget.focus({ preventScroll: true });
          }}
          onFocus={(e) => {
            e.currentTarget.select();
          }}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            setDraft(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
            }
            if (show && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault();
              setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + count) % count);
            }
          }}
        />
      </label>
      <button
        className="saf-action"
        type="button"
        title="Reload this page"
        aria-label="Reload this page"
        onClick={() => {
          field.current?.blur();
          onReload();
        }}
      >
        {icon('M14 8a5.5 5.5 0 1 1-1.6-3.9M14 2.5v3h-3', 16, 16)}
      </button>
      {show && (
        <div id="saf-options" role="listbox" aria-label="Search results">
          {Array.from({ length: count }, (_, i) => {
            const match = options[i];
            return (
              <button
                type="button"
                tabIndex={-1}
                key={match?.id ?? 'web'}
                role="option"
                id={`saf-option-${i}`}
                aria-selected={index === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => submit(i)}
              >
                {match ? (
                  <>
                    <img src={site[match.id].fav} width="18" height="18" alt="" />
                    <b>{match.name}</b>
                    <span>{site[match.id].url}</span>
                  </>
                ) : (
                  <>
                    <b>Search Google in a new tab ↗</b>
                    <span>{query}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}

export function SafariDesk({ children, ...tools }: Tools & { children: ReactNode }) {
  const { active, onSelect } = tools;
  const field = useRef<HTMLInputElement>(null);
  const search = () => {
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  };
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
      <Menu search={search} />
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
          <Address key={active} field={field} {...tools} />
        </div>
        {icon('M9 10V2M5.5 5 9 1.5 12.5 5M4 7.5H3v8h12v-8h-1', 18, 17)}
        {icon('M9 3v12M3 9h12', 18, 18)}
        {icon('M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM10 10h6v6h-6z', 18, 18)}
      </div>
      <ProjectTabs active={active} onSelect={onSelect} />
      <div
        id="project-panel"
        role="tabpanel"
        aria-labelledby={`project-tab-${active}`}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: MENU + TOOL + TABS,
          bottom: 0,
          overflow: 'hidden',
          background: '#fff',
        }}
      >
        {children}
      </div>
    </div>
  );
}

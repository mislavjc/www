import { ORDER, site } from './SafariTabs';
import { projects, type ProjectId } from './data';
import { Constellator, selectTab } from './Screen';
import { nav } from '../nav';
import { useEffect, useRef, useState } from 'react';
import { LIVE, attach, liveSrc, swReady, useLiveUrl } from './live';
import { Toolbar, ToolbarButton, ToolbarLink } from '@ui-sdk/react/toolbar';

// Phones, seated at the screen: the prototype's iOS Safari layer over the stage (the monitor's macOS page is unreadable
// at phone size). The page is the site's mobile capture or the live compact Constellator; the bottom bar has the URL,
// ‹ › to the neighbouring tabs, back to the desk and the real site.
const MURL: Record<ProjectId, string> = {
  stamped: 'stamped.today',
  doseg: 'doseg.hr',
  constellator: 'mislavjc.com/constellator',
  photography: 'photography.mislavjc.com',
  cadro: 'cadro.us',
  acj: 'acj-aims.hr',
  logokod: 'logokod.hr',
};
const G = ({ d }: { d: string[] }) => (
  <svg
    width={24}
    height={24}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d.map((x) => (
      <path key={x} d={x} />
    ))}
  </svg>
);
const BACK = ['M15 5 8 12l7 7'],
  FWD = ['M9 5l7 7-7 7'],
  SHARE = ['M8.5 9.5H6.5v10.5h11V9.5h-2', 'M12 3.5v11', 'M8.5 7 12 3.5 15.5 7'],
  DONE = ['M6 6l12 12M18 6 6 18'];

function LivePhone({ id }: { id: ProjectId }) {
  const ref = useRef<HTMLIFrameElement>(null),
    [ok, setOk] = useState(false);
  useEffect(() => {
    void swReady.then(() => setOk(true));
  }, []);
  // eslint-disable-next-line react/iframe-missing-sandbox -- same-origin through our proxy and hooked by attach(); see Screen.tsx
  return ok ? (
    <iframe
      ref={ref}
      className="pb-live"
      src={liveSrc(id)}
      title={site[id].title}
      onLoad={() => attach(ref.current!, id, () => {})}
    />
  ) : null;
}

export function PhoneSafari({ active, on }: { active: ProjectId; on: boolean }) {
  const i = ORDER.indexOf(active),
    p = projects.find((x) => x.id === active)!;
  const addr = useLiveUrl(active, MURL[active]);
  const go = (d: number) => {
    const n = ORDER[i + d];
    if (n) selectTab(n);
  };
  return (
    <div className={'pb' + (on ? ' on' : '')} aria-hidden={!on} inert={!on || undefined}>
      <div className="pb-page">
        {active === 'constellator' ? (
          <Constellator active={on} compact onChange={() => {}} />
        ) : LIVE[active] && on ? (
          <LivePhone key={active} id={active} />
        ) : (
          <div className="pb-cap" key={active}>
            <img src={'/sites/m/' + active + '.webp'} alt={p.name + ' website'} />
          </div>
        )}
      </div>
      <div className="pb-bar">
        <Toolbar className="pb-pills" aria-label="Tabs">
          <ToolbarButton className="pb-icon" aria-label="Previous tab" disabled={i <= 0} onClick={() => go(-1)}>
            <G d={BACK} />
          </ToolbarButton>
          <div className="pb-pill">
            <img src={site[active].fav} alt="" width={14} height={14} />
            <span>{addr}</span>
          </div>
          <ToolbarButton
            className="pb-icon"
            aria-label="Next tab"
            disabled={i >= ORDER.length - 1}
            onClick={() => go(1)}
          >
            <G d={FWD} />
          </ToolbarButton>
        </Toolbar>
        <Toolbar className="pb-tools" aria-label="Browser">
          <ToolbarButton className="pb-icon" aria-label="Back to the desk" onClick={() => nav.up()}>
            <G d={DONE} />
          </ToolbarButton>
          <span className="pb-count" aria-label={`Tab ${i + 1} of ${ORDER.length}`}>
            {i + 1}/{ORDER.length}
          </span>
          <ToolbarLink className="pb-icon" href={p.url} target="_blank" rel="noreferrer" aria-label={'Open ' + p.name}>
            <G d={SHARE} />
          </ToolbarLink>
        </Toolbar>
      </div>
    </div>
  );
}

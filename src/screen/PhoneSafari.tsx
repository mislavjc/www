import { ORDER, site } from './SafariTabs';
import { projects, type ProjectId } from './data';
import { Constellator, selectTab } from './Screen';
import { nav, usePlace } from '../nav';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useIsPresent, useReducedMotion } from 'motion/react';
import { LIVE, liveSrc, prepareSites, resetLiveUrl, useLiveUrl, watchPhoneSite } from './live';
import { PAGE_CSS } from '../engine/page';
import { Toolbar, ToolbarButton, ToolbarLink } from '@ui-sdk/react/toolbar';
import { Icon } from '../ui/Icon';
import { Photography } from './Photography';

const previewSrc = (id: ProjectId) => `/sites/m/${id}-preview.webp`;
const MURL: Record<ProjectId, string> = {
  ferry: 'ferry.mislavjc.com',
  rack: 'rack.mislavjc.com',
  stamped: 'stamped.today',
  doseg: 'doseg.hr',
  constellator: 'mislavjc.com/constellator',
  photography: 'photos.mislavjc.com',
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
  OPEN = ['M6 18 18 6', 'M7 6h11v11'];

function LivePhone({ id, onReady, issue }: { id: ProjectId; onReady: () => void; issue: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<'starting' | 'loading' | 'live' | 'failed'>('starting');
  const pending = state === 'starting' || state === 'loading';
  useLayoutEffect(() => resetLiveUrl(id, issue), [id, issue]);
  useEffect(() => {
    if (!pending) {
      onReady();
      return;
    }
    let cancelled = false;
    const deadline = setTimeout(() => {
      cancelled = true;
      setState((s) => (s === 'live' ? s : 'failed'));
    }, 8000);
    const ready = prepareSites();
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        void ready.then((active) => {
          if (!cancelled) setState(active ? 'loading' : 'failed');
        });
      });
    });
    return () => {
      cancelled = true;
      clearTimeout(deadline);
      cancelAnimationFrame(frame);
    };
  }, [pending, onReady]);
  const mounted = state === 'loading' || state === 'live';
  useLayoutEffect(() => {
    if (!mounted) return;
    return watchPhoneSite(ref.current!, id, (live) => {
      setState((s) => (s === 'failed' || !live ? 'failed' : 'live'));
    });
  }, [mounted, id]);
  // eslint-disable-next-line react/iframe-missing-sandbox -- same-origin through our proxy and hooked by attach(); see Screen.tsx
  return (
    <>
      {pending && (
        <output className="pb-loading">
          <span className="sr-only">Loading {MURL[id]}…</span>
          <img alt="" src={previewSrc(id)} />
        </output>
      )}
      {state === 'failed' && (
        <div className="pb-cap">
          <a
            href={issue ? `https://${LIVE.rack}${issue}` : projects.find((p) => p.id === id)!.url}
            target="_blank"
            rel="noreferrer"
          >
            <img src={'/sites/m/' + id + '.webp'} alt={'Open ' + site[id].title} />
          </a>
        </div>
      )}
      {mounted && (
        <iframe
          ref={ref}
          className="pb-live"
          src={issue ? `/__site/rack${issue}` : liveSrc(id)}
          title={site[id].title}
          inert={pending}
        />
      )}
    </>
  );
}

export function PhoneSafari({ active, onReady }: { active: ProjectId; onReady: () => void }) {
  const place = usePlace();
  const issue = place.at === 'screen' && active === 'rack' ? (place.issue ?? '') : '';
  const browser = useRef<HTMLElement>(null);
  const present = useIsPresent();
  const reduce = useReducedMotion();
  useLayoutEffect(() => {
    if (!present) return;
    const stage = document.getElementById('stage')!;
    const panel = browser.current!;
    panel.focus({ preventScroll: true });
    return () => {
      if (panel.contains(document.activeElement)) stage.focus({ preventScroll: true });
    };
  }, [present]);
  const i = ORDER.indexOf(active),
    p = projects.find((x) => x.id === active)!;
  const [direction, setDirection] = useState(0);
  useEffect(() => {
    for (const id of [ORDER[i - 1], ORDER[i + 1]]) {
      if (!id || !LIVE[id] || id === 'photography') continue;
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = previewSrc(id);
    }
  }, [i]);
  const addr = useLiveUrl(active, MURL[active]);
  const go = (d: number) => {
    const n = ORDER[i + d];
    if (n) {
      setDirection(d);
      selectTab(n);
    }
  };
  return (
    <motion.section
      className="pb"
      data-project={active}
      aria-label="Projects"
      tabIndex={-1}
      ref={browser}
      inert={!present}
      initial={reduce ? false : { opacity: 0, transform: 'translateY(12px) scale(0.94)' }}
      animate={{ opacity: 1, transform: reduce ? 'none' : 'translateY(0px) scale(1)' }}
      exit={{ opacity: 0, transform: reduce ? 'none' : 'translateY(8px) scale(0.96)' }}
      transition={{
        duration: reduce ? 0 : present ? 0.26 : 0.16,
        ease: [0.22, 1, 0.36, 1],
        opacity: { duration: reduce ? 0 : present ? 0.12 : 0.14, ease: 'easeOut' },
      }}
    >
      <div className="pb-page" key={active} data-direction={direction}>
        {active === 'constellator' ? (
          <>
            <style>{PAGE_CSS}</style>
            <Constellator active compact onChange={() => {}} />
          </>
        ) : active === 'photography' ? (
          <Photography onReady={onReady} />
        ) : LIVE[active] ? (
          <LivePhone id={active} onReady={onReady} issue={issue} />
        ) : (
          <div className="pb-cap">
            <a href={p.url} target="_blank" rel="noreferrer">
              <img src={'/sites/m/' + active + '.webp'} alt={'Open ' + p.name} onLoad={onReady} onError={onReady} />
            </a>
          </div>
        )}
      </div>
      <div className="pb-bar">
        <Toolbar className="pb-pills" aria-label="Tabs">
          <ToolbarButton className="pb-icon" aria-label="Previous tab" disabled={i <= 0} onClick={() => go(-1)}>
            <G d={BACK} />
          </ToolbarButton>
          <div className="pb-pill" aria-live="polite" aria-atomic="true">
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
          <ToolbarButton className="pb-icon pb-action" aria-label="Back to the desk" onClick={() => nav.up()}>
            <Icon name="arrow-left" size={17} />
            Desk
          </ToolbarButton>
          <span className="pb-count" aria-label={`Tab ${i + 1} of ${ORDER.length}`}>
            {i + 1} of {ORDER.length}
          </span>
          <ToolbarLink
            className="pb-icon pb-action"
            href={issue ? `https://${LIVE.rack}${issue}` : p.url}
            target="_blank"
            rel="noreferrer"
            aria-label={'Open ' + p.name + ' in a new tab'}
          >
            Open
            <G d={OPEN} />
          </ToolbarLink>
        </Toolbar>
      </div>
    </motion.section>
  );
}

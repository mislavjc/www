'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  ViewTransition,
} from 'react';
import dynamic from 'next/dynamic';

import { coverUrl, isReadable, type Issue, type Run } from '../../lib/data';
import { useVariant } from '../../lib/variants';
import { loadReader3d, reader3d } from '../reader/chunks';
import {
  bindFlight,
  createFlight,
  landFlight,
  type Flight,
} from '../reader/handoff';
import { Reader, use3D } from '../reader/host';
import { CoverMeta } from '../reader/meta';
import type { Source } from '../reader/source';
import { readerLayout, type ReaderLayout } from '../reader/stage';
import { ShelfStrip } from '../reader/strip';
import { longDate } from '../reader/types';
import { readers } from '../reader/variants';

import { afterTransition, clearSource, COVER, returnToSource } from './morph';

/** The page the issue opened over, when it opened over one. */
const pageRoot = () => document.querySelector<HTMLElement>('[data-bi-page]');
const biRoot = () => document.querySelector<HTMLElement>('.bi-root');

const ReaderGL = dynamic(() => import('../reader/gl'), { ssr: false });

const useViewport = () => {
  const [size, setSize] = useState(() => ({
    W: typeof window === 'undefined' ? 1440 : window.innerWidth,
    H: typeof window === 'undefined' ? 900 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () =>
      setSize({ W: window.innerWidth, H: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

type Props = {
  run: Run;
  issue: Issue;
  /** Where the issue was opened from; absent on a reload or a switch. */
  source?: Source;
  onClose: () => void;
  onSwitch: (issue: Issue) => void;
};

/**
 * One issue: its cover on the reader's landing rect, the metadata beside it,
 * and for a readable issue the 3D reader, which mounts only once the cover's
 * morph has landed and unmounts with the page. Nothing here needs WebGL to
 * show the issue.
 */
export const IssueView = ({ run, issue, source, onClose, onSwitch }: Props) => {
  const { W, H } = useViewport();
  const layout = readerLayout(W, H, issue, run.name, true);
  const three = use3D(useVariant('reader', readers));
  const veil = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);
  /**
   * The reader mounts the moment the morph lands. Not earlier: React holds
   * every commit while a view transition plays, and the transition's group
   * animates size on the main thread, so WebGL setup during it would stall
   * the morph. Its code is loaded on hover (direct components, no lazy
   * suspend), and its shaders compile in parallel, so landing to first
   * frame is only the canvas setup.
   */
  const readable = isReadable(issue);
  const reading = readable && entered;

  /**
   * Layout effects run inside the view transition's update: on the way in
   * the clicked element gives the cover's name to this page's cover; on the
   * way out the page underneath shows again and takes the name back, so the
   * morph lands on it.
   */
  useLayoutEffect(() => {
    clearSource();
    return () => {
      const page = pageRoot();
      if (page) {
        page.style.visibility = '';
        page.inert = false;
      }
      biRoot()?.style.removeProperty('overflow');
      returnToSource();
    };
  }, []);

  /**
   * Once the morph has landed the page underneath stops painting and the
   * reader may mount; until then it only stops taking input and scrolling.
   */
  useEffect(() => {
    const page = pageRoot();
    if (page) page.inert = true;
    biRoot()?.style.setProperty('overflow', 'hidden');
    return afterTransition(() => {
      if (page) page.style.visibility = 'hidden';
      setEntered(true);
    });
  }, []);

  /**
   * No wrapper element here: a ViewTransition only plays its enter and exit
   * when no DOM node sits above it in the inserted tree. The page underneath
   * is inert while the issue is open, which keeps focus inside it.
   */
  return (
    <>
      {/*
       * The page underneath stays live through the transition, so the veil
       * fades in over it by itself, and on the way out its snapshot fades off
       * the page while the cover lands.
       */}
      <ViewTransition enter="none" exit="bi-veil" default="none">
        <div
          ref={veil}
          data-reader-overlay
          data-fps-surface="issue"
          className="bi-veil fixed inset-0 z-[110]"
          style={{
            backgroundColor: '#fff',
            transition: 'background-color 300ms ' + EASE,
          }}
        />
      </ViewTransition>
      {reading && three ? reader3d.gl ? <reader3d.gl /> : <ReaderGL /> : null}
      <IssueStage
        key={issue.id}
        run={run}
        issue={issue}
        layout={layout}
        thumb={source?.image()}
        entered={entered}
        reading={reading}
        three={three}
        veil={veil}
        onClose={onClose}
        onSwitch={onSwitch}
      />
    </>
  );
};

const IssueStage = ({
  run,
  issue,
  layout,
  thumb,
  entered,
  reading,
  three,
  veil,
  onClose,
  onSwitch,
}: Omit<Props, 'source'> & {
  layout: ReaderLayout;
  thumb?: string;
  /** The morph has landed; the strip of 200-odd spines mounts only then. */
  entered: boolean;
  reading: boolean;
  three: boolean;
  veil: React.RefObject<HTMLDivElement | null>;
}) => {
  const readable = isReadable(issue);
  const [flight] = useState<Flight>(() => createFlight(!three));
  useEffect(() => {
    if (entered) landFlight(flight);
  }, [entered, flight]);

  /**
   * three.js evaluates once the morph is already running, on the compositor,
   * instead of in the click's frame, where it held back the morph's start.
   */
  useEffect(() => {
    if (!three || !readable) return;
    const load = () => void loadReader3d();
    const active = (
      document as Document & {
        activeViewTransition?: { ready: Promise<void> } | null;
      }
    ).activeViewTransition;
    if (active) active.ready.then(load, load);
    else load();
  }, [three, readable]);
  const face = useRef<HTMLDivElement>(null);
  const hi = useRef<HTMLImageElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const label = run.name + ', ' + longDate(issue);

  /**
   * Focus moves into the issue once the morph has landed: to Close, or for
   * the reader, whose title is drawn in WebGL, to its hidden heading.
   */
  useEffect(() => {
    if (!entered) return;
    (reading ? heading : closeButton).current?.focus({ preventScroll: true });
  }, [entered, reading]);
  /**
   * The reader's source is this cover. The 3D reader fades it off itself; the
   * 2D reader flies its own copy, so the cover hides under it.
   */
  const [cover] = useState<Source>(() => ({
    rect: () => face.current?.getBoundingClientRect(),
    hide: (hidden) => {
      if (face.current && !face.current.dataset.three)
        face.current.style.visibility = hidden ? 'hidden' : '';
    },
    image: () => undefined,
    element: () => face.current ?? undefined,
  }));
  const land = {
    left: layout.cx - layout.w / 2,
    top: layout.cy - layout.h / 2,
    width: layout.w,
    height: layout.h,
  };

  useLayoutEffect(() => {
    bindFlight(flight, {
      face: face.current,
      veilEl: veil.current,
      done: onClose,
    });
  });

  useEffect(() => {
    if (reading) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reading, onClose]);

  /** The full cover joins the thumbnail only once decoded, so it never blinks. */
  const reveal = () => {
    const image = hi.current;
    image?.decode().then(
      () =>
        image.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          easing: EASE,
          fill: 'forwards',
        }),
      () => {},
    );
  };

  return (
    <>
      <ViewTransition
        name={COVER}
        share="bi-morph"
        enter="bi-morph"
        exit="bi-morph"
        default="none"
      >
        <div
          ref={face}
          data-three={three ? '' : undefined}
          className="fixed z-[123]"
          style={{
            ...land,
            backgroundColor: issue.c,
            boxShadow: '0 10px 30px -8px rgba(0,0,0,0.22)',
          }}
        >
          {thumb ? (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={thumb}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full"
              onLoad={() => {}}
            />
          ) : null}
          {/* oxlint-disable-next-line nextjs/no-img-element */}
          <img
            ref={hi}
            src={coverUrl(issue.id, 600)}
            alt={label}
            draggable={false}
            decoding="async"
            className="absolute inset-0 h-full w-full"
            style={{ opacity: 0 }}
            onLoad={reveal}
          />
        </div>
      </ViewTransition>

      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="contents"
      >
        {readable ? (
          <h1 ref={heading} tabIndex={-1} className="sr-only">
            {label}
          </h1>
        ) : (
          <div
            className="bi-rise fixed z-[111]"
            style={{
              left: layout.textX,
              top: layout.textY,
              width: layout.textRight - layout.textX,
            }}
          >
            <h1
              className="bi-display"
              style={{ fontSize: layout.titleSize, lineHeight: 0.98 }}
            >
              {run.name}
              <br />
              <span className="text-(--bi-muted)">{longDate(issue)}</span>
            </h1>
            <div style={{ marginTop: layout.titleSize * 0.36 }}>
              <CoverMeta run={run} issue={issue} />
            </div>
          </div>
        )}

        {reading ? null : (
          <div className="bi-label bi-rise fixed inset-x-0 top-0 z-[124] flex justify-end gap-6 px-6 py-4 md:px-12">
            <button
              ref={closeButton}
              type="button"
              className="bi-link bi-label"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        )}

        {readable || !entered ? null : (
          <div className="fixed inset-x-0 bottom-0 z-[111] h-12">
            <ShelfStrip
              run={run}
              issue={issue}
              shown
              instant={false}
              onPick={(next) => onSwitch(next)}
            />
          </div>
        )}

        {reading ? (
          <Reader
            request={{ run, issue, source: 'cover' }}
            source={cover}
            onClose={onClose}
            onSwitch={(request) => onSwitch(request.issue)}
            flight={flight}
          />
        ) : null}
      </div>
    </>
  );
};

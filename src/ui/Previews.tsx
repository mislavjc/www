import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useEffect, useLayoutEffect, useState, type ImgHTMLAttributes } from 'react';
import {
  HoverCard,
  HoverCardArrow,
  HoverCardContent,
  HoverCardTrigger,
  createHoverCardController,
} from '@ui-sdk/react/hover-card';
import { byId, type Item } from '../content';

// The sentence's Wikipedia-style previews, ported unchanged from WWW-9's prototype (src/Cards.tsx + style.css .card):
// one hover card for every word, 350 ms intent, opening under the line the pointer entered on with the nub at the
// pointer. Keyboard focus opens it too. Touch gets none (a tap follows the link). The words in the static shell are
// swapped for identical triggers in place (display:contents wrappers), so nothing shifts.
const W: Record<string, number> = { site: 320, object: 340, job: 290, social: 220, mail: 240 };
const Img = ({
  src,
  alt,
  sizes: _s,
  bare: _b,
  ...rest
}: Omit<ImgHTMLAttributes<HTMLImageElement>, 'sizes' | 'alt'> & { alt: string; sizes?: number; bare?: boolean }) => (
  <img src={src} alt={alt} decoding="async" {...rest} />
);

function Body({ it }: { it: Item }) {
  return (
    <div className="card-body">
      <b>{it.title}</b>
      {it.extract && <p>{it.extract}</p>}
      {it.meta && <span>{it.meta}</span>}
    </div>
  );
}

function CardInner({ it }: { it: Item }) {
  if (it.thumbs)
    return (
      <>
        <div className="card-thumbs">
          {it.thumbs.map((s) => (
            <Img bare key={s} src={s} sizes={120} alt="" />
          ))}
        </div>
        <Body it={it} />
      </>
    );
  if (it.kind === 'site')
    return (
      <>
        <Img
          bare
          className="card-thumb"
          src={
            it.id === 'photography' ? new URL('../screen/gallery.webp', import.meta.url).href : `/thumbs/${it.id}.jpg`
          }
          sizes={320}
          alt=""
        />
        <Body it={it} />
      </>
    );
  if (it.kind === 'object')
    return (
      <div className="card-row">
        <div className="card-media" style={{ background: it.sideBg }}>
          <Img bare src={it.side} sizes={it.id === 'globe' ? 84 : 72} alt="" className={'m-' + it.id} />
        </div>
        <Body it={it} />
      </div>
    );
  return <Body it={it} />;
}

const preview = createHoverCardController<string>();
const at = { line: 0, dx: -1 };
const notePointer = (el: HTMLElement, x: number, y: number) => {
  const rects = [...el.getClientRects()];
  const line = Math.max(
    0,
    rects.findIndex((q) => y >= q.top - 2 && y <= q.bottom + 2),
  );
  const r = rects[line] ?? rects[0];
  at.line = line;
  at.dx = r && x >= r.left && x <= r.right ? x - r.left : -1;
};
const clearPointer = () => {
  at.line = 0;
  at.dx = -1;
};
const lineAnchor = {
  getBoundingClientRect() {
    const el = document.querySelector<HTMLElement>('[data-id][data-open]');
    if (!el) return new DOMRect();
    const rects = [...el.getClientRects()];
    const r = rects[at.line] ?? rects[0];
    const x = r.left + (at.dx >= 0 ? at.dx : Math.min(r.width / 2, 40));
    return new DOMRect(x - 28, r.top, 56, r.height);
  },
};

function PreviewCard({ disabled }: { disabled: boolean }) {
  return (
    <HoverCard controller={preview} delay={350} closeDelay={200} disabled={disabled}>
      <HoverCardContent<string>
        className="card"
        side="bottom"
        align="start"
        sideOffset={10}
        collisionPadding={8}
        arrowPadding={14}
        anchor={lineAnchor}
        style={(s: { payload?: string }) => ({
          width: s.payload ? (byId[s.payload].thumbs ? 300 : W[byId[s.payload].kind]) : undefined,
        })}
      >
        {(s: { payload?: string }) =>
          s.payload ? (
            <>
              <HoverCardArrow className="nub-wrap">
                <svg className="nub" viewBox="0 0 16 9" aria-hidden>
                  <path d="M0 9 L8 1 L16 9 Z" fill="#fff" />
                  <path d="M0.5 8.5 L8 1 L15.5 8.5" fill="none" stroke="var(--hair)" strokeWidth="1" />
                </svg>
              </HoverCardArrow>
              <div className="card-swap" key={s.payload}>
                <CardInner it={byId[s.payload]} />
              </div>
            </>
          ) : null
        }
      </HoverCardContent>
    </HoverCard>
  );
}

type Slot = {
  el: HTMLElement;
  host: HTMLElement;
  id: string;
  tag: 'a' | 'span';
  attrs: Record<string, string>;
  text: string;
};
function Words({ slots }: { slots: Slot[] }) {
  const [touch, setTouch] = useState(() => matchMedia('(hover: none)').matches);
  // the static words go once their triggers are committed, in the same frame: identical text and attributes, no shift
  useLayoutEffect(() => {
    slots.forEach((s) => {
      if (s.el.isConnected) s.el.replaceWith(s.host);
    });
  }, [slots]);
  useEffect(() => {
    const m = matchMedia('(hover: none)');
    const f = () => setTouch(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return (
    <>
      {slots.map((s) =>
        createPortal(
          <HoverCardTrigger
            controller={preview}
            payload={s.id}
            // a plain word with a preview (no link): focusable so the keyboard can open its card too
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            render={s.tag === 'span' ? <span tabIndex={0} /> : undefined}
            {...(s.tag === 'a' ? s.attrs : { 'data-id': s.id })}
            onPointerEnter={(e: React.PointerEvent<HTMLElement>) => {
              if (e.pointerType === 'mouse') notePointer(e.currentTarget, e.clientX, e.clientY);
            }}
            onPointerDown={(e: React.PointerEvent<HTMLElement>) => {
              if (e.pointerType !== 'mouse') preview.close();
            }}
            onFocus={clearPointer}
          >
            {s.text}
          </HoverCardTrigger>,
          s.host,
          s.id,
        ),
      )}
      <PreviewCard disabled={touch} />
    </>
  );
}

export function mountPreviews() {
  const words = [...document.querySelectorAll<HTMLElement>('#top [data-id]')].filter((el) => byId[el.dataset.id!]);
  if (!words.length) return;
  const slots: Slot[] = words.map((el) => {
    const host = document.createElement('span');
    host.style.display = 'contents';
    const attrs: Record<string, string> = {};
    for (const a of el.getAttributeNames()) attrs[a === 'class' ? 'className' : a] = el.getAttribute(a)!;
    const s: Slot = {
      el,
      host,
      id: el.dataset.id!,
      tag: el.tagName === 'A' ? 'a' : 'span',
      attrs,
      text: el.textContent ?? '',
    };
    return s;
  });
  const root = document.createElement('div');
  document.body.appendChild(root);
  createRoot(root).render(<Words slots={slots} />);
}

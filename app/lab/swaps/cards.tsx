'use client';

import { type Swap, swaps } from './data';
import { Photo } from './photo';
import { Reveal, type Shown } from './reveal';

export type Direction = 'punch' | 'paper' | 'photo';

export const DIRECTIONS: { id: Direction; label: string }[] = [
  { id: 'punch', label: 'Punch' },
  { id: 'paper', label: 'Paper' },
  { id: 'photo', label: 'Photo' },
];

type CardProps = { swap: Swap; shown: Shown; current: boolean };

const numberOf = (swap: Swap) =>
  String(swaps.indexOf(swap) + 1).padStart(2, '0');

const place = (swap: Swap) =>
  [swap.town, swap.countryName].filter(Boolean).join(', ');

const layoutIdFor = (swap: Swap, current: boolean) =>
  current ? `photo-${swap.slug}` : undefined;

function AdLink({ swap }: { swap: Swap }) {
  return (
    <a
      href={swap.url}
      target="_blank"
      rel="noreferrer noopener"
      className="sw-label sw-link"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {swap.platform} ↗
    </a>
  );
}

function Proof({ swap, shown }: { swap: Swap; shown: Shown }) {
  return (
    <Reveal shown={shown} delay={0.18} fade>
      <span className="sw-punch-proof">
        <span className="sw-t2 sw-mid">{swap.askLine}</span>
        <span className="sw-t2 sw-faint" lang={swap.lang}>
          {swap.askOrig}
        </span>
      </span>
    </Reveal>
  );
}

function PunchCard({ swap, shown, current }: CardProps) {
  return (
    <article className="sw-punch">
      <Photo
        slug={swap.slug}
        alt={swap.item}
        eager
        layoutId={layoutIdFor(swap, current)}
        radius="var(--r-2)"
      />
      <div className="sw-punch-text">
        <div className="sw-punch-offer">
          <p className="sw-label">
            {numberOf(swap)} · {place(swap)}
          </p>
          <p className="sw-t3 sw-faint">{swap.item}</p>
          <p className="sw-num sw-mid">{swap.price ?? 'No price given'}</p>
        </div>
        <div className="sw-punch-ask">
          <p className="sw-label sw-ink">Will swap for</p>
          <Reveal shown={shown}>
            <span className="sw-t4">{swap.ask}</span>
          </Reveal>
          <Proof swap={swap} shown={shown} />
          <AdLink swap={swap} />
        </div>
      </div>
    </article>
  );
}

function PaperCard({ swap, shown, current }: CardProps) {
  return (
    <article className="sw-paper">
      <header className="sw-paper-head sw-label sw-ink">
        <span>No. {numberOf(swap)} · Swaps</span>
        <span>{swap.countryName}</span>
      </header>
      <div className="sw-paper-body">
        <Photo
          slug={swap.slug}
          alt={swap.item}
          eager
          layoutId={layoutIdFor(swap, current)}
          radius="var(--r-1)"
        />
        <p className="sw-t2 sw-paper-copy">
          <span className="sw-paper-lead">{swap.item}.</span>{' '}
          {swap.itemOrig ? (
            <span className="sw-mid" lang={swap.lang}>
              “{swap.itemOrig}”.{' '}
            </span>
          ) : null}
          {swap.town ? `${swap.town}. ` : null}
          <span className="sw-num">
            {(swap.price ?? 'No price given').replace(/\.$/, '')}
          </span>
          .
        </p>
      </div>
      <div className="sw-paper-ask">
        <p className="sw-label sw-ink">In exchange for</p>
        <Reveal shown={shown}>
          <span className="sw-t4">{swap.ask}</span>
        </Reveal>
        <Proof swap={swap} shown={shown} />
      </div>
      <footer className="sw-paper-foot">
        <span className="sw-label">Reply via</span>
        <AdLink swap={swap} />
      </footer>
    </article>
  );
}

function FullCard({ swap, shown, current }: CardProps) {
  return (
    <article className="sw-full">
      <Photo
        slug={swap.slug}
        alt={swap.item}
        eager
        layoutId={layoutIdFor(swap, current)}
        radius="0px"
      />
      <div className="sw-full-caption">
        <p className="sw-label">
          {numberOf(swap)} · {place(swap)}
        </p>
        <p className="sw-t2 sw-faint">
          {swap.item} ·{' '}
          <span className="sw-num">{swap.price ?? 'No price'}</span>
        </p>
        <Reveal shown={shown}>
          <span className="sw-t4">{swap.ask}</span>
        </Reveal>
        <Proof swap={swap} shown={shown} />
        <AdLink swap={swap} />
      </div>
    </article>
  );
}

export function Card({
  direction,
  ...props
}: CardProps & { direction: Direction }) {
  if (direction === 'paper') return <PaperCard {...props} />;
  if (direction === 'photo') return <FullCard {...props} />;
  return <PunchCard {...props} />;
}

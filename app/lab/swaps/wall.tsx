'use client';

import { useState } from 'react';

import { type Kind, KINDS, swaps } from './data';
import { Photo } from './photo';

const countries = new Set(swaps.map((swap) => swap.country)).size;

export function Wall({ onOpen }: { onOpen: (index: number) => void }) {
  const [kind, setKind] = useState<Kind | null>(null);

  return (
    <>
      <section className="sw-intro">
        <h1 className="sw-t4">Will Swap For</h1>
        <p className="sw-t3">
          <span className="sw-faint">
            Classified ads that name a fair price,
          </span>{' '}
          then offer to take a pig instead.
        </p>
        <p className="sw-label">
          {swaps.length} picked by hand from 38,167 swap ads on 21 sites in{' '}
          {countries} countries. Seller names and phone numbers removed.
        </p>
      </section>
      <nav className="sw-filter sw-nav sw-t1" aria-label="Filter">
        <button
          type="button"
          aria-pressed={kind === null}
          onClick={() => setKind(null)}
        >
          All {swaps.length}
        </button>
        {KINDS.map(({ kind: value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
          >
            {label} {swaps.filter((swap) => swap.kind === value).length}
          </button>
        ))}
      </nav>
      <ul className="sw-wall">
        {swaps.map((swap, i) =>
          kind && swap.kind !== kind ? null : (
            <li key={swap.slug} data-tile={swap.slug}>
              <a
                href={`/lab/swaps/${swap.slug}`}
                className="sw-tile"
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  onOpen(i);
                }}
              >
                <Photo
                  slug={swap.slug}
                  alt={swap.item}
                  width={480}
                  layoutId={`photo-${swap.slug}`}
                  radius="var(--r-1)"
                />
                <span className="sw-t2 sw-faint">{swap.item}</span>
                <span className="sw-t2 sw-medium sw-tile-ask">{swap.ask}</span>
                <span className="sw-label">
                  {swap.country} · {swap.platform}
                </span>
              </a>
            </li>
          ),
        )}
      </ul>
    </>
  );
}

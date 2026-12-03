'use client';

import { useState } from 'react';
import Link from 'next/link';

import { type Kind, KINDS, swaps } from '../data';
import { Photo } from '../photo';

export function Wall() {
  const [kind, setKind] = useState<Kind | null>(null);
  const shown = kind ? swaps.filter((swap) => swap.kind === kind) : swaps;

  return (
    <>
      <div className="sw-filter sw-mono">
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
      </div>
      <ul className="sw-wall">
        {shown.map((swap) => (
          <li key={swap.slug}>
            <Link href={`/lab/swaps/${swap.slug}`} className="sw-tile">
              <div className="sw-photo-card">
                <Photo slug={swap.slug} alt={swap.item} width={480} />
              </div>
              <p className="sw-tile-text">
                <span className="sw-grey">{swap.item}</span>
                <span className="sw-tile-ask">{swap.ask}</span>
              </p>
              <p className="sw-mono">
                {swap.country} · {swap.platform}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { swaps } from '../data';

import { Wall } from './wall';

export const metadata: Metadata = { title: 'Wall' };

const countries = new Set(swaps.map((swap) => swap.country)).size;

export default function WallPage() {
  return (
    <div>
      <header className="sw-head">
        <span className="sw-title">Will Swap For</span>
        <nav className="sw-head-right sw-mono">
          <Link href="/lab/swaps" className="sw-link sw-ink">
            Gallery
          </Link>
          <Link href="/lab/swaps/chain" className="sw-link sw-ink">
            Chain
          </Link>
        </nav>
      </header>
      <section className="sw-intro">
        <h1 className="sw-display">Will Swap For</h1>
        <p className="sw-mono" style={{ marginTop: 14 }}>
          Mijenjam za · Обмін на · Schimb cu · Tausche gegen
        </p>
        <p className="sw-lede">
          <span className="sw-grey">
            Classified ads that name a fair price,
          </span>{' '}
          then offer to take a pig instead.
        </p>
        <p className="sw-mono sw-count">
          {swaps.length} picked by hand from 38,167 swap ads on 21 sites,{' '}
          {countries} countries. Seller names and phone numbers removed.
        </p>
      </section>
      <Wall />
    </div>
  );
}

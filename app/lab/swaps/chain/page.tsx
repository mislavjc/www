import type { Metadata } from 'next';
import Link from 'next/link';

import { chain } from '../data';
import { Photo } from '../photo';

export const metadata: Metadata = {
  title: 'Chain',
  description:
    '28 metres of firewood, then a house in Sarajevo’s old town. Three swaps, four real ads.',
};

export default function ChainPage() {
  return (
    <div>
      <header className="sw-head">
        <Link href="/lab/swaps/wall" className="sw-title">
          Will Swap For
        </Link>
        <nav className="sw-head-right sw-mono">
          <Link href="/lab/swaps" className="sw-link sw-ink">
            Gallery
          </Link>
          <Link href="/lab/swaps/wall" className="sw-link sw-ink">
            Wall
          </Link>
        </nav>
      </header>
      <section className="sw-chain">
        <h1 className="sw-chain-title">
          <span className="sw-grey">28 metres of firewood,</span> then a house
          in Sarajevo’s old town.
        </h1>
        <p className="sw-mono" style={{ marginTop: 16 }}>
          Three swaps. Four real ads on OLX.ba. Each one accepts what the one
          before it offers.
        </p>
        <ol className="sw-steps">
          {chain.map((step, i) => (
            <li key={step.slug} className="sw-step">
              <a
                href={step.url}
                target="_blank"
                rel="noreferrer noopener"
                className="sw-photo-card"
              >
                <Photo slug={step.slug} alt={step.item} width={480} />
              </a>
              <div className="sw-step-body">
                <p className="sw-mono">
                  {String(i + 1).padStart(2, '0')} · {step.town} · {step.price}
                </p>
                <p className="sw-step-item">{step.item}</p>
                <p className="sw-orig" lang="bs">
                  {step.itemOrig}
                </p>
                <p className="sw-step-ask">
                  <span className="sw-label">
                    {i === 0 ? 'Wants' : 'Takes'}
                  </span>
                  {step.ask}
                  <span className="sw-grey" lang="bs">
                    {' '}
                    {step.askOrig}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="sw-mono sw-chain-end">
          The house is 11.000 KM cheaper than the flat.
        </p>
      </section>
    </div>
  );
}

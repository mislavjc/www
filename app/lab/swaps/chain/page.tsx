import type { Metadata } from 'next';

import { ChainHeader, Sequence } from './sequence';

export const metadata: Metadata = {
  title: 'Chain',
  description:
    '28 metres of firewood, then a house in Sarajevo’s old town. Three swaps, four real ads.',
};

export default function ChainPage() {
  return (
    <div className="sw-app">
      <ChainHeader />
      <Sequence />
    </div>
  );
}

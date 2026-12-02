'use client';

import dynamic from 'next/dynamic';

import { LazyMount } from 'components/v2/lazy-mount';

import { Cover } from './cover';
import { issue } from './data';
import { ZineFooter } from './layout';

const ClosedZine = () => (
  <div className="zine-live">
    <div className="zine-stage">
      <div className="still-cover face">
        <Cover />
      </div>
    </div>
    <ZineFooter status={`${issue.title}, closed.`} />
  </div>
);

const Zine = dynamic(() => import('./zine'), {
  ssr: false,
  loading: ClosedZine,
});

export const ZineStage = () => (
  <LazyMount placeholder={<ClosedZine />}>
    <Zine />
  </LazyMount>
);

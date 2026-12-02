'use client';

import dynamic from 'next/dynamic';

import { LazyMount } from 'components/v2/lazy-mount';

import { StaticCover } from './static-cover';

const PassportBook = dynamic(() => import('./passport-book'), {
  ssr: false,
  loading: () => <StaticCover />,
});

export const PassportLazy = () => (
  <LazyMount placeholder={<StaticCover />}>
    <PassportBook />
  </LazyMount>
);

'use client';

import dynamic from 'next/dynamic';

import { LazyMount } from '../lazy-mount';

const placeholder = (
  <div style={{ aspectRatio: '1920 / 1332', background: '#1A1714' }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src="/v2/projects/render/still.webp"
      alt=""
      style={{ width: '100%', display: 'block' }}
    />
  </div>
);

const ProjectsDesk = dynamic(
  () => import('./desk/Rendered').then((m) => m.ProjectsDesk),
  { ssr: false, loading: () => placeholder },
);

export const Projects = () => (
  <LazyMount placeholder={placeholder} rootMargin="400px 0px">
    <ProjectsDesk />
  </LazyMount>
);

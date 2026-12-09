import type { StaticImageData } from 'next/image';

import amazing from 'public/lab/back-issues/atlas/amazing-stories.avif';
import amazing2 from 'public/lab/back-issues/atlas/amazing-stories@2x.avif';
import aa from 'public/lab/back-issues/atlas/arts-architecture.avif';
import aa2 from 'public/lab/back-issues/atlas/arts-architecture@2x.avif';
import aa4 from 'public/lab/back-issues/atlas/arts-architecture@4x.avif';
import byte from 'public/lab/back-issues/atlas/byte.avif';
import byte2 from 'public/lab/back-issues/atlas/byte@2x.avif';
import gradjevinar from 'public/lab/back-issues/atlas/gradjevinar.avif';
import gradjevinar2 from 'public/lab/back-issues/atlas/gradjevinar@2x.avif';
import weird from 'public/lab/back-issues/atlas/weird-tales.avif';
import weird2 from 'public/lab/back-issues/atlas/weird-tales@2x.avif';
import worlds from 'public/lab/back-issues/atlas/worlds-of-if.avif';
import worlds2 from 'public/lab/back-issues/atlas/worlds-of-if@2x.avif';

import { ATLAS } from './data';

/**
 * The prebuilt atlases (scripts/back-issues/build-atlases.ts), imported so
 * they ship under /_next/static/media with hashed names and immutable caching.
 */
const files: Record<string, Partial<Record<1 | 2 | 4, StaticImageData>>> = {
  'arts-architecture': { 1: aa, 2: aa2, 4: aa4 },
  'amazing-stories': { 1: amazing, 2: amazing2 },
  byte: { 1: byte, 2: byte2 },
  gradjevinar: { 1: gradjevinar, 2: gradjevinar2 },
  'weird-tales': { 1: weird, 2: weird2 },
  'worlds-of-if': { 1: worlds, 2: worlds2 },
};

/**
 * A run's cover atlas at 1x (88px cells), 2x or 4x. A run without a prebuilt
 * file falls back to the API route, which composes it on demand.
 */
export const atlasUrl = (slug: string, scale: 1 | 2 | 4 = 1) =>
  files[slug]?.[scale]?.src ??
  '/api/back-issues/atlas/' +
    slug +
    (scale > 1 ? '?h=' + ATLAS.cellH * scale : '');

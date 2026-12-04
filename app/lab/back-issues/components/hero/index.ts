import dynamic from 'next/dynamic';

import type { VariantMap } from '../../lib/variants';

import { BandsHero } from './bands';
import { DecadeHero } from './decade';
import { FieldHero } from './field';
import { LetterboxHero } from './letterbox';
import { SpinesHero } from './spines';
import { WordmarkHero } from './wordmark';

const ShelfHero = dynamic(() => import('./shelf3d').then((m) => m.ShelfHero), {
  ssr: false,
});

export const heroes: VariantMap = {
  a: {
    label: 'One run, every spine, hover to pull a cover',
    Component: SpinesHero,
  },
  b: { label: 'Six runs as six sliding bands', Component: BandsHero },
  c: { label: 'Colour field, headline knocked out', Component: FieldHero },
  d: { label: 'Three.js shelf, camera dollying along', Component: ShelfHero },
  e: { label: 'Letterbox row, scrolls sideways', Component: LetterboxHero },
  f: { label: 'The shelf is the logo, rotates daily', Component: WordmarkHero },
  g: {
    label: 'One decade, a cover peeks from its spine',
    Component: DecadeHero,
  },
};

import type { VariantMap } from '../../lib/variants';

import { BookcaseBrowse } from './bookcase';
import { FanBrowse } from './fan';
import { InfiniteBrowse } from './infinite';
import { LetterboxBrowse } from './letterbox';
import { RackBrowse } from './rack';
import { WallBrowse } from './wall';

export const browses: VariantMap = {
  a: { label: 'Wall ↔ shelf, covers morph into spines', Component: WallBrowse },
  b: { label: 'Scroll to close the fan', Component: FanBrowse },
  c: { label: 'The rack, rows pull open on hover', Component: RackBrowse },
  d: { label: 'Endless wall, drag with inertia', Component: InfiniteBrowse },
  e: {
    label: 'Letterbox wall on dark, covers facing out',
    Component: LetterboxBrowse,
  },
  f: { label: 'Bookcase of colour spines on dark', Component: BookcaseBrowse },
};

import type { VariantMap } from '../../lib/variants';

import { FanBrowse } from './fan';
import { InfiniteBrowse } from './infinite';
import { RackBrowse } from './rack';
import { WallBrowse } from './wall';

export const browses: VariantMap = {
  a: { label: 'Wall ↔ shelf, covers morph into spines', Component: WallBrowse },
  b: { label: 'Scroll to close the fan', Component: FanBrowse },
  c: { label: 'The rack, rows pull open on hover', Component: RackBrowse },
  d: { label: 'Endless wall, drag with inertia', Component: InfiniteBrowse },
};

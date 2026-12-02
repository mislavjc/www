import type { Run } from '../../lib/data';
import type { VariantMap } from '../../lib/variants';

import { DockRun } from './dock';
import { FlipbookRun } from './flipbook';
import { MapRun } from './map';
import { StripRun } from './strip';

export type RunProps = { run: Run };

export const runViews: VariantMap<RunProps> = {
  a: { label: 'Strip with a year bracket', Component: StripRun },
  b: { label: 'Year × month map, zooms to strip', Component: MapRun },
  c: { label: 'Shelf under a magnifier', Component: DockRun },
  d: { label: 'One cover, flipbook timeline', Component: FlipbookRun },
};

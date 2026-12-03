import type { Run } from '../../lib/data';
import type { VariantMap } from '../../lib/variants';

import { CalendarRun } from './calendar';
import { DockRun } from './dock';
import { FlipbookRun } from './flipbook';
import { MapRun } from './map';
import { StripRun } from './strip';
import { SwatchRun } from './swatch';

export type RunProps = { run: Run };

export const runViews: VariantMap<RunProps> = {
  a: { label: 'Strip with a year bracket', Component: StripRun },
  b: { label: 'Year × month map, zooms to strip', Component: MapRun },
  c: { label: 'Shelf under a magnifier', Component: DockRun },
  d: { label: 'One cover, flipbook timeline', Component: FlipbookRun },
  e: { label: 'Swatch book, one chip per issue', Component: SwatchRun },
  f: { label: 'Calendar wall on dark, year × month', Component: CalendarRun },
};

import type { VariantMap } from '../../lib/variants';

import { ScrubberNav } from './scrubber';
import { ShelfBarNav } from './shelf-bar';
import { ShelfLogoNav } from './shelf-logo';
import { SortingNav } from './sorting';
import { TextNav } from './text';

export type NavProps = { current?: string };

export const navs: VariantMap<NavProps> = {
  a: { label: 'Plain mono text', Component: TextNav },
  b: { label: 'Wordmark with a live six-spine shelf', Component: ShelfLogoNav },
  c: {
    label: 'Hairline bar of spines, scrubs to a run',
    Component: ScrubberNav,
  },
  d: { label: 'Stacked logo that re-sorts by colour', Component: SortingNav },
  e: { label: 'The shelf is the nav bar, sticky', Component: ShelfBarNav },
};

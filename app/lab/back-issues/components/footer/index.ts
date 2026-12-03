import type { VariantMap } from '../../lib/variants';

import { ColophonFooter } from './colophon';
import { SitemapFooter } from './dark-sitemap';
import { LetterboxStripFooter } from './letterbox-strip';
import { PlainFooter } from './plain';
import { RackEndFooter } from './rack-end';
import { ShelfFooter } from './shelf';
import { TimelineFooter } from './timeline';
import { WordmarkFooter } from './wordmark';

export const footers: VariantMap = {
  a: { label: 'One mono line', Component: PlainFooter },
  b: { label: 'Colophon in mono columns', Component: ColophonFooter },
  c: { label: 'Wordmark filled with every spine', Component: WordmarkFooter },
  d: { label: 'Back of the rack, forty years ago', Component: RackEndFooter },
  e: { label: 'Scrubbable timeline, 1923 to 1998', Component: TimelineFooter },
  f: { label: 'A shelf of every run', Component: ShelfFooter },
  g: {
    label: 'Letterbox strip, one cover a year',
    Component: LetterboxStripFooter,
  },
  h: { label: 'Dark sitemap under a 12px shelf', Component: SitemapFooter },
};

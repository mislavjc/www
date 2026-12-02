import type { VariantMap } from '../../lib/variants';

import { ColophonFooter } from './colophon';
import { PlainFooter } from './plain';
import { RackEndFooter } from './rack-end';
import { TimelineFooter } from './timeline';
import { WordmarkFooter } from './wordmark';

export const footers: VariantMap = {
  a: { label: 'One mono line', Component: PlainFooter },
  b: { label: 'Colophon in mono columns', Component: ColophonFooter },
  c: { label: 'Wordmark filled with every spine', Component: WordmarkFooter },
  d: { label: 'Back of the rack, forty years ago', Component: RackEndFooter },
  e: { label: 'Scrubbable timeline, 1923 to 1998', Component: TimelineFooter },
};

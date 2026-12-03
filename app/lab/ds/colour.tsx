import { apca, oklchToRgb, toHex, wcag } from 'lib/lab/color';
import { color } from 'lib/lab/tokens';

import { Spec } from './section';

type Swatch = {
  token: string;
  value: string;
  role: string;
  on?: 'paper' | 'ink';
};

const neutrals: Swatch[] = [
  { token: 'paper', value: color.paper, role: 'Every background' },
  { token: 'ink', value: color.ink, role: 'Text, rules, focus', on: 'paper' },
  {
    token: 'muted',
    value: color.muted,
    role: 'Secondary text, labels',
    on: 'paper',
  },
  {
    token: 'faint',
    value: color.faint,
    role: 'Title and display only',
    on: 'paper',
  },
  { token: 'surface', value: color.surface, role: 'Panels, image wells' },
  { token: 'rule', value: color.rule, role: 'Hairline rules' },
  {
    token: 'muted-on-ink',
    value: color.mutedOnInk,
    role: 'Labels on ink',
    on: 'ink',
  },
];

const material: Swatch[] = [
  { token: 'stock', value: color.stock, role: 'Printed page in the reader' },
  { token: 'stock-edge', value: color.stockEdge, role: 'Page edges' },
];

const contrastRows = (swatch: Swatch): [string, string][] => {
  if (!swatch.on) return [];
  const ground = oklchToRgb(swatch.on === 'ink' ? color.ink : color.paper);
  const text = oklchToRgb(swatch.value);
  return [
    ['On ' + swatch.on, wcag(text, ground).toFixed(1) + ':1'],
    ['APCA', 'Lc ' + Math.round(apca(text, ground))],
  ];
};

const SwatchCard = ({ swatch }: { swatch: Swatch }) => (
  <figure className="flex flex-col gap-4">
    <div
      className="aspect-[4/3] rounded-(--ds-radius-card) shadow-[inset_0_0_0_1px_var(--ds-outline)]"
      style={{ background: 'var(--ds-' + swatch.token + ')' }}
    />
    <figcaption className="flex flex-col gap-2">
      <span className="ds-label">--ds-{swatch.token}</span>
      <Spec
        rows={[
          ['Value', swatch.value],
          ['Hex', toHex(oklchToRgb(swatch.value))],
          ...contrastRows(swatch),
          ['Role', swatch.role],
        ]}
      />
    </figcaption>
  </figure>
);

export const Colour = ({ spines }: { spines: { c: string; y: number }[] }) => (
  <div className="flex flex-col gap-16 md:gap-24">
    <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 md:gap-x-6">
      {neutrals.map((swatch) => (
        <SwatchCard key={swatch.token} swatch={swatch} />
      ))}
    </div>
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12">
      <div className="flex flex-col gap-3">
        <h3 className="ds-label">Content colour</h3>
        <p className="ds-body text-(--ds-muted)">
          There is no accent. Colour arrives with the content: cover inks, spine
          edges, photos. UI never borrows it.
        </p>
      </div>
      <div
        className="flex h-24 overflow-hidden rounded-(--ds-radius-object) md:h-32"
        aria-hidden
      >
        {spines.map((spine, index) => (
          <span
            key={index}
            className="h-full flex-1"
            style={{ background: spine.c }}
          />
        ))}
      </div>
    </div>
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12">
      <div className="flex flex-col gap-3">
        <h3 className="ds-label">Material</h3>
        <p className="ds-body text-(--ds-muted)">
          Paper stock for printed pages inside the reader, in 2D and 3D. Never a
          UI background.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
        {material.map((swatch) => (
          <SwatchCard key={swatch.token} swatch={swatch} />
        ))}
      </div>
    </div>
  </div>
);

import { Spec } from './section';

const steps = [
  {
    name: 'Display',
    className: 'ds-display',
    sample: 'Will swap for hardwood firewood',
    rows: [
      ['Token', '--ds-display-*'],
      ['Size', '28px'],
      ['Leading', '1.1'],
      ['Tracking', '-0.025em'],
      ['Weight', 'strong'],
      ['Use', 'One per screen'],
    ],
  },
  {
    name: 'Title',
    className: 'ds-title',
    sample: 'Seventy-six years, one cover each.',
    rows: [
      ['Token', '--ds-title-*'],
      ['Size', '18px'],
      ['Leading', '1.3'],
      ['Tracking', '-0.01em'],
      ['Weight', 'strong'],
      ['Use', 'Section, item name'],
    ],
  },
  {
    name: 'Body',
    className: 'ds-body ds-measure',
    sample:
      'Scanned magazines from the Internet Archive, run by run. Six runs and 1,456 issues, one per month, each cover sampled for three colours: the spine edge, the mean and the loudest. Weird Tales issues dated before 1931 are in the public domain and open in the reader; everything else stays a cover with a link to archive.org.',
    rows: [
      ['Token', '--ds-body-*'],
      ['Size', '14px (fields 16px on touch)'],
      ['Leading', '1.5'],
      ['Measure', '65ch'],
      ['Weight', 'regular'],
      ['Use', 'Everything you read'],
    ],
  },
  {
    name: 'Label',
    className: 'ds-label',
    sample: 'Weird Tales · Apr 1924 · 98 leaves',
    rows: [
      ['Token', '--ds-label-*'],
      ['Size', '11px'],
      ['Leading', '16px'],
      ['Tracking', '0.08em, caps'],
      ['Weight', 'medium'],
      ['Use', 'Labels, nav, numbers'],
    ],
  },
] as const;

export const TypeScale = () => (
  <div className="flex flex-col gap-16 md:gap-24">
    {steps.map((step) => (
      <div
        key={step.name}
        className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12"
      >
        <div className="flex flex-col gap-3">
          <h3 className="ds-label">{step.name}</h3>
          <Spec rows={step.rows.map(([a, b]) => [a, b])} />
        </div>
        <p className={step.className}>{step.sample}</p>
      </div>
    ))}
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12">
      <div className="flex flex-col gap-3">
        <h3 className="ds-label">Numbers</h3>
        <Spec
          rows={[
            ['Class', '.ds-num'],
            ['Figures', 'tabular'],
            ['Tracking', '0'],
            ['Weight', 'medium'],
            ['Use', 'Prices, years, counts'],
          ]}
        />
      </div>
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-8 gap-y-3">
        <dt className="ds-label text-(--ds-muted)">Price</dt>
        <dd className="ds-num">498 134.81 грн.</dd>
        <dt className="ds-label text-(--ds-muted)">Run</dt>
        <dd className="ds-num">
          1923 <span className="text-(--ds-muted)">[</span>1924
          <span className="text-(--ds-muted)">]</span> 1954
        </dd>
        <dt className="ds-label text-(--ds-muted)">Count</dt>
        <dd className="ds-num">1,456 issues · 38,167 ads</dd>
      </dl>
    </div>
  </div>
);

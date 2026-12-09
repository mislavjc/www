import { space } from 'lib/lab/tokens';

const uses: Record<number, string> = {
  1: 'Label to its value',
  2: 'Eyebrow to heading',
  3: 'Caption under an image',
  4: 'Heading to body',
  6: 'Gutter on phones',
  8: 'Between groups',
  12: 'Gutter from 768px',
  16: 'Section intro to content',
  24: 'Between sections',
  32: 'Between sections, wide',
};

export const Space = () => (
  <dl className="flex flex-col gap-3">
    {Object.entries(space).map(([step, px]) => (
      <div
        key={step}
        className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12"
      >
        <dt className="ds-label flex flex-wrap gap-x-4">
          <span>--ds-space-{step}</span>
          <span className="text-(--ds-muted)">{px}px</span>
          <span className="hidden normal-case tracking-normal text-(--ds-muted) md:block md:basis-full">
            {uses[Number(step)]}
          </span>
        </dt>
        <dd className="h-3 bg-(--ds-ink)" style={{ width: px }} />
      </div>
    ))}
  </dl>
);

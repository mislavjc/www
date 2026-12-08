import type { Run } from '../../lib/data';

import { spineColor, spineShares } from './spines';

/**
 * One run's spines as a strip, one rect per issue, each carrying its wall
 * position so the filter can dim the ones that don't match (Q4: 20% in
 * their own colour). Server-rendered; the filter only flips an attribute.
 */
export const SpineStrip = ({ run, offset }: { run: Run; offset: number }) => {
  const shares = spineShares(run.issues);
  const n = run.issues.length;
  return (
    <svg
      className="bi-strip"
      viewBox={'0 0 ' + n + ' 1'}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {run.issues.map((issue, i) => (
        <rect
          key={issue.id}
          data-s={offset + i}
          x={i}
          y={1 - shares[i]}
          width={1.06}
          height={shares[i]}
          fill={spineColor(issue)}
        />
      ))}
    </svg>
  );
};

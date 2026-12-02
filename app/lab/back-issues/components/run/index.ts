import type { Run } from '../../lib/data';
import type { VariantMap } from '../../lib/variants';

import { StripRun } from './strip';

export type RunProps = { run: Run };

export const runViews: VariantMap<RunProps> = {
  a: { label: 'Strip of slices', Component: StripRun },
};

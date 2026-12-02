import type { VariantMap } from '../../lib/variants';

import { TextNav } from './text';

export type NavProps = { current?: string };

export const navs: VariantMap<NavProps> = {
  a: { label: 'Plain mono text', Component: TextNav },
};

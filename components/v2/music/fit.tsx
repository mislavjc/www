import type { CSSProperties, ReactNode } from 'react';

import s from './music.module.css';

type FitProps = {
  width: number;
  height: number;
  children: ReactNode;
};

/** Scales a fixed-size printed object down to its container, never up. */
export const Fit = ({ width, height, children }: FitProps) => (
  <div
    className={s.fit}
    style={{ '--w': width, '--h': height } as CSSProperties}
  >
    <div className={s.fitInner}>{children}</div>
  </div>
);

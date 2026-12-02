import type { ReactNode } from 'react';

// Mirrors the --pw fallback in zine.css so the static cover and the live book line up.
export const pageWidth = (w: number, h: number) => {
  if (w < 720) return Math.floor(Math.min(w - 40, (h - 160) / 1.414));
  const inner = w - (w < 760 ? 40 : 80);
  return Math.floor(Math.min((inner - 48) / 2, (h - 200) / 1.414, 560));
};

export const ZineFooter = ({
  status,
  hint = 'Click or Enter to open · ← → or drag to turn · Esc closes',
  children,
}: {
  status: string;
  hint?: string;
  children?: ReactNode;
}) => (
  <div className="zine-foot">
    <p aria-live="polite" className="status">
      {status}
    </p>
    <div className="ctl">{children}</div>
    <p className="hint v2-mute">{hint}</p>
  </div>
);

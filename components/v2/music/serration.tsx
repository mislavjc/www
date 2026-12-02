import s from './music.module.css';

type SerrationProps = {
  edge: 'top' | 'bottom';
  width: number;
  step: number;
  depth: number;
};

/** Torn thermal-paper edge, filled with the page colour. */
export const Serration = ({ edge, width, step, depth }: SerrationProps) => {
  const teeth = Array.from({ length: width / step + 1 }, (_, i) => {
    const y = edge === 'top' ? (i % 2 ? 1 + depth : 1) : i % 2 ? 5 - depth : 5;
    return `${i * step},${y}`;
  }).join(' ');
  const base = edge === 'top' ? 0 : 6;
  return (
    <svg
      className={edge === 'top' ? s.serrationTop : s.serrationBottom}
      width={width}
      height={6}
      viewBox={`0 0 ${width} 6`}
      aria-hidden
    >
      <polygon points={`0,${base} ${teeth} ${width},${base}`} />
    </svg>
  );
};

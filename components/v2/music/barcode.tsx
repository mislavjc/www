import { barcode, qrModules } from 'lib/v2/music/furniture';

type BarcodeProps = {
  seed: string;
  width: number;
  height: number;
  color: string;
};

export const Barcode = ({ seed, width, height, color }: BarcodeProps) => (
  <svg
    width={width}
    height={height}
    viewBox={`0 0 ${width} ${height}`}
    aria-hidden
    style={{ flexShrink: 0, display: 'block' }}
  >
    {barcode(seed, width).map((bar) => (
      <rect
        key={bar.x}
        x={bar.x}
        y={0}
        width={bar.width}
        height={height}
        fill={color}
      />
    ))}
  </svg>
);

export const QrCode = ({ seed, color }: { seed: string; color: string }) => (
  <svg
    width={63}
    height={63}
    viewBox="0 0 21 21"
    aria-hidden
    shapeRendering="crispEdges"
    style={{ flexShrink: 0, display: 'block' }}
  >
    <path
      fill={color}
      d={qrModules(seed)
        .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
        .join('')}
    />
  </svg>
);

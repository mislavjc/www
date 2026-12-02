import type { CSSProperties, ReactNode } from 'react';

import type { Project } from './data';
import { constellatorStars } from './data';

export const ASSET = (p: string) => '/v2/projects' + p;

const mono =
  '"JetBrains Mono", "JetBrains Mono Variable", ui-monospace, monospace';
const sans = '"Archivo", "Archivo Variable", system-ui, sans-serif';
const serif = '"Instrument Serif", serif';

type Ctx = { k: number };

function T({
  k,
  x,
  y,
  w,
  align = 'center',
  style,
  children,
}: {
  k: number;
  x: number;
  y: number;
  w: number;
  align?: 'center' | 'left' | 'right';
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x * k,
        top: y * k,
        width: w * k,
        textAlign: align,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function StampedArt({ k }: Ctx) {
  const stamps = Array.from({ length: 12 }, (_, i) => i);
  const r = rand(7);
  return (
    <>
      {stamps.map((i) => {
        const a = (i / 12) * 360 + 15;
        const rad = (a * Math.PI) / 180;
        const cx = 600 + 470 * Math.sin(rad);
        const cy = 600 - 470 * Math.cos(rad);
        const dot = 1.4 + (i % 4) * 0.55;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (cx - 55) * k,
              top: (cy - 71.5) * k,
              width: 110 * k,
              height: 143 * k,
              transform: `rotate(${a + (r() - 0.5) * 8}deg)`,
              background: `radial-gradient(circle, #F7F6F3 ${3.6 * k}px, rgba(247,246,243,0) ${4.2 * k}px) ${-5.5 * k}px ${-5.5 * k}px / ${11 * k}px ${11 * k}px, #FFFFFF`,
              boxShadow: `0 ${1 * k}px ${3 * k}px rgba(0,0,0,.06)`,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 5 * k,
                top: 5 * k,
                width: 100 * k,
                height: 133 * k,
                background: '#FFFFFF',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 13 * k,
                top: 13 * k,
                width: 84 * k,
                height: 104 * k,
                background: `radial-gradient(circle, rgba(87,83,78,.75) ${dot * k}px, rgba(87,83,78,0) ${(dot + 0.6) * k}px) 0 0 / ${8 * k}px ${8 * k}px, linear-gradient(${a}deg, #E7E5E4, #D6D3D1)`,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 13 * k,
                top: 122 * k,
                width: 84 * k,
                height: 3 * k,
                background: '#D6D3D1',
              }}
            />
          </div>
        );
      })}
      <T
        k={k}
        x={0}
        y={262}
        w={1200}
        style={{
          fontFamily: serif,
          fontSize: 168 * k,
          lineHeight: 1,
          color: '#1C1917',
          letterSpacing: '-0.02em',
        }}
      >
        stamped
      </T>
      <T
        k={k}
        x={0}
        y={828}
        w={1200}
        style={{
          fontFamily: sans,
          fontSize: 30 * k,
          lineHeight: 1.3,
          color: '#57534E',
        }}
      >
        Collect your favorite artists.
        <br />
        Track their rise.
      </T>
    </>
  );
}

function DosegArt({ k }: Ctx) {
  const r = rand(11);
  const lines: string[] = [];
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  for (let l = 0; l < 26; l++) {
    let x = 600 + (r() - 0.5) * 260;
    let y = 600 + (r() - 0.5) * 260;
    let d = Math.floor(r() * 8);
    let p = `M${x.toFixed(0)} ${y.toFixed(0)}`;
    for (let s = 0; s < 9; s++) {
      if (r() < 0.45) d = (d + (r() < 0.5 ? 1 : 7)) % 8;
      const len = 40 + r() * 110;
      x += dirs[d][0] * len;
      y += dirs[d][1] * len;
      p += ` L${x.toFixed(0)} ${y.toFixed(0)}`;
    }
    lines.push(p);
  }
  return (
    <>
      <svg
        width={1200 * k}
        height={1200 * k}
        viewBox="0 0 1200 1200"
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        {lines.map((p, i) => (
          <path
            key={i}
            d={p}
            fill="none"
            stroke={i % 3 === 0 ? '#1D4ED8' : '#93A9EE'}
            strokeWidth={i % 3 === 0 ? 5 : 2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity={i % 3 === 0 ? 0.95 : 0.7}
          />
        ))}
        {lines.slice(0, 10).map((p, i) => {
          const m = p
            .split(' L')
            .pop()!
            .replace('M', '')
            .split(' ')
            .map(Number);
          return (
            <circle
              key={i}
              cx={m[0]}
              cy={m[1]}
              r={8}
              fill="#FFFFFF"
              stroke="#1D4ED8"
              strokeWidth={4}
            />
          );
        })}
        <rect x={330} y={250} width={540} height={110} fill="#FFFFFF" />
        <rect x={300} y={820} width={600} height={170} fill="#FFFFFF" />
        <rect x={356} y={284} width={42} height={42} fill="#1D4ED8" />
      </svg>
      <T
        k={k}
        x={416}
        y={272}
        w={440}
        align="left"
        style={{
          fontFamily: mono,
          fontSize: 62 * k,
          lineHeight: 1,
          color: '#1D4ED8',
          fontWeight: 600,
        }}
      >
        doseg.hr
      </T>
      <T
        k={k}
        x={0}
        y={840}
        w={1200}
        style={{
          fontFamily: mono,
          fontSize: 28 * k,
          lineHeight: 1.35,
          color: '#1C1917',
        }}
      >
        Koliko grada dosežeš
        <br />
        javnim prijevozom?
      </T>
      <div
        style={{
          position: 'absolute',
          left: 510 * k,
          top: 932 * k,
          display: 'flex',
          gap: 10 * k,
        }}
      >
        {['107', '15'].map((n) => (
          <div
            key={n}
            style={{
              background: '#1D4ED8',
              color: '#fff',
              fontFamily: mono,
              fontSize: 24 * k,
              lineHeight: 1,
              padding: `${8 * k}px ${12 * k}px`,
            }}
          >
            {n}
          </div>
        ))}
      </div>
    </>
  );
}

function ConstellatorArt({ k }: Ctx) {
  const rows = [
    ...constellatorStars,
    ...constellatorStars,
    ...constellatorStars,
  ].slice(0, 29);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 30 * k,
          top: 18 * k,
          fontFamily: mono,
          fontSize: 34 * k,
          lineHeight: `${41 * k}px`,
          color: '#9C9CA4',
          whiteSpace: 'pre',
        }}
      >
        {rows.map((l, i) => (
          <div key={i}>{(l + '    ' + l).slice(0, 56)}</div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 290 * k,
          top: 262 * k,
          width: 620 * k,
          height: 104 * k,
          background: '#0C0C0E',
        }}
      />
      <T
        k={k}
        x={0}
        y={292}
        w={1200}
        style={{
          fontFamily: mono,
          fontSize: 50 * k,
          lineHeight: 1,
          color: '#FAFAF9',
          letterSpacing: '0.18em',
          fontWeight: 600,
        }}
      >
        CONSTELLATOR
      </T>
      <div
        style={{
          position: 'absolute',
          left: 330 * k,
          top: 840 * k,
          width: 540 * k,
          height: 90 * k,
          background: '#0C0C0E',
        }}
      />
      <T
        k={k}
        x={0}
        y={866}
        w={1200}
        style={{
          fontFamily: mono,
          fontSize: 34 * k,
          lineHeight: 1,
          color: '#E7E5E4',
        }}
      >
        <span style={{ color: '#7C7C84' }}>$ </span>npx constellator
      </T>
    </>
  );
}

function PhotoArt({ k }: Ctx) {
  const imgs = ['/crops/p1.jpg', '/crops/p3.jpg', '/crops/p4.jpg'];
  return (
    <>
      {imgs.map((src, i) => (
        <img
          key={src}
          src={ASSET(src)}
          style={{
            position: 'absolute',
            left: (316 + i * 194) * k,
            top: 178 * k,
            width: 180 * k,
            height: 180 * k,
            objectFit: 'cover',
            border: `${3 * k}px solid #F5F5F4`,
          }}
        />
      ))}
      {['14', '15', '16'].map((n, i) => (
        <T
          key={n}
          k={k}
          x={316 + i * 194}
          y={140}
          w={180}
          align="left"
          style={{
            fontFamily: mono,
            fontSize: 22 * k,
            lineHeight: 1,
            color: '#8A8580',
          }}
        >
          {n}
        </T>
      ))}
      <T
        k={k}
        x={0}
        y={838}
        w={1200}
        style={{
          fontFamily: sans,
          fontSize: 52 * k,
          lineHeight: 1,
          color: '#F5F5F4',
          fontWeight: 600,
          fontStretch: '125%',
          fontVariationSettings: '"wdth" 125',
        }}
      >
        Photography
      </T>
      <T
        k={k}
        x={0}
        y={912}
        w={1200}
        style={{
          fontFamily: mono,
          fontSize: 26 * k,
          lineHeight: 1,
          color: '#A8A29E',
        }}
      >
        photography.mislavjc.com
      </T>
    </>
  );
}

function CadroArt({ k }: Ctx) {
  const L = 432,
    Tp = 120,
    W = 336,
    H = 236,
    b = 24;
  const tick = (x: number, y: number, txt: string, vertical = false) => (
    <T
      k={k}
      x={x}
      y={y}
      w={60}
      style={{
        fontFamily: mono,
        fontSize: 20 * k,
        lineHeight: 1,
        color: '#78716C',
        transform: vertical ? 'rotate(-90deg)' : undefined,
      }}
    >
      {txt}
    </T>
  );
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: L * k,
          top: Tp * k,
          width: W * k,
          height: H * k,
          background: '#FFFFFF',
          boxShadow: `0 ${2 * k}px ${10 * k}px rgba(0,0,0,.12)`,
        }}
      >
        <img
          src={ASSET('/crops/p4.jpg')}
          style={{
            position: 'absolute',
            left: b * k,
            top: b * k,
            width: (W - 2 * b) * k,
            height: (H - 2 * b) * k,
            objectFit: 'cover',
          }}
        />
      </div>
      {tick(L + W / 2 - 30, Tp - 30, '24px')}
      {tick(L + W / 2 - 30, Tp + H + 12, '24px')}
      {tick(L - 62, Tp + H / 2 - 10, '24px', true)}
      {tick(L + W + 2, Tp + H / 2 - 10, '24px', true)}
      <T
        k={k}
        x={0}
        y={832}
        w={1200}
        style={{
          fontFamily: sans,
          fontSize: 64 * k,
          lineHeight: 1,
          color: '#1C1917',
          fontWeight: 600,
          letterSpacing: '-0.01em',
        }}
      >
        Cadro
      </T>
      <T
        k={k}
        x={0}
        y={916}
        w={1200}
        style={{
          fontFamily: mono,
          fontSize: 24 * k,
          lineHeight: 1,
          color: '#57534E',
        }}
      >
        Add clean borders to images
      </T>
    </>
  );
}

function AcjArt({ k }: Ctx) {
  return (
    <>
      <svg
        width={1200 * k}
        height={1200 * k}
        viewBox="0 0 1200 1200"
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <circle
          cx={600}
          cy={600}
          r={548}
          fill="none"
          stroke="#1B2A55"
          strokeWidth={2}
        />
        <circle
          cx={600}
          cy={600}
          r={262}
          fill="none"
          stroke="#1B2A55"
          strokeWidth={2}
        />
      </svg>
      <T
        k={k}
        x={0}
        y={248}
        w={1200}
        style={{
          fontFamily: sans,
          fontSize: 116 * k,
          lineHeight: 1,
          color: '#1B2A55',
          fontWeight: 500,
          letterSpacing: '-0.02em',
        }}
      >
        ACJ AIMS
      </T>
      <T
        k={k}
        x={0}
        y={846}
        w={1200}
        style={{
          fontFamily: sans,
          fontSize: 32 * k,
          lineHeight: 1.3,
          color: '#1B2A55',
        }}
      >
        Operativni kontroling
        <br />i strategija
      </T>
    </>
  );
}

const ARTS: Record<string, (c: Ctx) => ReactNode> = {
  stamped: StampedArt,
  doseg: DosegArt,
  constellator: ConstellatorArt,
  photography: PhotoArt,
  cadro: CadroArt,
  acj: AcjArt,
};

export function Art({
  project,
  size,
  cover = false,
}: {
  project: Project;
  size: number;
  cover?: boolean;
}) {
  const k = size / 1200;
  const Inner = ARTS[project.id];
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: size,
        height: size,
        background: project.paper,
        overflow: 'hidden',
      }}
    >
      <Inner k={k} />
      {cover && (
        <>
          <T
            k={k}
            x={56}
            y={56}
            w={400}
            align="left"
            style={{
              fontFamily: mono,
              fontSize: 26 * k,
              color:
                project.id === 'constellator' || project.id === 'photography'
                  ? '#A8A29E'
                  : '#78716C',
            }}
          >
            MJ—
            {String(
              [
                'stamped',
                'doseg',
                'constellator',
                'photography',
                'cadro',
                'acj',
              ].indexOf(project.id) + 1,
            ).padStart(2, '0')}
          </T>
          <T
            k={k}
            x={744}
            y={1116}
            w={400}
            align="right"
            style={{
              fontFamily: mono,
              fontSize: 26 * k,
              color:
                project.id === 'constellator' || project.id === 'photography'
                  ? '#A8A29E'
                  : '#78716C',
            }}
          >
            {project.year === 'TBC' ? 'mislavjc' : project.year}
          </T>
        </>
      )}
    </div>
  );
}

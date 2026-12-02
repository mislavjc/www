import type { CSSProperties } from 'react';

import { Art } from './art';
import type { Project } from './data';

const mono =
  '"JetBrains Mono", "JetBrains Mono Variable", ui-monospace, monospace';
const sans = '"Archivo", "Archivo Variable", system-ui, sans-serif';

const ring = (inner: number, outer: number) =>
  `radial-gradient(circle closest-side, transparent ${inner}%, #000 ${inner + 0.15}%, #000 ${outer - 0.15}%, transparent ${outer}%)`;

const abs: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  width: '100%',
  height: '100%',
  borderRadius: '50%',
};

export function Disc({
  project,
  size,
  side = 'label',
  style,
  hubShade = false,
}: {
  project: Project;
  size: number;
  side?: 'label' | 'data';
  style?: CSSProperties;
  hubShade?: boolean;
}) {
  const hole: CSSProperties = {
    WebkitMaskImage: ring(12.5, 100),
    maskImage: ring(12.5, 100),
  };
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        ...style,
      }}
    >
      <div
        style={{
          ...abs,
          ...hole,
          filter: `drop-shadow(0 ${size * 0.004}px ${size * 0.006}px rgba(0,0,0,.25))`,
        }}
      >
        {side === 'label' ? (
          <LabelSide project={project} size={size} />
        ) : (
          <DataSide size={size} project={project} />
        )}
      </div>
      {hubShade && (
        <div
          style={{
            ...abs,
            background:
              'radial-gradient(circle closest-side, rgba(0,0,0,.35) 0 12.4%, transparent 12.6%)',
          }}
        />
      )}
    </div>
  );
}

function LabelSide({ project, size }: { project: Project; size: number }) {
  return (
    <>
      <div
        style={{
          ...abs,
          background:
            'radial-gradient(circle closest-side, rgba(214,218,222,.5) 12.5%, rgba(236,238,240,.62) 21.8%, rgba(160,166,172,.75) 22.6%, rgba(236,238,240,.62) 23.6%, rgba(220,224,228,.6) 27.2%, #c9ccd0 27.6%, #f1f2f4 29.4%, #c2c6ca 31%, #c4c7cb 97%, rgba(225,229,233,.55) 97.6%, rgba(205,210,215,.4) 100%)',
        }}
      />
      <div
        style={{
          ...abs,
          overflow: 'hidden',
          WebkitMaskImage: ring(30.6, 97.6),
          maskImage: ring(30.6, 97.6),
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size,
            height: size,
          }}
        >
          <Art project={project} size={size} />
        </div>
      </div>
      <div
        style={{
          ...abs,
          background:
            'linear-gradient(135deg, rgba(255,255,255,.18), rgba(255,255,255,0) 40%, rgba(0,0,0,0) 60%, rgba(0,0,0,.08))',
        }}
      />
    </>
  );
}

function DataSide({ size, project }: { size: number; project: Project }) {
  const code = `MJ\u2009${project.disc.replace(' ', '')}\u2009\u00b7\u20091A`;
  return (
    <>
      <div
        style={{
          ...abs,
          background:
            'radial-gradient(circle closest-side, rgba(205,210,214,.45) 12.5%, rgba(232,235,238,.6) 21.8%, rgba(150,156,162,.8) 22.6%, rgba(232,235,238,.6) 23.6%, rgba(225,228,232,.6) 27.2%, #d9dcdf 27.6%, #f6f7f8 29.4%, #d7d9dc 31.2%, #a7acb2 31.6%, #b4b8bd 60%, #aeb2b7 86%, #c2c6ca 86.4%, #bfc3c8 96.8%, rgba(220,224,228,.6) 97.4%, rgba(200,205,210,.4) 100%)',
        }}
      />
      <div
        style={{
          ...abs,
          WebkitMaskImage: ring(31.6, 96.8),
          maskImage: ring(31.6, 96.8),
          background:
            'conic-gradient(from 210deg, rgba(255,255,255,0) 0deg, rgba(255,214,235,.55) 18deg, rgba(196,226,255,.7) 34deg, rgba(205,255,222,.6) 48deg, rgba(255,246,196,.6) 62deg, rgba(255,255,255,0) 84deg, rgba(255,255,255,0) 180deg, rgba(255,220,238,.5) 198deg, rgba(190,222,255,.65) 214deg, rgba(210,255,226,.55) 228deg, rgba(255,244,200,.55) 242deg, rgba(255,255,255,0) 264deg)',
        }}
      />
      <div
        style={{
          ...abs,
          WebkitMaskImage: ring(29, 96.8),
          maskImage: ring(29, 96.8),
          background:
            'conic-gradient(from 222deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,.75) 6deg, rgba(255,255,255,0) 14deg, rgba(255,255,255,0) 180deg, rgba(255,255,255,.55) 186deg, rgba(255,255,255,0) 194deg)',
        }}
      />
      <div
        style={{
          ...abs,
          background:
            'repeating-radial-gradient(circle closest-side, rgba(0,0,0,.025) 0 0.35%, rgba(255,255,255,.02) 0.35% 0.7%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: size * 0.5 - size * 0.205,
          width: size,
          textAlign: 'center',
          fontFamily: mono,
          fontSize: Math.max(size * 0.018, 3),
          lineHeight: 1,
          color: 'rgba(90,96,104,.75)',
          letterSpacing: '0.04em',
        }}
      >
        {code}
      </div>
    </>
  );
}

export const CASE = { w: 142, h: 125, t: 10.4, insert: 120 };

export function JewelCase({
  project,
  width,
  style,
}: {
  project: Project;
  width: number;
  style?: CSSProperties;
}) {
  const k = width / CASE.w;
  const h = CASE.h * k;
  return (
    <div
      style={{
        position: 'relative',
        width,
        height: h,
        borderRadius: 1.2 * k,
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 1.2 * k,
          background: '#141414',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 18 * k,
          top: 2.5 * k,
          width: CASE.insert * k,
          height: CASE.insert * k,
          overflow: 'hidden',
        }}
      >
        <Art project={project} size={CASE.insert * k} cover />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 8 * k,
          height: h,
          background:
            'linear-gradient(90deg, rgba(255,255,255,.28), rgba(255,255,255,.08) 30%, rgba(0,0,0,.25) 55%, rgba(255,255,255,.18) 80%, rgba(255,255,255,.05))',
          borderRight: `${Math.max(0.6, 0.3 * k)}px solid rgba(255,255,255,.25)`,
        }}
      />
      {[0.12, 0.88].map((p) => (
        <div
          key={p}
          style={{
            position: 'absolute',
            left: 1 * k,
            top: (p * CASE.h - 9) * k,
            width: 6 * k,
            height: 18 * k,
            borderRadius: 1 * k,
            background:
              'linear-gradient(90deg, rgba(255,255,255,.35), rgba(255,255,255,.08))',
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 1.2 * k,
          boxShadow: `inset 0 0 0 ${Math.max(1, 0.5 * k)}px rgba(255,255,255,.45), inset 0 0 0 ${Math.max(2, 1.4 * k)}px rgba(180,190,200,.25), 0 ${1.5 * k}px ${4 * k}px rgba(0,0,0,.25)`,
          background:
            'linear-gradient(118deg, rgba(255,255,255,.0) 0%, rgba(255,255,255,.0) 34%, rgba(255,255,255,.22) 38%, rgba(255,255,255,.05) 46%, rgba(255,255,255,0) 60%, rgba(255,255,255,.08) 78%, rgba(255,255,255,0) 90%)',
        }}
      />
    </div>
  );
}

export function Spine({
  project,
  length,
  index,
  style,
  lift = 0,
}: {
  project: Project;
  length: number;
  index: number;
  style?: CSSProperties;
  lift?: number;
}) {
  const k = length / CASE.h;
  const t = CASE.t * k;
  const strip = 6.6 * k;
  const dark = project.id === 'constellator' || project.id === 'photography';
  return (
    <div style={{ position: 'relative', width: length, height: t, ...style }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 0.8 * k,
          background:
            'linear-gradient(180deg, rgba(235,240,244,.95), rgba(170,180,188,.9) 16%, rgba(40,42,46,.9) 22%, rgba(40,42,46,.9) 78%, rgba(150,160,168,.9) 84%, rgba(215,222,228,.95))',
          boxShadow: `0 ${0.6 * k}px ${1 * k}px rgba(0,0,0,.25)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 3 * k,
          top: (t - strip) / 2,
          width: length - 6 * k,
          height: strip,
          background: project.paper,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `0 ${3 * k}px`,
          boxSizing: 'border-box',
          fontFamily: sans,
          fontSize: strip * 0.6,
          lineHeight: 1,
          color:
            project.ink === '#FFFFFF'
              ? '#1C1917'
              : project.id === 'doseg'
                ? '#1D4ED8'
                : project.ink,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          style={{
            fontWeight: 600,
            letterSpacing: '0.06em',
            fontStretch: '125%',
            fontVariationSettings: '"wdth" 125',
          }}
        >
          {project.name.toUpperCase()}
        </span>
        <span
          style={{
            fontFamily: mono,
            fontSize: strip * 0.5,
            color: dark ? '#A8A29E' : '#78716C',
          }}
        >
          MJ—{String(index + 1).padStart(2, '0')}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 0.8 * k,
          background:
            'linear-gradient(180deg, rgba(255,255,255,.35), rgba(255,255,255,0) 30%, rgba(255,255,255,0) 70%, rgba(255,255,255,.12))',
          transform: `translateY(${lift}px)`,
        }}
      />
    </div>
  );
}

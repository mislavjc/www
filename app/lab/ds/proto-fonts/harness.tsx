'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import localFont from 'next/font/local';

import { type Variant, variants } from './variants';

import './proto.css';

const allo = localFont({
  src: './AlloVariable.woff2',
  weight: '100 900',
  variable: '--ds-allo',
  display: 'swap',
  preload: false,
});

type Tuning = Pick<
  Variant,
  'strong' | 'displayTracking' | 'titleTracking' | 'roundness' | 'displayOpsz'
> & { displayScale: number };

const tuningOf = (variant: Variant): Tuning => ({
  strong: variant.strong,
  displayTracking: variant.displayTracking,
  titleTracking: variant.titleTracking,
  roundness: variant.roundness,
  displayOpsz: variant.displayOpsz,
  displayScale: 1,
});

const subscribeToNothing = () => () => {};

const readUrlIndex = () => {
  const v = Number(new URLSearchParams(window.location.search).get('v'));
  return v >= 1 && v <= variants.length ? v - 1 : 0;
};

const configLine = (variant: Variant, t: Tuning) =>
  [
    'font: ' + variant.name,
    'strong: ' + t.strong,
    'display tracking: ' + t.displayTracking + 'em',
    'title tracking: ' + t.titleTracking + 'em',
    'display scale: ' + t.displayScale,
    variant.family === 'allo' ? 'ROND: ' + t.roundness : null,
    variant.family === 'allo'
      ? 'display opsz: ' + (t.displayOpsz ?? 'auto')
      : null,
    variant.displayFeatures === 'normal'
      ? null
      : 'display features: ' + variant.displayFeatures,
  ]
    .filter(Boolean)
    .join(' · ');

export const FontPrototype = () => {
  const fromUrl = useSyncExternalStore(
    subscribeToNothing,
    readUrlIndex,
    () => 0,
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [tunings, setTunings] = useState<Record<string, Tuning>>({});
  const [copied, setCopied] = useState(false);
  const picker = useRef<HTMLElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const index = picked ?? fromUrl;
  const variant = variants[index];
  const tuning = tunings[variant.id] ?? tuningOf(variant);

  const select = (next: number) => {
    if (next < 0 || next >= variants.length) return;
    setPicked(next);
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(next + 1));
    window.history.replaceState(null, '', url);
  };

  useLayoutEffect(() => {
    const move = () => {
      const el = items.current[index];
      if (!el || !highlight.current) return;
      highlight.current.style.width = el.offsetWidth + 'px';
      highlight.current.style.transform = 'translateX(' + el.offsetLeft + 'px)';
    };
    move();
    window.addEventListener('resize', move);
    return () => window.removeEventListener('resize', move);
  }, [index]);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        picker.current?.setAttribute('data-ready', ''),
      ),
    );
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.ds-root');
    if (!root) return;
    root.classList.add(allo.variable);
    root.dataset.font = variant.id;
    const set = (name: string, value: string) =>
      root.style.setProperty(name, value);
    set(
      '--proto-sans',
      variant.family === 'allo' ? 'var(--ds-allo)' : 'var(--ds-geist)',
    );
    set('--proto-strong', String(tuning.strong));
    set('--proto-display-tracking', tuning.displayTracking + 'em');
    set('--proto-title-tracking', tuning.titleTracking + 'em');
    set('--proto-display-scale', String(tuning.displayScale));
    set(
      '--proto-variation',
      tuning.roundness === null ? 'normal' : '"ROND" ' + tuning.roundness,
    );
    set(
      '--proto-display-variation',
      [
        tuning.roundness === null ? null : '"ROND" ' + tuning.roundness,
        tuning.displayOpsz === null ? null : '"opsz" ' + tuning.displayOpsz,
      ]
        .filter(Boolean)
        .join(', ') || 'normal',
    );
    set('--proto-display-features', variant.displayFeatures);
  }, [variant, tuning]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
        target.isContentEditable
      )
        return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const n = Number.parseInt(event.key, 10);
      if (n >= 1 && n <= variants.length) select(n - 1);
      else if (event.key === 'ArrowRight')
        select((index + 1) % variants.length);
      else if (event.key === 'ArrowLeft')
        select((index - 1 + variants.length) % variants.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const tune = (patch: Partial<Tuning>) =>
    setTunings((current) => ({
      ...current,
      [variant.id]: { ...tuning, ...patch },
    }));

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (value: number) => void,
    shown = String(value),
  ) => (
    <label className="proto-panel-row">
      <span className="proto-panel-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <output className="proto-panel-value">{shown}</output>
    </label>
  );

  const config = configLine(variant, tuning);

  return (
    <>
      <aside className="proto-panel" aria-label="Font tuning">
        <p className="proto-panel-title">
          {variant.name}
          <span>{variant.axis}</span>
        </p>
        {slider('Strong weight', tuning.strong, 400, 800, 10, (strong) =>
          tune({ strong }),
        )}
        {slider(
          'Display tracking',
          tuning.displayTracking,
          -0.08,
          0,
          0.005,
          (displayTracking) => tune({ displayTracking }),
          tuning.displayTracking.toFixed(3) + 'em',
        )}
        {slider(
          'Title tracking',
          tuning.titleTracking,
          -0.06,
          0.01,
          0.005,
          (titleTracking) => tune({ titleTracking }),
          tuning.titleTracking.toFixed(3) + 'em',
        )}
        {slider(
          'Display size',
          tuning.displayScale,
          0.7,
          1.3,
          0.05,
          (displayScale) => tune({ displayScale }),
          '×' + tuning.displayScale.toFixed(2),
        )}
        {variant.family === 'allo' ? (
          <>
            {slider(
              'Roundness',
              tuning.roundness ?? 50,
              0,
              100,
              5,
              (roundness) => tune({ roundness }),
            )}
            {slider(
              'Display opsz',
              tuning.displayOpsz ?? 8,
              8,
              32,
              1,
              (opsz) => tune({ displayOpsz: opsz < 9 ? null : opsz }),
              tuning.displayOpsz === null ? 'auto' : String(tuning.displayOpsz),
            )}
          </>
        ) : null}
        <p className="proto-panel-config">{config}</p>
        <button
          type="button"
          className="proto-panel-copy"
          onClick={() => {
            void navigator.clipboard.writeText(config).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            });
          }}
        >
          {copied ? 'Copied' : 'Copy config'}
        </button>
      </aside>
      <nav
        ref={picker}
        className="proto-picker"
        aria-label="Prototype variants"
      >
        <span
          ref={highlight}
          className="proto-picker-highlight"
          aria-hidden="true"
        />
        {variants.map((item, i) => (
          <button
            key={item.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            type="button"
            className="proto-picker-item"
            data-active={i === index ? '' : undefined}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => select(i)}
          >
            {item.name}
          </button>
        ))}
      </nav>
    </>
  );
};

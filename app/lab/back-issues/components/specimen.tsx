'use client';

import { useEffect, useRef, useState } from 'react';

const STEPS = [
  {
    name: 'Display',
    className: 'bi-display',
    sample: 'Back Issues',
    use: 'Heroes, section heads, big numbers',
  },
  {
    name: 'Title',
    className: 'bi-title',
    sample: 'National Geographic',
    use: 'Run names, reader titles',
  },
  {
    name: 'Body',
    className: 'bi-body',
    sample: 'Scanned magazines from the Internet Archive, run by run.',
    use: 'Wordmark in the nav, prose, issue labels',
  },
  {
    name: 'Label',
    className: 'bi-label',
    sample: '1984–1999 · 182 issues · Washington',
    use: 'Metadata, numbers, navigation',
  },
];

const SPACE = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];

const GREYS = [
  { name: 'Ink', token: '--bi-ink', use: 'Text, rules that carry weight' },
  { name: 'Muted', token: '--bi-muted', use: 'Secondary text, ticks' },
  {
    name: 'Muted on ink',
    token: '--bi-muted-dark',
    use: 'Labels on dark sections, 5.7:1',
  },
  { name: 'Rule', token: '--bi-rule', use: 'Hairlines, progress tracks' },
  { name: 'Surface', token: '--bi-surface', use: 'Tables and cards' },
  { name: 'Paper', token: '--bi-paper', use: 'Page' },
];

const px = (value: string) => Math.round(parseFloat(value) * 10) / 10 + 'px';

/** Reads the live computed values, so the specimen cannot drift from tokens.css. */
const Measure = ({
  target,
}: {
  target: React.RefObject<HTMLElement | null>;
}) => {
  const [text, setText] = useState('');
  useEffect(() => {
    const read = () => {
      if (!target.current) return;
      const style = getComputedStyle(target.current);
      const size = parseFloat(style.fontSize);
      const tracking = parseFloat(style.letterSpacing) / size;
      setText(
        [
          px(style.fontSize),
          'lh ' + px(style.lineHeight),
          'tracking ' + (Math.round(tracking * 1000) / 1000 || 0) + 'em',
          style.fontWeight,
          style.fontFamily.includes('Mono') ? 'Geist Mono' : 'Geist',
        ].join(' · '),
      );
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [target]);
  return <span className="tabular-nums">{text}</span>;
};

const Step = ({ step }: { step: (typeof STEPS)[number] }) => {
  const sample = useRef<HTMLParagraphElement>(null);
  return (
    <li className="grid gap-4 border-b border-(--bi-rule) py-8 md:grid-cols-[12ch_1fr] md:gap-6">
      <span className="bi-label">{step.name}</span>
      <div className="min-w-0">
        <p ref={sample} className={step.className + ' break-words'}>
          {step.sample}
        </p>
        <p className="bi-label mt-4 flex flex-col gap-1 text-(--bi-muted) md:flex-row md:gap-6">
          <Measure target={sample} />
          <span>.{step.className}</span>
          <span>{step.use}</span>
        </p>
      </div>
    </li>
  );
};

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h2 className="bi-label flex justify-between border-b border-(--bi-rule) pb-3">
    {children}
  </h2>
);

export const Specimen = () => (
  <main className="px-6 pt-12 pb-24 md:px-12 md:pt-16 md:pb-32">
    <h1 className="bi-display">Specimen</h1>
    <p className="bi-label mt-6 text-(--bi-muted)">
      Four steps, two weights, one 4px grid, four greys. Defined once in
      tokens.css.
    </p>

    <section className="mt-16 md:mt-24">
      <Heading>
        <span>Type</span>
        <span className="text-(--bi-muted)">
          Geist 400 / 600 · Geist Mono 400
        </span>
      </Heading>
      <ul>
        {STEPS.map((step) => (
          <Step key={step.name} step={step} />
        ))}
      </ul>
    </section>

    <section className="mt-16 md:mt-24">
      <Heading>
        <span>Spacing</span>
        <span className="text-(--bi-muted)">4px grid</span>
      </Heading>
      <ul className="bi-label">
        {SPACE.map((step) => (
          <li
            key={step}
            className="grid grid-cols-[6ch_6ch_1fr] items-center gap-4 border-b border-(--bi-rule) py-3 tabular-nums"
          >
            <span>{step}</span>
            <span className="text-(--bi-muted)">{step * 4}px</span>
            <span
              className="block h-3 bg-(--bi-ink)"
              style={{ width: step * 4 }}
            />
          </li>
        ))}
      </ul>
    </section>

    <section className="mt-16 md:mt-24">
      <Heading>
        <span>Greys</span>
        <span className="text-(--bi-muted)">Cover colours are content</span>
      </Heading>
      <ul className="bi-label">
        {GREYS.map((grey) => (
          <li
            key={grey.token}
            className="grid grid-cols-[48px_10ch_1fr] items-center gap-4 border-b border-(--bi-rule) py-3 md:grid-cols-[48px_16ch_16ch_1fr]"
          >
            <span
              className="block h-12 w-12 border border-(--bi-rule)"
              style={{ background: 'var(' + grey.token + ')' }}
            />
            <span>{grey.name}</span>
            <span className="hidden text-(--bi-muted) md:block">
              {grey.token}
            </span>
            <span className="text-(--bi-muted)">{grey.use}</span>
          </li>
        ))}
      </ul>
    </section>
  </main>
);

'use client';

import { useEffect, useState } from 'react';

import { setVariant, useVariant, type VariantGroup } from '../lib/variants';

import { browses } from './browse';
import { footers } from './footer';
import { heroes } from './hero';
import { navs } from './nav';
import { readers } from './reader/variants';
import { runViews } from './run';

export const groups: VariantGroup[] = [
  { key: 'nav', label: 'Nav', options: navs },
  { key: 'hero', label: 'Hero', options: heroes },
  { key: 'browse', label: 'Browse', options: browses },
  { key: 'run', label: 'Run', options: runViews },
  { key: 'reader', label: 'Reader', options: readers },
  { key: 'footer', label: 'Footer', options: footers },
];

const Row = ({ group }: { group: VariantGroup }) => {
  const current = useVariant(group.key, group.options);
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-14 text-(--bi-muted)">{group.label}</span>
      {Object.entries(group.options).map(([key, option]) => (
        <button
          key={key}
          type="button"
          title={option.label}
          aria-current={current === key}
          className="bi-link"
          onClick={() => setVariant(group.key, key)}
        >
          {key}
        </button>
      ))}
      <span className="hidden truncate text-(--bi-muted) normal-case md:inline">
        {group.options[current]?.label}
      </span>
    </div>
  );
};

export const Switcher = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      const target = event.target as HTMLElement;
      if (
        event.key !== 'v' ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.isContentEditable ||
        target.closest('input, textarea, select')
      )
        return;
      setOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!open)
    return (
      <button
        type="button"
        title="Variants (v)"
        aria-label="Variants (v)"
        aria-expanded={false}
        className="bi-label bi-link fixed bottom-2 right-2 z-[110] flex size-6 items-center justify-center border border-(--bi-rule) bg-(--bi-paper)"
        onClick={() => setOpen(true)}
      >
        v
      </button>
    );
  return (
    <div className="bi-label fixed bottom-2 right-2 z-[110] max-w-[calc(100vw-1rem)] border border-(--bi-rule) bg-(--bi-paper) px-4 py-3">
      <button
        type="button"
        className="bi-link"
        aria-expanded
        onClick={() => setOpen(false)}
      >
        Variants (v) −
      </button>
      <div className="mt-2 flex flex-col gap-1">
        {groups.map((group) => (
          <Row key={group.key} group={group} />
        ))}
      </div>
    </div>
  );
};

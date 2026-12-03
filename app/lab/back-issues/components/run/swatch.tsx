'use client';

import { useState } from 'react';

import { coverUrl, MONTHS, years, type Issue } from '../../lib/data';
import { spineColor } from '../hero/v5';
import { useOpenIssue } from '../reader/context';

import type { RunProps } from '.';
import { RunHeader } from './header';

const Swatch = ({ color, label }: { color: string; label: string }) => (
  <span className="flex items-center gap-2">
    <span
      className="inline-block size-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
      style={{ background: color }}
    />
    <span className="text-neutral-600">{label}</span>
    <span>{color}</span>
  </span>
);

export const SwatchRun = ({ run }: RunProps) => {
  const open = useOpenIssue();
  const [current, setCurrent] = useState(0);
  const issue = run.issues[current];
  const rows = years(run).map((y) => {
    const months: (Issue | null)[] = Array.from({ length: 12 }, () => null);
    for (const item of run.issues) if (item.y === y) months[item.m - 1] = item;
    return { y, months };
  });

  const openCurrent = (from?: DOMRect) =>
    open({ run, issue, from, source: 'cover' });

  return (
    <>
      <RunHeader run={run} />
      <section className="px-6 pt-14 pb-28 md:px-12 md:pt-20">
        <div className="bi-mono flex justify-between border-b border-neutral-200 pb-3">
          <span>Swatch book</span>
          <span className="text-neutral-600 max-sm:hidden">
            One chip per issue · one row per year
          </span>
        </div>
        <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(280px,34%)] md:gap-16">
          <div>
            <div className="bi-mono mb-2 grid grid-cols-[5ch_repeat(12,minmax(0,40px))] gap-1 text-neutral-600 max-md:grid-cols-[3.5ch_repeat(12,minmax(0,1fr))]">
              <span />
              {MONTHS.map((m) => (
                <span key={m} className="truncate">
                  {m.slice(0, 1)}
                  <span className="max-md:hidden">{m.slice(1)}</span>
                </span>
              ))}
            </div>
            {rows.map(({ y, months }, r) => (
              <div
                key={y}
                className="grid grid-cols-[5ch_repeat(12,minmax(0,40px))] items-center gap-1 py-[2px] max-md:grid-cols-[3.5ch_repeat(12,minmax(0,1fr))]"
              >
                <span
                  className={
                    'bi-mono tabular-nums ' +
                    (issue.y === y ? '' : 'text-neutral-600')
                  }
                >
                  <span className="max-md:hidden">{y}</span>
                  <span className="md:hidden">{String(y).slice(2)}</span>
                </span>
                {months.map((item, m) => {
                  if (!item)
                    return (
                      <span
                        key={m}
                        className="h-6 border border-dashed border-neutral-300"
                      />
                    );
                  const index = run.issues.indexOf(item);
                  const on = index === current;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-label={run.name + ', ' + item.label}
                      aria-pressed={on}
                      className="h-6 outline-none [animation:bi-chip_500ms_cubic-bezier(0.2,0.8,0.1,1)_both] focus-visible:ring-2 focus-visible:ring-[#0a0a0a] focus-visible:ring-offset-2 motion-reduce:[animation:none] motion-reduce:!transition-none"
                      style={{
                        background: spineColor(item),
                        animationDelay: r * 24 + m * 6 + 'ms',
                        boxShadow: on
                          ? '0 0 0 2px #fff, 0 0 0 3px #0a0a0a'
                          : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
                        transform: on ? 'scale(1.12)' : undefined,
                        transition: 'transform 200ms, box-shadow 200ms',
                        position: 'relative',
                        zIndex: on ? 1 : undefined,
                      }}
                      onPointerEnter={(event) => {
                        if (event.pointerType === 'mouse') setCurrent(index);
                      }}
                      onFocus={() => setCurrent(index)}
                      onClick={(event) => {
                        if (on)
                          open({
                            run,
                            issue: item,
                            from: event.currentTarget.getBoundingClientRect(),
                            source: 'cover',
                          });
                        else setCurrent(index);
                      }}
                    />
                  );
                })}
              </div>
            ))}
            <style>
              {
                '@keyframes bi-chip{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'
              }
            </style>
          </div>

          <aside className="max-md:sticky max-md:bottom-0 max-md:-mx-6 max-md:border-t max-md:border-neutral-200 max-md:bg-white/95 max-md:px-6 max-md:py-3 max-md:backdrop-blur md:block">
            <div className="md:sticky md:top-8">
              <div className="flex gap-4 md:block">
                <button
                  type="button"
                  aria-label={'Open ' + run.name + ', ' + issue.label}
                  className="block shrink-0 max-md:w-16 md:w-full"
                  onClick={(event) =>
                    openCurrent(
                      event.currentTarget
                        .querySelector('img')!
                        .getBoundingClientRect(),
                    )
                  }
                >
                  <span
                    className="block w-full overflow-hidden bg-[#F3F3F3] md:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.35)]"
                    style={{ aspectRatio: '0.77', background: issue.c }}
                  >
                    {/* oxlint-disable-next-line nextjs/no-img-element */}
                    <img
                      key={issue.id}
                      src={coverUrl(issue.id, 600)}
                      alt=""
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover [animation:bi-fade_260ms_ease-out_both] motion-reduce:[animation:none]"
                    />
                  </span>
                </button>
                <div className="bi-mono flex min-w-0 flex-1 flex-col gap-2 md:mt-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[14px]">{issue.label}</span>
                    <span className="text-neutral-600 tabular-nums">
                      No. {current + 1} / {run.issues.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 max-md:hidden">
                    <Swatch color={spineColor(issue)} label="Chip" />
                    <Swatch color={issue.s} label="Edge" />
                    <Swatch color={issue.c} label="Mean" />
                  </div>
                  <button
                    type="button"
                    className="self-start text-[14px] underline decoration-1 underline-offset-[5px]"
                    onClick={() => openCurrent()}
                  >
                    Open issue
                  </button>
                </div>
              </div>
            </div>
            <style>{'@keyframes bi-fade{from{opacity:0}to{opacity:1}}'}</style>
          </aside>
        </div>
      </section>
    </>
  );
};

'use client';

import { useState } from 'react';
import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, runs, type Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { EASE, useWidth } from './shared';

const Row = ({
  run,
  width,
  open: isOpen,
  closedH,
  openH,
  onOpen,
}: {
  run: Run;
  width: number;
  open: boolean;
  closedH: number;
  openH: number;
  onOpen: () => void;
}) => {
  const openIssue = useOpenIssue();
  const n = run.issues.length;
  const cover = openH * 0.72;
  const gap = 8;
  const k = Math.max(1, Math.min(7, Math.floor((width * 0.8) / (cover + gap))));
  const [center, setCenter] = useState(Math.floor(n / 3));
  const first = Math.min(n - k, Math.max(0, center - Math.floor(k / 2)));
  const spine = (width - k * (cover + gap)) / (n - k);
  const closed = width / n;
  const height = isOpen ? openH : closedH;

  const boxes: { x: number; w: number; face: boolean }[] = [];
  for (let i = 0, x = 0; i < n; i++) {
    const face = isOpen && i >= first && i < first + k;
    const w = isOpen ? (face ? cover : spine) : closed;
    boxes.push({ x: x + (face ? gap / 2 : 0), w: face ? cover : w, face });
    x += face ? cover + gap : w;
  }

  return (
    <div
      className="relative overflow-hidden transition-[height] duration-700 motion-reduce:transition-none"
      style={{ height, transitionTimingFunction: EASE }}
      onPointerEnter={onOpen}
      onPointerMove={(event) => {
        if (!isOpen) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const next = Math.floor(((event.clientX - rect.left) / rect.width) * n);
        if (next !== center) setCenter(next);
      }}
    >
      {run.issues.map((issue, i) => {
        const box = boxes[i];
        return (
          <button
            key={issue.id}
            type="button"
            tabIndex={box.face ? 0 : -1}
            aria-label={run.name + ', ' + issue.label}
            className="absolute left-0 top-0 origin-top-left transition-transform duration-500 will-change-transform motion-reduce:transition-none"
            style={{
              ...atlasStyle(run, i, openH, cover),
              width: cover,
              height: openH,
              transform:
                'translate3d(' +
                box.x +
                'px,0,0) scale(' +
                (box.w + (box.face ? 0 : 0.4)) / cover +
                ',' +
                height / openH +
                ')',
              transitionTimingFunction: EASE,
            }}
            onClick={(event) =>
              openIssue({
                run,
                issue,
                from: event.currentTarget.getBoundingClientRect(),
                source: box.face ? 'cover' : 'spine',
              })
            }
          >
            {box.face ? (
              // oxlint-disable-next-line nextjs/no-img-element
              <img
                src={coverUrl(issue.id, 384)}
                alt=""
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover"
                style={{ animation: 'bi-rack-in 500ms ease-out both' }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
};

export const RackBrowse = () => {
  const [ref, width] = useWidth();
  const [open, setOpen] = useState(0);
  const small = width > 0 && width < 640;
  const closedH = small ? 34 : 52;
  const openH = small ? 220 : 320;
  return (
    <section id="browse" className="px-6 py-24 md:px-12 md:py-32">
      <style>{'@keyframes bi-rack-in{from{opacity:0}to{opacity:1}}'}</style>
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <h2 className="bi-display text-[clamp(44px,7vw,112px)]">
          The whole rack,
          <br />
          <span className="text-neutral-300">one shelf at a time.</span>
        </h2>
        <p className="bi-mono max-w-[38ch] text-neutral-500">
          Six runs, every issue. Hover or tap a shelf to pull it open, move
          along it to turn its covers face out.
        </p>
      </div>
      <div ref={ref} className="mt-12 flex flex-col gap-5 md:mt-16">
        {width
          ? runs.map((run, j) => (
              <div key={run.slug}>
                <div className="bi-mono mb-2 flex justify-between">
                  <button
                    type="button"
                    className="bi-link"
                    aria-current={open === j}
                    onClick={() => setOpen(j)}
                  >
                    {run.name}
                  </button>
                  <span className="flex gap-4 text-neutral-500">
                    <span>
                      {run.from}–{run.to} · {run.issues.length}
                    </span>
                    <Link
                      href={'/lab/back-issues/' + run.slug}
                      className="bi-link text-neutral-900"
                    >
                      Run →
                    </Link>
                  </span>
                </div>
                <Row
                  run={run}
                  width={width}
                  open={open === j}
                  closedH={closedH}
                  openH={openH}
                  onOpen={() => setOpen(j)}
                />
              </div>
            ))
          : null}
      </div>
    </section>
  );
};

'use client';

import { useState } from 'react';
import { spring, useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, runs, type Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { ENTER, useWidth } from './shared';

const SPRING = String(spring(0.4, 0));
const LABEL = 24;
const GAP = 20;

const Row = ({
  run,
  width,
  open: isOpen,
  closedH,
  openH,
  move,
  onOpen,
}: {
  run: Run;
  width: number;
  open: boolean;
  closedH: number;
  openH: number;
  move: string;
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
      className="relative"
      style={{ height }}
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
            className="absolute left-0 top-0 origin-top-left will-change-transform"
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
              transition: move,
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
                style={{ animation: 'bi-rack-in 200ms ' + ENTER + ' both' }}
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
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);
  const [instant, setInstant] = useState(false);
  const small = width > 0 && width < 640;
  const closedH = small ? 34 : 52;
  const openH = small ? 220 : 320;
  const move = reduce || instant ? 'none' : 'transform ' + SPRING;
  const tops = runs.map(
    (_, j) => j * (LABEL + closedH + GAP) + (j > open ? openH - closedH : 0),
  );
  return (
    <section id="browse" className="px-6 py-24 md:px-12 md:py-32">
      <style>{'@keyframes bi-rack-in{from{opacity:0}}'}</style>
      <h2 className="bi-display text-[clamp(44px,7vw,112px)]">
        The whole rack,
        <br />
        <span className="text-neutral-300">one shelf at a time.</span>
      </h2>
      <div
        ref={ref}
        className="relative mt-12 md:mt-16"
        style={{
          height: runs.length * (LABEL + closedH + GAP) - GAP + openH - closedH,
        }}
      >
        {width
          ? runs.map((run, j) => (
              <div
                key={run.slug}
                className="absolute inset-x-0 top-0 will-change-transform"
                style={{
                  transform: 'translate3d(0,' + tops[j] + 'px,0)',
                  transition: move,
                }}
              >
                <div className="bi-mono mb-2 flex h-4 justify-between">
                  <button
                    type="button"
                    className="bi-link"
                    aria-current={open === j}
                    onClick={(event) => {
                      setInstant(event.detail === 0);
                      setOpen(j);
                    }}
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
                  move={move}
                  onOpen={() => {
                    setInstant(false);
                    setOpen(j);
                  }}
                />
              </div>
            ))
          : null}
      </div>
    </section>
  );
};

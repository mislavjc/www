'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { duration, spring } from 'lib/lab/tokens';

const tweens = [
  {
    name: 'press',
    value: duration.press,
    ease: 'ease',
    use: 'Hover, press, colour',
    className: 'duration-(--ds-duration-press) ease-[ease]',
  },
  {
    name: 'move',
    value: duration.move,
    ease: 'move',
    use: 'On-screen moves, nav, sorting',
    className: 'duration-(--ds-duration-move) ease-(--ds-ease-move)',
  },
  {
    name: 'page',
    value: duration.page,
    ease: 'enter',
    use: 'Page-level entrances',
    className: 'duration-(--ds-duration-page) ease-(--ds-ease-enter)',
  },
] as const;

const springs = [
  { name: 'snap', config: spring.snap, use: 'Follows a pointer: scrubbers' },
  { name: 'move', config: spring.move, use: 'Deck swipe, zoom, shared photo' },
  { name: 'slab', config: spring.slab, use: 'Heavy things: wall, magazine' },
] as const;

const Track = ({
  name,
  detail,
  use,
  children,
}: {
  name: string;
  detail: string;
  use: string;
  children: React.ReactNode;
}) => (
  <div className="grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12">
    <div className="ds-label flex flex-wrap gap-x-4">
      <span>{name}</span>
      <span className="text-(--ds-muted)">{detail}</span>
      <span className="normal-case tracking-normal text-(--ds-muted) md:basis-full">
        {use}
      </span>
    </div>
    <div className="relative h-12 rounded-(--ds-radius-object) bg-(--ds-surface)">
      {children}
    </div>
  </div>
);

const Block = () => (
  <span className="block size-12 rounded-(--ds-radius-object) bg-(--ds-ink)" />
);

export const Motion = () => {
  const [on, setOn] = useState(false);
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-baseline justify-between gap-4">
        <p className="ds-body ds-measure text-(--ds-muted)">
          Only transform and opacity move. Everything settles without bounce,
          like a slab, not paper.
        </p>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => setOn((value) => !value)}
          className="ds-label ds-link ds-press -my-3.5 shrink-0 py-3.5"
        >
          {on ? 'Reverse' : 'Play'}
        </button>
      </div>
      {tweens.map((tween) => (
        <Track
          key={tween.name}
          name={'--ds-duration-' + tween.name}
          detail={tween.value * 1000 + 'ms · ' + tween.ease}
          use={tween.use}
        >
          <span
            className={
              'block h-full w-[calc(100%-3rem)] transition-transform motion-reduce:transition-none ' +
              tween.className +
              (on ? ' translate-x-full' : '')
            }
          >
            <Block />
          </span>
        </Track>
      ))}
      <Track
        name="--ds-duration-fade"
        detail={duration.fade * 1000 + 'ms · ease-out'}
        use="Fades, reduced-motion fallback"
      >
        <span
          className={
            'flex h-full items-center px-4 transition-opacity duration-(--ds-duration-fade) ease-out ' +
            (on ? 'opacity-100' : 'opacity-0')
          }
        >
          <span className="ds-label">Mercedes S 500 Long</span>
        </span>
      </Track>
      <Track
        name="--ds-duration-reveal"
        detail={duration.reveal * 1000 + 'ms · enter'}
        use="Masked headline rise, once"
      >
        <span className="flex h-full items-center overflow-hidden px-4">
          <span
            className={
              'ds-label block transition-[translate,opacity] duration-(--ds-duration-reveal) ease-(--ds-ease-enter) motion-reduce:translate-y-0 motion-reduce:duration-(--ds-duration-fade) ' +
              (on ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0')
            }
          >
            Will swap for hardwood firewood
          </span>
        </span>
      </Track>
      {springs.map((item) => (
        <Track
          key={item.name}
          name={'spring.' + item.name}
          detail={item.config.visualDuration + 's · bounce 0'}
          use={item.use}
        >
          <motion.span
            className="block h-full w-[calc(100%-3rem)]"
            initial={false}
            animate={{ x: on ? '100%' : '0%' }}
            transition={reduce ? { duration: 0 } : item.config}
          >
            <Block />
          </motion.span>
        </Track>
      ))}
    </div>
  );
};

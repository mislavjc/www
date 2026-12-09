'use client';

import {
  type ImgHTMLAttributes,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/**
 * An image that fades in over its box's ThumbHash once it has loaded,
 * opacity only. A cached image is shown at once, with no fade. Only the
 * fade in is animated: hiding a not-yet-loaded image is instant, so it
 * never fades out first.
 */
export const FadeImg = ({
  className,
  style,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) => {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<'wait' | 'fade' | 'in'>('wait');
  /** It was hidden while loading, so arriving fades. */
  const [faded, setFaded] = useState(false);
  useLayoutEffect(() => {
    const done = ref.current?.complete ?? false;
    setFaded(!done);
    setState(done ? 'in' : 'fade');
  }, [props.src]);
  return (
    // oxlint-disable-next-line nextjs/no-img-element
    <img
      ref={ref}
      {...props}
      alt={props.alt ?? ''}
      onLoad={() => setState('in')}
      className={className}
      style={{
        ...style,
        opacity: state === 'fade' ? 0 : 1,
        transition:
          state === 'in' && faded
            ? 'opacity var(--ds-duration-fade) ease-out'
            : 'none',
      }}
    />
  );
};

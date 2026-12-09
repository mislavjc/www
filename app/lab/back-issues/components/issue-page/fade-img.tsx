'use client';

import {
  type ImgHTMLAttributes,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/**
 * An image that fades in over its box's ThumbHash once it has loaded,
 * opacity only. A cached image is shown at once, with no fade.
 */
export const FadeImg = ({
  className,
  style,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) => {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<'wait' | 'fade' | 'in'>('wait');
  useLayoutEffect(() => {
    setState(ref.current?.complete ? 'in' : 'fade');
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
          state === 'wait'
            ? undefined
            : 'opacity var(--ds-duration-fade) ease-out',
      }}
    />
  );
};

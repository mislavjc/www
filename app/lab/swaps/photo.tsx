'use client';

import { useState } from 'react';
import { m } from 'motion/react';

import { photoSrc } from './data';

export function Photo({
  slug,
  alt,
  width = 1200,
  eager = false,
  layoutId,
  radius,
}: {
  slug: string;
  alt: string;
  width?: 480 | 1200;
  eager?: boolean;
  layoutId?: string;
  radius?: string;
}) {
  const [gone, setGone] = useState(false);

  return (
    <m.div
      className="sw-photo"
      layoutId={layoutId}
      style={radius ? { borderRadius: radius } : undefined}
      transition={{ type: 'spring', visualDuration: 0.45, bounce: 0 }}
    >
      {gone ? (
        <div className="sw-photo-gone">
          <span className="sw-label">The ad is gone. So is the photo.</span>
        </div>
      ) : (
        // The proxy already resizes and caches; next/image would do it twice.
        // oxlint-disable-next-line nextjs/no-img-element
        <img
          src={photoSrc(slug, width)}
          alt={alt}
          draggable={false}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setGone(true)}
        />
      )}
    </m.div>
  );
}

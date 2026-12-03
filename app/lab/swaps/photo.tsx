'use client';

import { useState } from 'react';

import { photoSrc } from './data';

export function Photo({
  slug,
  alt,
  width = 1200,
  eager = false,
}: {
  slug: string;
  alt: string;
  width?: 480 | 1200;
  eager?: boolean;
}) {
  const [gone, setGone] = useState(false);

  if (gone) {
    return (
      <div className="sw-photo-gone">
        <span className="sw-mono">The ad is gone. So is the photo.</span>
      </div>
    );
  }

  return (
    // The proxy already resizes and caches; next/image would do it twice.
    // oxlint-disable-next-line nextjs/no-img-element
    <img
      className="sw-photo-img"
      src={photoSrc(slug, width)}
      alt={alt}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setGone(true)}
    />
  );
}

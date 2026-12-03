'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';

import { useVariantQuery } from '../lib/variants';

/**
 * Links inside the lab carry the variant choices along, so a combination
 * survives navigation and a shared link, and cross-fade as a route change.
 */
export const LabLink = ({ href, ...props }: ComponentProps<typeof Link>) => {
  const query = useVariantQuery();
  const target = String(href);
  const [path, hash] = target.split('#');
  return (
    <Link
      href={
        target.includes('?') ? target : path + query + (hash ? '#' + hash : '')
      }
      transitionTypes={['bi-page']}
      {...props}
    />
  );
};

'use client';

import { useEffect } from 'react';

import { MorphRoot } from './issue/morph-root';

/**
 * The lab covers the site's own chrome (side navs, footer, skip link) without
 * unmounting it. Make that chrome inert while the lab is up, so Tab and
 * screen readers never land on links hidden underneath. It also carries the
 * Morph's global listeners, since every lab page renders it.
 */
export const SiteInert = () => {
  useEffect(() => {
    const root = document.querySelector('.bi-root');
    const parent = root?.parentElement;
    if (!root || !parent) return;
    const hidden = [...parent.children].filter(
      (el): el is HTMLElement =>
        el !== root &&
        el instanceof HTMLElement &&
        !el.inert &&
        !['SCRIPT', 'NEXT-ROUTE-ANNOUNCER'].includes(el.tagName),
    );
    for (const el of hidden) el.inert = true;
    return () => {
      for (const el of hidden) el.inert = false;
    };
  }, []);
  return <MorphRoot />;
};

import { notFound } from 'next/navigation';

/**
 * Unmatched URLs land here so the 404 renders inside the site's own root
 * layout; with two root layouts (the site and the lab) there is no app-wide
 * not-found to fall back on.
 */
export default function Missing() {
  notFound();
}

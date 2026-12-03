import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { findSwap, swaps } from '../data';
import { Gallery } from '../gallery';

export const dynamicParams = false;

export const generateStaticParams = () =>
  swaps.map((swap) => ({ slug: swap.slug }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const swap = findSwap((await params).slug);
  if (!swap) return {};
  return {
    title: `${swap.item}, for ${swap.ask.toLowerCase()}`,
    description: `${swap.askLine} (${swap.platform}, ${swap.countryName})`,
  };
}

export default async function SwapPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const [{ slug }, { v }] = await Promise.all([params, searchParams]);
  const start = swaps.findIndex((swap) => swap.slug === slug);
  if (start === -1) notFound();
  return <Gallery start={start} variant={v === 'line' ? 'line' : 'fields'} />;
}

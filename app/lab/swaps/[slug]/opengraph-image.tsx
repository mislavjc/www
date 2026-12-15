import { findSwap, swaps } from '../data';
import { shareCard } from '../share-card';

export { size } from '../share-card';
export const contentType = 'image/png';
export const alt = 'A classified ad offering a swap';

export const generateStaticParams = () =>
  swaps.map((swap) => ({ slug: swap.slug }));

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return shareCard(findSwap(slug) ?? swaps[0]);
}

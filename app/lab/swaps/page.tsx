import { Gallery } from './gallery';

export default async function SwapsPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string }>;
}) {
  const { v } = await searchParams;
  return <Gallery start={0} variant={v === 'line' ? 'line' : 'fields'} />;
}

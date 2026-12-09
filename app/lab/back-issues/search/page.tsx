import { redirect } from 'next/navigation';

/** Full-text search is gone; the query searches the wall. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const text = (Array.isArray(q) ? q[0] : q)?.trim();
  redirect('/lab/back-issues' + (text ? '?q=' + encodeURIComponent(text) : ''));
}

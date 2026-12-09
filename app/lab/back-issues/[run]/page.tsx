import { notFound, redirect } from 'next/navigation';

import { getRun, runs } from '../lib/data';

export const generateStaticParams = () =>
  runs.map((run) => ({ run: run.slug }));

/** A run is the shelf filtered to it. */
export default async function Page({
  params,
}: {
  params: Promise<{ run: string }>;
}) {
  const { run: slug } = await params;
  if (!getRun(slug)) notFound();
  redirect('/lab/back-issues?run=' + slug);
}

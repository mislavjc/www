import { notFound } from 'next/navigation';

import { getRun, runs } from '../lib/data';

import { RunPage } from './run-page';

export const generateStaticParams = () =>
  runs.map((run) => ({ run: run.slug }));

export default async function Page({
  params,
}: {
  params: Promise<{ run: string }>;
}) {
  const { run: slug } = await params;
  if (!getRun(slug)) notFound();
  return <RunPage slug={slug} />;
}

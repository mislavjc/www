import { notFound } from 'next/navigation';

import { getRun, runs } from '../../lib/data';

import { IssuePage } from './issue-page';

export const generateStaticParams = () =>
  runs.flatMap((run) =>
    run.issues.map((issue) => ({ run: run.slug, issue: issue.id })),
  );

export default async function Page({
  params,
}: {
  params: Promise<{ run: string; issue: string }>;
}) {
  const { run: slug, issue: raw } = await params;
  const id = decodeURIComponent(raw);
  if (!getRun(slug)?.issues.some((issue) => issue.id === id)) notFound();
  return <IssuePage slug={slug} id={id} />;
}

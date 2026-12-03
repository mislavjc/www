import { notFound } from 'next/navigation';

import { getRun } from '../../lib/data';

import { IssuePage } from './issue-page';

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

import { notFound } from 'next/navigation';

import { IssueModal } from '../../../components/issue/modal';
import { getRun, runs } from '../../../lib/data';

/**
 * A soft navigation to an issue from anywhere in the lab lands here instead
 * of on the issue's full page: the issue opens over the page it was clicked
 * on, which stays mounted underneath.
 */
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
  return <IssueModal slug={slug} id={id} />;
}

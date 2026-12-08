import { notFound } from 'next/navigation';

import { loadIssue } from '../../components/issue-page/load';
import { IssueDetailView } from '../../components/issue-page/view';
import { getRun, runs } from '../../lib/data';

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
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === id);
  if (!run || !issue) notFound();
  return (
    <main className="px-(--ds-gutter)">
      <IssueDetailView run={run} issue={issue} {...loadIssue(id)} mode="page" />
    </main>
  );
}

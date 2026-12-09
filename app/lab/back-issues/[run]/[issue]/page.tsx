import { notFound } from 'next/navigation';

import { runs } from '../../lib/data';

import { IssuePage } from './issue-page';
import { issueMetadata, loadIssue } from './load';

export const generateStaticParams = () =>
  runs.flatMap((run) =>
    run.issues.map((issue) => ({ run: run.slug, issue: issue.id })),
  );

export const generateMetadata = ({
  params,
}: {
  params: Promise<{ run: string; issue: string }>;
}) => issueMetadata(params);

export default async function Page({
  params,
}: {
  params: Promise<{ run: string; issue: string }>;
}) {
  const { run: slug, issue: raw } = await params;
  const id = decodeURIComponent(raw);
  const loaded = loadIssue(slug, id);
  if (!loaded) notFound();
  return (
    <IssuePage
      context={loaded.context}
      detail={loaded.detail}
      names={loaded.names}
    />
  );
}

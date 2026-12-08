import { notFound } from 'next/navigation';

import { runs } from '../../lib/data';

import { IssuePage } from './issue-page';
import { loadIssue } from './load';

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
  const loaded = loadIssue(slug, id);
  if (!loaded) notFound();
  return (
    <IssuePage
      slug={slug}
      id={id}
      detail={loaded.detail}
      people={loaded.people}
    />
  );
}

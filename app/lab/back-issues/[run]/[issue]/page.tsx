import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getRun, runs } from '../../lib/data';

import { IssuePage } from './issue-page';
import { loadIssue } from './load';

export const generateStaticParams = () =>
  runs.flatMap((run) =>
    run.issues.map((issue) => ({ run: run.slug, issue: issue.id })),
  );

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ run: string; issue: string }>;
}): Promise<Metadata> => {
  const { run: slug, issue: raw } = await params;
  const run = getRun(slug);
  const issue = run?.issues.find((item) => item.id === decodeURIComponent(raw));
  return run && issue ? { title: run.name + ', ' + issue.label } : {};
};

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
      names={loaded.names}
    />
  );
}

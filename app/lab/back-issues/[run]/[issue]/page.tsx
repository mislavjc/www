import { notFound } from 'next/navigation';

import { IssuePage } from './issue-page';
import { issueMetadata, loadIssue } from './load';

/** None at build time: each issue renders on its first request and is then cached, so a deployment doesn't carry 1,456 prerendered pages twice. */
export const generateStaticParams = () => [];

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

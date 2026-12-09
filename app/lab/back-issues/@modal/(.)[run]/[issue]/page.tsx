import { notFound } from 'next/navigation';

import { issueMetadata, loadIssue } from '../../../[run]/[issue]/load';
import { IssueModal } from '../../../components/issue/modal';
import { runs } from '../../../lib/data';

/**
 * A soft navigation to an issue from anywhere in the lab lands here instead
 * of on the issue's full page: the issue opens over the page it was clicked
 * on, which stays mounted underneath.
 */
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
    <IssueModal
      context={loaded.context}
      detail={loaded.detail}
      names={loaded.names}
    />
  );
}

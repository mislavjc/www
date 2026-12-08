'use client';

import { useRouter } from 'next/navigation';

import { IssueDetailView } from '../../components/issue-page/view';
import { useIssueKeys } from '../../components/issue/keys';
import { issuePath } from '../../components/issue/paths';
import { getRun } from '../../lib/data';
import type { IssueDetail } from '../../lib/model';

/**
 * An issue opened from its URL: the same issue view, standing alone, with
 * nothing to morph from. Close goes to the run; ←/→ replace the URL.
 */
export const IssuePage = ({
  slug,
  id,
  detail,
  names,
}: {
  slug: string;
  id: string;
  detail: IssueDetail | null;
  names: Record<number, string>;
}) => {
  const run = getRun(slug)!;
  const issue = run.issues.find((item) => item.id === id)!;
  const router = useRouter();
  const close = () => router.push('/lab/back-issues/' + run.slug);

  useIssueKeys(run, issue, {
    close,
    go: (next) => router.replace(issuePath(run, next), { scroll: false }),
  });

  return (
    <div data-bi-issue-page>
      <IssueDetailView
        run={run}
        issue={issue}
        detail={detail}
        names={names}
        mode="page"
        onClose={close}
      />
    </div>
  );
};

'use client';

import { useRouter } from 'next/navigation';

import { IssueDetailView } from '../../components/issue-page/view';
import { useIssueKeys } from '../../components/issue/keys';
import { BASE, issuePath } from '../../components/issue/paths';
import type { IssueDetail } from '../../lib/model';
import type { IssueContext } from '../../lib/read';

/**
 * An issue opened from its URL: the same issue view, standing alone, with
 * nothing to morph from. Close goes to the run's wall; ←/→ replace the URL.
 */
export const IssuePage = ({
  context,
  detail,
  names,
}: {
  context: IssueContext;
  detail: IssueDetail | null;
  names: Record<number, string>;
}) => {
  const { run, prev, next } = context;
  const router = useRouter();
  const close = () => router.push(BASE + '?run=' + run.slug);

  useIssueKeys(prev, next, {
    close,
    go: (to) => router.replace(issuePath(run, to), { scroll: false }),
  });

  return (
    <div data-bi-issue-page>
      <IssueDetailView
        context={context}
        detail={detail}
        names={names}
        mode="page"
        onClose={close}
      />
    </div>
  );
};

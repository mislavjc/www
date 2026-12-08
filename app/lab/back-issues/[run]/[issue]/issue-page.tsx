'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import type { IssuePeople } from '../../components/issue-page/types';
import { IssueDetailView } from '../../components/issue-page/view';
import { useIssueKeys } from '../../components/issue/keys';
import { issuePath } from '../../components/issue/paths';
import { readable } from '../../components/reader/context';
import { ReaderHost, warmReaderLater } from '../../components/reader/host';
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
  people,
}: {
  slug: string;
  id: string;
  detail: IssueDetail | null;
  people: IssuePeople;
}) => {
  const run = getRun(slug)!;
  const issue = run.issues.find((item) => item.id === id)!;
  const router = useRouter();
  const close = () => router.push('/lab/back-issues/' + run.slug);

  useEffect(() => {
    if (readable(issue)) return warmReaderLater(issue);
  }, [issue]);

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
        people={people}
        mode="page"
        onClose={close}
      />
      <ReaderHost />
    </div>
  );
};

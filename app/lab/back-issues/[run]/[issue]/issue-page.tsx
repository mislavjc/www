'use client';

import { addTransitionType, startTransition, useState } from 'react';
import { useRouter } from 'next/navigation';

import { PageTransition } from '../../components/issue/page-transition';
import { issuePath } from '../../components/issue/paths';
import { IssueView } from '../../components/issue/view';
import { getRun } from '../../lib/data';

/**
 * An issue opened from its URL: the same issue page, standing alone. Close
 * goes to the run, since there is no page underneath to go back to.
 */
export const IssuePage = ({ slug, id }: { slug: string; id: string }) => {
  const run = getRun(slug)!;
  const router = useRouter();
  const [issue, setIssue] = useState(() =>
    run.issues.find((item) => item.id === id)!,
  );
  return (
    <>
      <PageTransition />
      <IssueView
        run={run}
        issue={issue}
        onClose={() =>
          router.push('/lab/back-issues/' + run.slug + window.location.search, {
            transitionTypes: ['bi-issue'],
          })
        }
        onSwitch={(next) =>
          startTransition(() => {
            addTransitionType('bi-switch');
            const url = new URL(window.location.href);
            url.pathname = issuePath(run, next);
            url.searchParams.delete('p');
            window.history.replaceState(window.history.state, '', url);
            setIssue(next);
          })
        }
      />
    </>
  );
};

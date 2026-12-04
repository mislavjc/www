'use client';

import { addTransitionType, startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { getRun } from '../../lib/data';

import { morphOnBack, sourceFor } from './morph';
import { issuePath } from './paths';
import { IssueView } from './view';

/**
 * The intercepted issue route: the issue page over the page it was opened
 * from. Closing is Back, which unmounts this slot and plays the morph home;
 * switching issues rewrites the URL in place, so Back still leaves the issue.
 */
export const IssueModal = ({ slug, id }: { slug: string; id: string }) => {
  const run = getRun(slug)!;
  const router = useRouter();
  const [issue, setIssue] = useState(() =>
    run.issues.find((item) => item.id === id)!,
  );
  const [source] = useState(() => sourceFor(id));
  useEffect(morphOnBack, []);
  return (
    <IssueView
      run={run}
      issue={issue}
      source={source}
      onClose={() => router.back()}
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
  );
};

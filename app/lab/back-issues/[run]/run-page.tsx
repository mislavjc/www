'use client';

import { getRun } from '../lib/data';

import { PageTransition } from '../components/issue/page-transition';
import { ReaderProvider } from '../components/reader/provider';
import { Footer, Nav, RunView } from '../components/sections';
import { Switcher } from '../components/switcher';

export const RunPage = ({ slug }: { slug: string }) => {
  const run = getRun(slug)!;
  return (
    <ReaderProvider>
      <PageTransition />
      <Nav current={slug} />
      <main>
        <RunView run={run} />
      </main>
      <Footer />
      <Switcher />
    </ReaderProvider>
  );
};

'use client';

import { useSyncExternalStore } from 'react';

import { subscribe } from './lib/variants';

import { RunsIndex } from './components/browse/runs-index';
import { PageTransition } from './components/issue/page-transition';
import { ReaderProvider } from './components/reader/provider';
import { Browse, Footer, Hero, Nav } from './components/sections';
import { Specimen } from './components/specimen';
import { Switcher } from './components/switcher';

export default function BackIssuesPage() {
  const specimen = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).has('specimen'),
    () => false,
  );
  if (specimen)
    return (
      <>
        <Nav />
        <Specimen />
      </>
    );
  return (
    <ReaderProvider>
      <PageTransition />
      <Nav />
      <main>
        <Hero />
        <Browse />
        <RunsIndex />
      </main>
      <Footer />
      <Switcher />
    </ReaderProvider>
  );
}

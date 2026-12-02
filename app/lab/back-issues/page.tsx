'use client';

import { RunsIndex } from './components/browse/runs-index';
import { ReaderProvider } from './components/reader/provider';
import { Browse, Footer, Hero, Nav } from './components/sections';
import { Switcher } from './components/switcher';

export default function BackIssuesPage() {
  return (
    <ReaderProvider>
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

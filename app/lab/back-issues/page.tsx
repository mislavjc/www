'use client';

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
      </main>
      <Footer />
      <Switcher />
    </ReaderProvider>
  );
}

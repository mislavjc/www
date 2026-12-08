import { Suspense } from 'react';
import type { Metadata } from 'next';

import { Footer } from '../components/footer/footer';
import { SearchPage } from '../components/search/search-page';

export const metadata: Metadata = { title: 'Search · Back Issues (lab)' };

export default function Page() {
  return (
    <div className="px-(--ds-gutter)">
      <main>
        <Suspense fallback={<div className="min-h-dvh" />}>
          <SearchPage />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

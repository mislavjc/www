import { Suspense } from 'react';

import { Home } from './components/browse/home';
import { Footer } from './components/footer/footer';

export default function BackIssuesPage() {
  return (
    <div className="px-(--ds-gutter)">
      <main>
        <Suspense>
          <Home />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

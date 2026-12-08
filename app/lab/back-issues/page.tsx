import { Suspense } from 'react';

import { Home } from './components/browse/home';
import { Footer } from './components/footer/footer';

/**
 * The page prerenders as the landing. A URL with filters would paint that
 * landing and then swap in the results; this hides it until Home has read
 * the URL, and holds the footer below the fold meanwhile. It is HTML, not a
 * React <script>, so a client render never re-creates it.
 */
const PREPAINT =
  "<script>if(/[?&](run|decade|colour|artist|writer|story|read|month|first|shuffle|layout)!?=/.test(location.search)){var s=document.createElement('style');s.id='bi-pending';s.textContent='[data-bi-home]{min-height:100dvh;visibility:hidden}';document.head.appendChild(s)}</script>";

export default function BackIssuesPage() {
  return (
    <div className="px-(--ds-gutter)">
      <div hidden dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      <main data-bi-home>
        <Suspense fallback={<div className="min-h-dvh" />}>
          <Home />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

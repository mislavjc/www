import { ViewTransition } from 'react';

/**
 * Route changes between the home page, a run and an issue play as one
 * crossfade of the viewport (the root snapshot), which costs two textures
 * however long the page is. React only starts a view transition when a
 * boundary enters or exits, so each page carries this empty one.
 */
export const PageTransition = () => (
  <ViewTransition enter="bi-page" exit="bi-page" default="none">
    <span
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 h-px w-px"
    />
  </ViewTransition>
);

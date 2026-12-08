'use client';

/**
 * Legacy wrapper for the pre-v2 index pages: marks the page the issue
 * overlay fades. Delete with them; the v2 layout marks [data-bi-page] itself.
 */
export const ReaderProvider = ({ children }: { children: React.ReactNode }) => (
  <div data-bi-page>{children}</div>
);

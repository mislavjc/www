/**
 * Lock the page's scroll under a full-screen layer (the reader, the IA
 * embed) and give back exactly what was there, so a layer opened over the
 * issue modal (which holds its own lock) leaves it locked on close. The
 * html element keeps scrollbar-gutter: stable, so nothing shifts.
 */
export const lockScroll = () => {
  const root = document.documentElement;
  const before = root.style.getPropertyValue('overflow');
  root.style.setProperty('overflow', 'hidden');
  return () => {
    if (before) root.style.setProperty('overflow', before);
    else root.style.removeProperty('overflow');
  };
};

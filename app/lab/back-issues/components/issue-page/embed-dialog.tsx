'use client';

import { useEffect, useRef, useState } from 'react';

import { coverUrl } from '../../lib/data';
import { embedUrl } from '../../lib/read';

/**
 * archive.org's own reader for every issue the paper reader doesn't open,
 * full screen in a modal dialog. Mounted only when Read is pressed, so the
 * iframe costs nothing until then; the cover and a line stand in until it
 * loads. Esc and Close both close it, and focus goes back to whatever opened
 * it. Esc can't reach the page while focus is inside the iframe, so Close
 * names it.
 */
export default function EmbedDialog({
  id,
  leaf,
  title,
  onClose,
}: {
  id: string;
  leaf?: number;
  title: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const node = dialog.current!;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    node.showModal();
    return () => {
      node.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="fixed inset-0 m-0 flex size-full max-h-none max-w-none flex-col bg-(--ds-paper) p-0 text-(--ds-ink) backdrop:bg-(--ds-paper)"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key !== 'Escape') return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between gap-6 px-(--ds-gutter) py-3">
        <span className="ds-label truncate">{title}</span>
        <button
          type="button"
          onClick={onClose}
          className="ds-body ds-link flex h-10 items-center max-md:h-11 max-md:min-w-11 max-md:justify-end"
        >
          Close (Esc)
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <iframe
          src={embedUrl(id, leaf)}
          title={title + ', archive.org reader'}
          allow="fullscreen"
          allowFullScreen
          onLoad={() => setLoaded(true)}
          className="size-full border-0"
        />
        {loaded ? null : (
          <output className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-(--ds-paper) px-(--ds-gutter)">
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              src={coverUrl(id, 384)}
              alt=""
              className="ds-img max-h-[60%] w-auto max-w-[240px] rounded-(--ds-radius-object) opacity-60"
            />
            <p className="ds-body text-(--ds-muted)">
              Loading pages from the Internet Archive…
            </p>
          </output>
        )}
      </div>
    </dialog>
  );
}

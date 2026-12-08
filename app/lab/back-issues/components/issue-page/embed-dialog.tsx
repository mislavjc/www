'use client';

import { useEffect, useRef } from 'react';

import { embedUrl } from '../../lib/read';

/**
 * archive.org's own reader for every issue the paper reader doesn't open,
 * full screen in a modal dialog. Mounted only when Read is pressed, so the
 * iframe costs nothing until then. Esc and Close both close it, and focus
 * goes back to whatever opened it.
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
          Close
        </button>
      </div>
      <iframe
        src={embedUrl(id, leaf)}
        title={title + ', archive.org reader'}
        allow="fullscreen"
        allowFullScreen
        className="min-h-0 w-full flex-1 border-0"
      />
    </dialog>
  );
}

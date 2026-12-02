'use client';

import { useEffect, useState } from 'react';

import { iaUrl, isReadable, pageUrl } from '../../lib/data';
import { Cover } from '../cover';

import type { OpenRequest } from './context';

export const ReaderHost = ({
  request,
  onClose,
}: {
  request: OpenRequest;
  onClose: () => void;
}) => {
  const { run, issue } = request;
  const readable = isReadable(issue);
  const [leaf, setLeaf] = useState(0);
  const leaves = issue.leaves ?? 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight')
        setLeaf((l) => Math.min(leaves - 1, l + 1));
      if (event.key === 'ArrowLeft') setLeaf((l) => Math.max(0, l - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leaves, onClose]);

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-white">
      <div className="bi-mono flex items-center justify-between px-6 py-5 md:px-12">
        <button type="button" className="bi-link" onClick={onClose}>
          ← {run.name}
        </button>
        <span>{issue.label}</span>
        <a
          className="bi-link"
          href={iaUrl(issue.id)}
          target="_blank"
          rel="noreferrer"
        >
          archive.org ↗
        </a>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        {readable ? (
          // oxlint-disable-next-line nextjs/no-img-element
          <img
            src={pageUrl(issue.id, leaf, 1000)}
            alt={issue.label + ', leaf ' + (leaf + 1)}
            className="h-full w-auto object-contain"
          />
        ) : (
          <Cover
            issue={issue}
            width={600}
            className="h-full w-auto object-contain"
            eager
          />
        )}
      </div>
      {readable ? (
        <div className="bi-mono flex justify-between px-6 py-5 md:px-12">
          <button
            type="button"
            className="bi-link"
            onClick={() => setLeaf((l) => Math.max(0, l - 1))}
          >
            ← Prev
          </button>
          <span>
            {leaf + 1} / {leaves}
          </span>
          <button
            type="button"
            className="bi-link"
            onClick={() => setLeaf((l) => Math.min(leaves - 1, l + 1))}
          >
            Next →
          </button>
        </div>
      ) : null}
    </div>
  );
};

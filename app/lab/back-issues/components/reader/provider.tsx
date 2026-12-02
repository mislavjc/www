'use client';

import { useCallback, useState } from 'react';

import { ReaderContext, type OpenRequest } from './context';
import { ReaderHost } from './host';

export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const [request, setRequest] = useState<OpenRequest | null>(null);
  const open = useCallback(
    (next: OpenRequest) => setRequest((current) => current ?? next),
    [],
  );
  const close = useCallback(() => setRequest(null), []);
  return (
    <ReaderContext value={open}>
      {children}
      {request ? (
        <ReaderHost
          key={request.issue.id}
          request={request}
          onClose={close}
          onSwitch={setRequest}
        />
      ) : null}
    </ReaderContext>
  );
};

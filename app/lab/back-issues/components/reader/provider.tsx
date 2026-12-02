'use client';

import { useState } from 'react';

import { ReaderContext, type OpenRequest } from './context';
import { ReaderHost } from './host';

export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const [request, setRequest] = useState<OpenRequest | null>(null);
  return (
    <ReaderContext value={setRequest}>
      {children}
      {request ? (
        <ReaderHost request={request} onClose={() => setRequest(null)} />
      ) : null}
    </ReaderContext>
  );
};

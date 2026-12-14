import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { projects } from './data';
import { attach, liveSrc, prepareSites, resetLiveUrl, swReady, useMonitorPaint } from './live';
import { site } from './SafariTabs';

const url = projects.find((p) => p.id === 'photography')!.url;

export function Photography({
  onReady,
  onChange,
  src = liveSrc('photography'),
}: {
  onReady?: () => void;
  onChange?: () => void;
  src?: string;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const phone = !!onReady;
  const [state, setState] = useState<'starting' | 'loading' | 'live' | 'failed'>('starting');
  const [doc, setDoc] = useState<Document | null>(null);
  useMonitorPaint(ref, state === 'live' ? doc : null, onChange);
  useLayoutEffect(() => {
    if (src === liveSrc('photography')) resetLiveUrl('photography');
  }, [src]);
  useEffect(() => {
    let cancelled = false;
    void (phone ? prepareSites() : swReady).then((ready) => {
      if (!cancelled) setState((current) => (current === 'starting' && ready ? 'loading' : 'failed'));
    });
    return () => {
      cancelled = true;
    };
  }, [phone]);
  const pending = state === 'starting' || state === 'loading';
  useEffect(() => {
    if (!pending) return;
    const timeout = setTimeout(() => setState('failed'), 12000);
    const timer = setInterval(() => {
      const print = ref.current?.contentDocument?.querySelector<HTMLImageElement>('#canvas button img');
      if (print?.naturalWidth) setState('live');
    }, 80);
    return () => {
      clearTimeout(timeout);
      clearInterval(timer);
    };
  }, [pending]);
  useEffect(() => {
    if (pending) return;
    onReady?.();
  }, [pending, onReady]);
  if (state === 'failed')
    return (
      <div className="gallery-failed">
        <span>Photography couldn’t load here.</span>
        <a href={url} target="_blank" rel="noreferrer">
          Open Photography ↗
        </a>
      </div>
    );
  return (
    <>
      {pending && (
        <output className="gallery-preview pb-loading">
          <span className="sr-only">Loading Photography…</span>
        </output>
      )}
      {state !== 'starting' && (
        <iframe
          ref={ref}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className={phone ? 'pb-live' : 'scr-live'}
          src={src}
          title={site.photography.title}
          inert={pending}
          onLoad={() => {
            if (!attach(ref.current!, 'photography', onChange ?? (() => {}))) setState('failed');
            else setDoc(ref.current!.contentDocument);
          }}
        />
      )}
    </>
  );
}

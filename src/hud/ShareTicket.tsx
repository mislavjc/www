import { ToolbarButton } from '@ui-sdk/react/toolbar';
import { useEffect, useRef, useState } from 'react';
import { absoluteUrl } from '../../lib/site';
import { nav, type Place } from '../nav';
import { shows, ticketPath } from '../tickets/shows';
import { Icon } from '../ui/Icon';

export function ShareTicket({ n, still = false }: { n: number; still?: boolean }) {
  const [copied, setCopied] = useState<Place>();
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const place = nav.get();
    const show = shows[n - 1];
    const url = absoluteUrl(ticketPath(show));
    const data = { url, title: `${show.artist} · ${show.location} · ${show.date}` };
    if (matchMedia('(pointer: coarse)').matches && navigator.share) {
      try {
        if (!navigator.canShare || navigator.canShare(data)) {
          await navigator.share(data);
          return;
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    if (nav.get() !== place) return;
    try {
      await navigator.clipboard.writeText(url);
      if (nav.get() !== place) return;
      clearTimeout(timer.current);
      setCopied(place);
      timer.current = window.setTimeout(() => setCopied(undefined), 1800);
    } catch {
      if (nav.get() === place) window.prompt('Copy ticket link', url);
    }
  };

  const done = copied === nav.get();
  const Button = still ? 'button' : ToolbarButton;
  return (
    <>
      <Button
        type="button"
        className="hb-p ticket-share"
        aria-label={`Share ${shows[n - 1].artist} ticket`}
        onClick={share}
      >
        <Icon name={done ? 'check' : 'share'} size={16} />
        <span aria-hidden="true">{done ? 'Copied' : 'Share'}</span>
      </Button>
      <output className="sr-only">{done ? 'Ticket link copied' : ''}</output>
    </>
  );
}

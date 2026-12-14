import { Component, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { nav, usePlace } from '../nav';
import { room } from '../store';
import { deskTargets } from '../world/state';
import { showLabel } from '../tickets/shows';
import { stepTicket } from '../places';
import { ShareTicket } from '../hud/ShareTicket';

export const breakRoom = () => {
  if (room.get().fallback) return;
  document.documentElement.classList.remove('live');
  document.documentElement.classList.add('broken');
  Object.assign(window, { __ready: false });
  room.set({ fallback: true, targets: Object.values(deskTargets), hover: null });
};

export class RoomBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error(e);
    breakRoom();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function StillRoom() {
  const place = usePlace();
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('room-place'));
    nav.arrived(place);
  }, [place]);
  if (place.at === 'screen') return null;
  return createPortal(
    <nav className="sys still-room" aria-label="Room view" data-desk={place.at === 'desk' || undefined}>
      {place.at === 'shows' && (
        <div className="still-ticket">
          <button type="button" aria-label="Previous ticket" onClick={() => nav.go(stepTicket(place.n, -1), 'replace')}>
            ‹
          </button>
          <output>{showLabel(place.n)}</output>
          <button type="button" aria-label="Next ticket" onClick={() => nav.go(stepTicket(place.n, 1), 'replace')}>
            ›
          </button>
        </div>
      )}
      {place.at === 'shows' && <ShareTicket n={place.n} still />}
      {place.at !== 'desk' && (
        <button type="button" onClick={() => nav.go({ at: 'desk' })}>
          Back to desk
        </button>
      )}
      {(place.at === 'photos' || place.at === 'print') && (
        <button type="button" onClick={() => nav.go(deskTargets.monitor.go)}>
          Gallery
        </button>
      )}
      <button type="button" onClick={() => location.reload()}>
        Retry 3D
      </button>
    </nav>,
    document.getElementById('stage-body')!,
  );
}

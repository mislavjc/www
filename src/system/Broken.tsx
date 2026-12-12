// when the room can't go on (a render error, or the GPU taking the context away): the still stays, the bar goes, and
// one pill offers a reload, the same pill as the 500 page
import { Component, useEffect, useState, type ReactNode } from 'react';

let broken = false;
const subs = new Set<() => void>();
export const breakRoom = () => {
  if (broken) return;
  broken = true;
  document.documentElement.classList.remove('live');
  document.documentElement.classList.add('broken');
  subs.forEach((f) => f());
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

export function BrokenPill() {
  const [on, setOn] = useState(broken);
  useEffect(() => {
    const f = () => setOn(true);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  if (!on) return null;
  return (
    <nav className="sys" aria-label="Way back">
      <output>Something broke</output>
      <button type="button" onClick={() => location.reload()}>
        Reload
      </button>
    </nav>
  );
}

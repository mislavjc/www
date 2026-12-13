import { useCallback, useEffect, useRef, useState } from 'react';
import { usePhoneScreen } from './screen/Screen';
import { RoomBoundary, StillRoom } from './system/Broken';
import { Ui } from './ui/Ui';
import { flip } from './actions';
import { SPREAD_COUNT } from './passport40/spreads';
import { nav, usePlace } from './nav';
import { perf } from './perf';
import { clock } from './engine/clock';
import { engine, mountRoom } from './world/client';
import { room, useRoom } from './store';
import { roomSound } from './roomSound';

function Canvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [local, setLocal] = useState(false);
  useEffect(() => mountRoom(ref.current!, local, () => setLocal(true)), [local]);
  return <canvas key={String(local)} ref={ref} id="c" style={{ display: 'block', width: '100%', height: '100%' }} />;
}

export function App() {
  const place = usePlace();
  const phone = usePhoneScreen();
  const fallback = useRoom((s) => s.fallback);
  const waiting = phone && place.at === 'screen' && place.tab !== 'constellator';
  const [started, setStarted] = useState(!waiting);
  const start = useCallback(() => setStarted(true), []);
  useEffect(() => roomSound.mute, []);
  useEffect(() => {
    if (!waiting) start();
  }, [waiting, start]);
  return (
    <>
      <RoomBoundary>{started && !fallback && <Canvas />}</RoomBoundary>
      {fallback && <StillRoom />}
      <Ui onProjectReady={start} />
    </>
  );
}

Object.assign(window, {
  __room: room,
  __app: {
    go: (path: string) => {
      history.pushState(null, '', path);
      dispatchEvent(new PopStateEvent('popstate', { state: null }));
    },
    nav,
    flip,
    perf,
    clock,
    get moving() {
      return engine?.moving ?? false;
    },
    get room() {
      return room.get();
    },
    counts: { passport: SPREAD_COUNT, binder: 8 },
    get engine() {
      return engine;
    },
  },
});

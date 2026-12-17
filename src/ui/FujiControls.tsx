import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { engine } from '../world/client';
import { room, useRoom } from '../store';
import type { Photo } from '../photos/archive';
import { nav } from '../nav';

const putBack = () => room.set({ sheet: null, lcd: null });

async function playback(photos: Photo[], signal: AbortSignal) {
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08090a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await Promise.all(
    photos.map(async ({ src }, index) => {
      const x = (index % 4) * 288,
        y = Math.floor(index / 4) * 240;
      try {
        const url = new URL(src);
        const response = await fetch(`/__site/photography/__host/${url.host}${url.pathname}`, { signal });
        if (!response.ok) throw new Error('Preview unavailable');
        const image = await createImageBitmap(await response.blob());
        const scale = Math.max(280 / image.width, 232 / image.height);
        const w = 280 / scale,
          h = 232 / scale;
        ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x + 4, y + 4, 280, 232);
        image.close();
      } catch {
        ctx.fillStyle = '#ddd';
        ctx.font = '38px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${index + 1} ↗`, x + 144, y + 130);
      }
    }),
  );
  return createImageBitmap(canvas, { imageOrientation: 'flipY' });
}

export function FujiControls() {
  const bounds = useRoom((s) => s.lcd);
  const camera = useRoom((s) => (s.targets.some((t) => t.id === 'x100') ? engine : null));
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const control = useRef<HTMLButtonElement>(null);
  const pressedHere = useRef(false);
  useEffect(() => {
    const stage = document.getElementById('stage')!;
    const box = stage.getBoundingClientRect();
    if (box.top < -2 || box.bottom > innerHeight + 2) stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    const previous = document.activeElement;
    control.current?.focus({ preventScroll: true });
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') putBack();
    }
    addEventListener('keydown', escape);
    return () => {
      removeEventListener('keydown', escape);
      (previous instanceof HTMLElement && previous.isConnected ? previous : stage).focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    if (!camera) return;
    camera.fuji(true);
    return () => {
      camera.fuji(false);
      room.set({ lcd: null });
    };
  }, [camera]);
  useEffect(() => {
    if (!camera || photos !== null) return;
    const abort = new AbortController();
    const load = async () => {
      const { loadPhotos } = await import('../photos/archive');
      const shots = await loadPhotos();
      if (abort.signal.aborted) return;
      const image = await playback(shots, AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]));
      if (abort.signal.aborted) return image.close();
      camera.display(image);
      setPhotos(shots);
    };
    void load().catch(() => {
      if (!abort.signal.aborted) setPhotos([]);
    });
    return () => abort.abort();
  }, [camera, photos]);
  return (
    <section
      className="fuji"
      aria-label="Fujifilm X100VI"
      onPointerDownCapture={() => {
        pressedHere.current = true;
      }}
      onPointerCancelCapture={() => {
        pressedHere.current = false;
      }}
      onClickCapture={(event) => {
        if (event.detail && !pressedHere.current) {
          event.preventDefault();
          event.stopPropagation();
        }
        pressedHere.current = false;
      }}
    >
      <button type="button" aria-label="Return to the room" tabIndex={-1} className="fuji-away" onClick={putBack} />
      <Toolbar aria-label="Camera controls" className="fuji-tools">
        <ToolbarButton ref={control} aria-label="Put camera back" onClick={putBack}>
          <kbd>Esc</kbd> Put back
        </ToolbarButton>
        <ToolbarButton onClick={() => nav.go({ at: 'photos' })}>Photo binder</ToolbarButton>
      </Toolbar>
      {bounds && (
        <div className="fuji-lcd" style={bounds}>
          {photos === null ? (
            <output>Loading…</output>
          ) : !photos.length ? (
            <button type="button" onClick={() => setPhotos(null)}>
              Retry
            </button>
          ) : (
            photos.map(({ id, href, date }, i) => (
              <a
                key={id}
                aria-label={`Open photograph ${i + 1}, ${date} in a new tab`}
                href={href}
                target="_blank"
                rel="noreferrer"
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { engine } from '../world/client';
import { room, useRoom } from '../store';
import type { Photo } from '../photos/archive';
import { nav } from '../nav';
import { Icon } from './Icon';

const putBack = () => room.set({ sheet: null, lcd: null });

type Frame = Photo & { image: ImageBitmap };

async function loadImage(src: string, signal: AbortSignal) {
  const url = new URL(src);
  const response = await fetch(`/__site/photography/__host/${url.host}${url.pathname}`, { signal });
  if (!response.ok) throw new Error('Preview unavailable');
  return createImageBitmap(await response.blob());
}

function playback(frames: Frame[], selected: number, large?: ImageBitmap) {
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08090a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  if (selected >= 0) {
    const image = large ?? frames[selected].image;
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
    const w = image.width * scale,
      h = image.height * scale;
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  } else {
    frames.forEach(({ image }, index) => {
      const scale = Math.max(280 / image.width, 248 / image.height);
      const w = 280 / scale,
        h = 248 / scale;
      ctx.drawImage(
        image,
        (image.width - w) / 2,
        (image.height - h) / 2,
        w,
        h,
        (index % 4) * 288 + 4,
        Math.floor(index / 4) * 256 + 4,
        280,
        248,
      );
    });
  }
  return createImageBitmap(canvas, { imageOrientation: 'flipY' });
}

export function FujiControls() {
  const [attempt, setAttempt] = useState(0);
  return <Playback key={attempt} retry={() => setAttempt((n) => n + 1)} />;
}

function Playback({ retry }: { retry: () => void }) {
  const bounds = useRoom((s) => s.lcd);
  const camera = useRoom((s) => (s.targets.some((t) => t.id === 'x100') ? engine : null));
  const failed = useRoom((s) => s.fujiError);
  const [photos, setPhotos] = useState<Frame[] | null>(null);
  const [selected, select] = useState(-1);
  const total = photos?.length ?? 0;
  const viewing = selected >= 0;
  const grid = useRef<HTMLDivElement>(null);
  const last = useRef(-1);
  const back = useRef<HTMLButtonElement>(null);
  const start = useRef(0);
  function step(delta: number) {
    select((i) => (i + delta + total) % total);
  }
  const control = useRef<HTMLButtonElement>(null);
  const pressedHere = useRef(false);
  useEffect(() => {
    const stage = document.getElementById('stage')!;
    const box = stage.getBoundingClientRect();
    if (box.top < -2 || box.bottom > innerHeight + 2) stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    const previous = document.activeElement;
    control.current?.focus({ preventScroll: true });
    return () => {
      (previous instanceof HTMLElement && previous.isConnected ? previous : stage).focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (event.key === 'Escape') {
        if (viewing) select(-1);
        else putBack();
      } else if (viewing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        select((i) => (i + (event.key === 'ArrowLeft' ? -1 : 1) + total) % total);
      } else return;
      event.preventDefault();
      event.stopPropagation();
    }
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [viewing, total]);
  useLayoutEffect(() => {
    if (viewing) {
      if (last.current < 0) back.current?.focus({ preventScroll: true });
    } else if (last.current >= 0) {
      grid.current?.querySelectorAll('a')[last.current]?.focus({ preventScroll: true });
    }
    last.current = selected;
  }, [viewing, selected]);
  useLayoutEffect(() => {
    if (!camera) return;
    room.set({ fujiError: false });
    camera.fuji(true);
    return () => {
      camera.fuji(false);
      room.set({ lcd: null });
    };
  }, [camera]);
  useEffect(() => {
    if (!camera) return;
    const abort = new AbortController();
    const images: ImageBitmap[] = [];
    setPhotos(null);
    const load = async () => {
      const { loadPhotos } = await import('../photos/archive');
      const shots = await loadPhotos();
      if (abort.signal.aborted) return;
      const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]);
      const frames = await Promise.all(
        shots.map(async (shot) => {
          const image = await loadImage(shot.src, signal).catch(() =>
            loadImage(shot.src.replace('/480/', '/320/'), signal),
          );
          if (abort.signal.aborted) image.close();
          else images.push(image);
          return { ...shot, image };
        }),
      );
      if (!abort.signal.aborted) setPhotos(frames);
    };
    void load().catch(() => {
      if (!abort.signal.aborted) {
        abort.abort();
        setPhotos([]);
      }
    });
    return () => {
      abort.abort();
      images.forEach((image) => image.close());
    };
  }, [camera]);
  useEffect(() => {
    if (!camera || !photos?.length) return;
    const abort = new AbortController();
    const draw = async () => {
      const image = await playback(photos, selected);
      if (abort.signal.aborted) return image.close();
      camera.display(image);
      if (selected < 0) return;
      const src = photos[selected].src.replace('/480/', '/960/');
      const large = await loadImage(src, abort.signal).catch(() => null);
      if (!large) return;
      try {
        if (abort.signal.aborted) return;
        const detail = await playback(photos, selected, large);
        if (abort.signal.aborted) detail.close();
        else camera.display(detail);
      } finally {
        large.close();
      }
    };
    void draw().catch(() => {
      if (!abort.signal.aborted) room.set({ fujiError: true });
    });
    return () => abort.abort();
  }, [camera, photos, selected]);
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
      <button
        type="button"
        aria-label={viewing ? 'Return to grid' : 'Return to the room'}
        tabIndex={-1}
        className="fuji-away"
        onClick={() => (viewing ? select(-1) : putBack())}
      />
      <Toolbar aria-label="Camera controls" className="fuji-tools">
        <ToolbarButton ref={control} aria-label="Put camera back" onClick={putBack}>
          {!viewing && <kbd>Esc</kbd>} Put back
        </ToolbarButton>
        {failed || (photos && !total) ? (
          <ToolbarButton onClick={retry}>Retry camera</ToolbarButton>
        ) : viewing ? (
          <>
            <ToolbarButton aria-label="Previous photograph" onClick={() => step(-1)}>
              <Icon name="chevron-left" size={18} />
            </ToolbarButton>
            <ToolbarButton ref={back} aria-label="Back to grid" onClick={() => select(-1)}>
              Grid
            </ToolbarButton>
            <output aria-live="polite">
              {selected + 1} / {total}
            </output>
            <ToolbarButton aria-label="Next photograph" onClick={() => step(1)}>
              <Icon name="chevron-right" size={18} />
            </ToolbarButton>
          </>
        ) : !bounds ? (
          <output className="sr-only">Loading…</output>
        ) : (
          <ToolbarButton onClick={() => nav.go({ at: 'photos' })}>Photo binder</ToolbarButton>
        )}
      </Toolbar>
      {bounds && photos && (
        <div ref={grid} className="fuji-lcd" style={bounds}>
          {viewing ? (
            <button
              type="button"
              className="fuji-photo"
              aria-label={`Photograph ${selected + 1} of ${total}, ${photos[selected].date}. Back to grid`}
              onPointerDown={(e) => {
                start.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={(e) => {
                const dx = e.clientX - start.current;
                if (Math.abs(dx) < 30) return;
                pressedHere.current = false;
                step(dx < 0 ? 1 : -1);
              }}
              onClick={() => select(-1)}
            />
          ) : (
            photos.map(({ id, href, date }, i) => (
              <a
                key={id}
                aria-label={`Open photograph ${i + 1}, ${date} on camera`}
                href={href}
                onClick={(event) => {
                  event.preventDefault();
                  select(i);
                }}
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { countryName } from '../photos';
import { frameCount, loadCountryPhotos, loadPhotos, type Photo } from '../photos/archive';
import { room } from '../store';
import { nav } from '../nav';

function Frame({ photo, index }: { photo: Photo; index: number }) {
  const [failed, setFailed] = useState(false);
  const number = String(index + 1).padStart(2, '0');
  return (
    <a
      href={photo.href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open photograph ${number}, ${photo.date} in a new tab`}
    >
      {failed ? (
        <span>Open ↗</span>
      ) : (
        <img src={photo.src} alt="" width={photo.width} height={photo.height} onError={() => setFailed(true)} />
      )}
      <small>{number}</small>
    </a>
  );
}

export default function ContactSheet({ selection }: { selection: string }) {
  const recent = selection === 'recent';
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  useEffect(() => {
    if (photos !== null) return;
    let active = true;
    const request = recent ? loadPhotos() : loadCountryPhotos(selection);
    void request
      .then((next) => {
        if (active) setPhotos(next);
      })
      .catch(() => {
        if (active) setPhotos([]);
      });
    return () => {
      active = false;
    };
  }, [selection, recent, photos]);
  return (
    <Dialog
      defaultOpen
      onOpenChangeComplete={(open) => {
        if (!open) room.set({ sheet: null });
      }}
    >
      <DialogContent className="contact-sheet">
        <header>
          <DialogTitle>{recent ? 'Latest in the gallery' : countryName(selection)}</DialogTitle>
          <DialogClose aria-label="Close contact sheet">×</DialogClose>
        </header>
        <div className="contact-frames" aria-busy={!photos}>
          {Array.from({ length: frameCount(selection) }, (_, i) => {
            const photo = photos?.[i];
            return photo ? <Frame key={photo.id} photo={photo} index={i} /> : <div key={i} />;
          })}
          {photos === null && <output>Loading photographs…</output>}
          {photos?.length === 0 && (
            <output>
              Couldn’t load photographs.{' '}
              <button type="button" onClick={() => setPhotos(null)}>
                Try again
              </button>
            </output>
          )}
        </div>
        <footer>
          <span>Contact sheet</span>
          {recent ? (
            <button type="button" onClick={() => nav.go({ at: 'photos' })}>
              Open photo binder →
            </button>
          ) : (
            <DialogClose>Back to passport</DialogClose>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  );
}

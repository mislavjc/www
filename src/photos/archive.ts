import { photographyContent } from 'lib/site-content';
import { supportsStamp } from './index';
import trails from './trails.json';

export type Photo = {
  id: string;
  src: string;
  href: string;
  date: string;
  width: number;
  height: number;
};

export const frameCount = (selection: string) => (supportsStamp(selection) ? trails[selection].length : 12);

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
type Shot = Pick<Photo, 'id' | 'date' | 'width' | 'height'>;

async function fetchArchive(): Promise<Shot[]> {
  const response = await fetch('/__site/photography/api/photos', { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Gallery unavailable (${response.status})`);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error('Invalid gallery');
  const shots: Shot[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const { id, date, w, h } = row as Record<string, unknown>;
    if (
      typeof id === 'string' &&
      uuid.test(id) &&
      typeof date === 'string' &&
      Number.isFinite(Date.parse(date)) &&
      typeof w === 'number' &&
      Number.isInteger(w) &&
      w > 0 &&
      typeof h === 'number' &&
      Number.isInteger(h) &&
      h > 0
    )
      shots.push({ id, date, width: w, height: h });
  }
  if (!shots.length && rows.length) throw new Error('Invalid gallery');
  return shots;
}

let pending: Promise<Shot[]> | undefined;
function archive() {
  return (pending ??= fetchArchive().finally(() => {
    pending = undefined;
  }));
}

function photo(shot: Shot): Photo {
  return {
    ...shot,
    src: `https://r2.photos.mislavjc.com/variants/grid/webp/480/${shot.id}.webp`,
    href: `${photographyContent.galleryUrl}/photo/${shot.id}`,
  };
}

export async function loadPhotos(): Promise<Photo[]> {
  return (await archive()).slice(0, 12).map(photo);
}

export async function loadCountryPhotos(iso3: string): Promise<Photo[]> {
  if (!supportsStamp(iso3)) return [];
  const shots = await archive();
  const ids = new Set(trails[iso3]);
  return shots
    .filter(({ id }) => ids.has(id))
    .slice(0, 12)
    .map(photo);
}

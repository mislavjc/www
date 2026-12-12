import PHOTOS from './photos.json';
export type Photo = (typeof PHOTOS)[number];
export const PHOTO = (n: number): Photo | undefined => PHOTOS[n - 1];
export const caption = (p: Photo) => (p.place ? `${p.place}, ${p.date}` : p.date);

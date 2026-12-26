import { swaps } from './data';
import { shareCard } from './share-card';

export { size } from './share-card';
export const contentType = 'image/png';
export const alt =
  'Will Swap For: a Mercedes S 500, offered for hardwood firewood';

export default function Image() {
  return shareCard(swaps[0]);
}

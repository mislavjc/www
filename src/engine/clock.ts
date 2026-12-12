import { options } from '../world/protocol';
const fixed = new URLSearchParams(options.search).get('clock') === 'fixed';
let t = 0;
export const clock = {
  fixed,
  now: () => (fixed ? t : performance.now()),
  step(dt = 1000 / 60) {
    t += dt;
  },
};

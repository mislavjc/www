import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
// oxlint-disable-next-line import/no-unassigned-import -- the stylesheet is a side-effect import
import '@ui-sdk/core/layer.css';
// oxlint-disable-next-line import/no-unassigned-import -- the stylesheet is a side-effect import
import './ui.css';
import { App } from './App';
import Hud from './hud/Bar';
import { installKeys } from './hud/keys';
import { Footer } from './foot/Footer';
const root = createRoot(document.getElementById('root')!);
// the caption's static text is replaced in the same task, so it never paints empty
const cap = document.getElementById('caption')!;
flushSync(() => {
  cap.textContent = '';
  root.render(<App />);
});
// the prompt bar and the room's keys: keys from the first paint, the bar once the room is up
installKeys();
{
  const el = document.createElement('div');
  el.id = 'hud';
  document.body.appendChild(el);
  createRoot(el).render(<Hud />);
}
// the footer: rendered over the static fallback (name and Back to top) in the same task
{
  const f = document.querySelector('footer.foot');
  if (f) createRoot(f).render(<Footer />);
}
// the sentence's preview cards: on idle, or at the first sign of intent on the header
let previews = false;
const loadPreviews = () => {
  if (previews) return;
  previews = true;
  void import('./ui/Previews').then((m) => m.mountPreviews());
};
const top = document.getElementById('top');
top?.addEventListener('pointerover', loadPreviews, { once: true });
top?.addEventListener('focusin', loadPreviews, { once: true });
(
  (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback ??
  ((f: () => void) => setTimeout(f, 1500))
)(loadPreviews, { timeout: 3000 });

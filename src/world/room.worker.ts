import { options, type Start, type Output, type Input } from './protocol';

const send = (event: Output) => self.postMessage(event, {});
self.addEventListener(
  'message',
  ({ data: init }: MessageEvent<Start>) => {
    if (
      typeof requestAnimationFrame !== 'function' ||
      typeof Worker === 'undefined' ||
      typeof createImageBitmap !== 'function'
    ) {
      send({ type: 'broken' });
      return;
    }
    options.search = init.search;
    options.reduced = init.reduced;
    const model =
      init.model.endsWith('.bin') && !new URLSearchParams(init.search).has('placeholder')
        ? fetch(init.model)
        : undefined;
    void model?.catch(() => {});
    const queue: Input[] = [];
    let receive = (event: Input): void => {
      queue.push(event);
    };
    self.addEventListener('message', ({ data }: MessageEvent<Input>) => receive(data));
    void import('./World')
      .then(({ start }) => start(init, send, model))
      .then((dispatch) => {
        receive = dispatch;
        queue.forEach((event) => dispatch(event));
      })
      .catch((error: unknown) => {
        console.error(error);
        send({ type: 'broken' });
      });
  },
  { once: true },
);

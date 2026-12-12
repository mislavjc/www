import type { WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { BASE } from './config';

let loader: KTX2Loader | null = null;

export function pageLoader(gl: WebGLRenderer) {
  if (!loader) {
    loader = new KTX2Loader().setTranscoderPath(BASE + 'basis/').setWorkerLimit(2);
    loader.detectSupport(gl);
  }
  return loader;
}

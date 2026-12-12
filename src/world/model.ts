import { ImageBitmapLoader, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export function roomLoader() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (typeof document === 'undefined') {
    loader.register((parser) => {
      if (parser.textureLoader instanceof TextureLoader)
        parser.textureLoader = new ImageBitmapLoader(parser.options.manager);
      return { name: 'RoomWorkerTextures' };
    });
  }
  return loader;
}

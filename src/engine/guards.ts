import * as THREE from 'three';

// glTF scenes arrive as Object3D trees: narrow them by three's own type flags instead of asserting
export const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as { isMesh?: boolean }).isMesh === true;
const isStandard = (m: THREE.Material): m is THREE.MeshStandardMaterial =>
  (m as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial === true;
export const isPhysical = (m: THREE.Material): m is THREE.MeshPhysicalMaterial =>
  (m as { isMeshPhysicalMaterial?: boolean }).isMeshPhysicalMaterial === true;
// a mesh's standard (and physical) materials, whether it holds one material or several
export const standardOf = (o: THREE.Object3D): THREE.MeshStandardMaterial[] =>
  isMesh(o) ? [o.material].flat().filter(isStandard) : [];
export const materialsOf = (o: THREE.Object3D): THREE.Material[] => (isMesh(o) ? [o.material].flat() : []);

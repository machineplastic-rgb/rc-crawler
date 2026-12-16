// SEÑAL ROJA PINTADA (texture paint en Blender, 13-dic; fuente en referencias/prueba-senal). Una malla, una textura, 688 triángulos.
// La de la izquierda es la misma en espejo: comparte la textura. Origen en la base del poste, de cara a +Z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function espejo(g) {
  const m = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  const i = m.index.array;
  for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }      // las caras vuelven a mirar hacia fuera
  return m;
}

let base = null;
try {
  const gltf = await new GLTFLoader().loadAsync(new URL('../modelos/senal_pintada.glb', import.meta.url).href);
  gltf.scene.traverse((o) => { if (o.isMesh && !base) base = { der: o.geometry, izq: espejo(o.geometry), mapa: o.material.map }; });
  base.mapa.anisotropy = 4;
} catch (e) { console.warn('Señal pintada sin cargar:', e.message); }

export const HAY_SENAL_PINTADA = !!base;
export function senalPintada(dir = 1) {
  const m = new THREE.Mesh(dir > 0 ? base.der : base.izq, new THREE.MeshLambertMaterial({ map: base.mapa }));
  m.userData.mapa = base.mapa; m.castShadow = m.receiveShadow = true;
  return m;
}
export function senalPintadaPar() {
  const g = new THREE.Group();
  for (const [dir, x] of [[-1, -1.6], [1, 1.6]]) { const s = senalPintada(dir); s.position.x = x; g.add(s); }
  g.userData = { sitio: { x: 0, z: -3.5, giro: 0.1 }, vista: { dist: 9, alto: 1.3 }, cocheEn: { x: 3.8, z: -1, giro: -2.6 } };
  return g;
}

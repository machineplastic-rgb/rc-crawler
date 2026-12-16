// POSTES ROJOS Y BLANCOS pintados (texture paint en Blender, 14-dic; fuente en referencias/pintura-poste).
// Unos 180 triángulos cada uno. Textura de 1024 en PC y de 512 en móvil, como el cono.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOVIL } from './pintado.js';

const ESCALA = 0.8;      // para que queden a la altura de los postes que ya había
const NOMBRES = ['poste', 'poste_corto', 'poste_alto', 'poste_fino'];
const hechos = {};
await Promise.all(NOMBRES.map(async (n) => {
  try {
    const gltf = await new GLTFLoader().loadAsync(new URL('../modelos/' + n + '_pintado.glb', import.meta.url).href);
    let p = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !p) p = { g: o.geometry.clone().scale(ESCALA, ESCALA, ESCALA).translate(0, -0.08, 0), mapa: o.material.map }; });
    if (MOVIL) {
      const chica = await new THREE.TextureLoader().loadAsync(new URL('../tex/baja/' + n + '.jpg', import.meta.url).href);
      chica.flipY = false; chica.colorSpace = THREE.SRGBColorSpace; chica.wrapS = p.mapa.wrapS; chica.wrapT = p.mapa.wrapT;
      p.mapa = chica;
    }
    p.mapa.anisotropy = 4;
    hechos[n] = p;
  } catch (e) { console.warn('Poste pintado sin cargar:', n, e.message); }
}));

export const HAY_POSTES = NOMBRES.every((n) => hechos[n]);
export function postePintado(n) {
  const { g, mapa } = hechos[n];
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: mapa }));
  m.userData.mapa = mapa; m.castShadow = m.receiveShadow = true;
  m.userData.sitio = { x: 0, z: -4, giro: 0.4 }; m.userData.vista = { dist: 8, alto: 1.3 };
  return m;
}

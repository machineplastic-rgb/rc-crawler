// Mundo del bosque: carga el GLB de «Rustic Autumn Road» (keatura, CC BY 4.0), ya escalado y centrado desde Blender
// (suelo a y = 0, carretera a lo largo de X), y le pone físicas: suelo, barandillas, muros del borde y un tronco por árbol.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchCurvature } from './curvedWorld.js';

export async function loadForest(RAPIER, world, onProgress) {
  const [gltf, data] = await Promise.all([
    new GLTFLoader().loadAsync('./assets/world-forest.glb', (e) => { if (onProgress && e.total) onProgress(e.loaded / e.total); }),
    fetch('./assets/forest-data.json').then((r) => r.json()),
  ]);
  const root = gltf.scene;
  let tris = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    const map = old.map;
    if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; map.needsUpdate = true; }
    // el original es "unlit"; lo pasamos a material con luz para que reciba sombras y se vea como el resto del juego
    o.material = patchCurvature(new THREE.MeshStandardMaterial({ map, flatShading: true, roughness: 1, metalness: 0 }));
    o.frustumCulled = false;
    const tree = o.name === 'Aspens' || o.name === 'Pines';
    o.castShadow = tree || o.name === 'Rails';
    o.receiveShadow = true;
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });

  const I = data.info;
  const half = I.ground[1];                       // el suelo mide 2·half de lado
  // suelo plano (su cara de arriba está en y = 0)
  world.createCollider(RAPIER.ColliderDesc.cuboid(half, 0.5, half).setTranslation(0, -0.5, 0).setFriction(1.2).setRestitution(0));
  // muros invisibles en el borde para no caerse del mundo
  for (const [x, z, hx, hz] of [[half + 1.5, 0, 1.5, half + 3], [-half - 1.5, 0, 1.5, half + 3], [0, half + 1.5, half + 3, 1.5], [0, -half - 1.5, half + 3, 1.5]]) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 12, hz).setTranslation(x, 12, z).setFriction(0.3));
  }
  // barandillas a ambos lados de la carretera (el modelo da su caja envolvente en coordenadas de Blender: z = -y)
  const rb = I.rails, outer = rb[3], thick = 0.32, hy = (rb[5] - rb[4]) / 2, cy = (rb[5] + rb[4]) / 2;
  for (const sgn of [1, -1]) {
    world.createCollider(RAPIER.ColliderDesc.cuboid((rb[1] - rb[0]) / 2, hy, thick).setTranslation((rb[1] + rb[0]) / 2, cy, sgn * (outer - thick)).setFriction(0.3));
  }
  // un tronco por árbol (las copas no chocan: el coche pasa por debajo)
  for (const t of data.trunks) {
    const r = t.k === 'pino' ? 0.4 : 0.3;
    world.createCollider(RAPIER.ColliderDesc.cylinder(3, r).setTranslation(t.x, 3, t.z).setFriction(0.6));
  }
  return {
    root, half, tris: Math.round(tris), trunks: data.trunks.length,
    spawn: { x: -half * 0.75, z: 0, yaw: Math.PI / 2 },   // sobre la carretera, mirando hacia +X
  };
}

// Kit de piezas del bosque de P3POLYGON («Forest», CC BY 4.0), extraído de tu forest.glb con Blender:
// 9 árboles (tronco + pisos de follaje), 5 peñascos, 3 piedras, 3 troncos caídos, 14 matas de hierba y la hoguera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchCurvature } from './curvedWorld.js';

export async function loadKit() {
  const [gltf, info] = await Promise.all([
    new GLTFLoader().loadAsync('./assets/forest-kit.glb'),
    fetch('./assets/forest-kit.json').then((r) => r.json()),
  ]);
  const mesh = {};
  gltf.scene.traverse((o) => { if (o.isMesh) mesh[o.name] = o; });
  const need = (n) => { if (!mesh[n]) throw new Error('Falta la pieza «' + n + '» en forest-kit.glb'); return mesh[n]; };

  const texOf = (name) => need(name).material.map;
  const treeMap = texOf('Tree1_trunk'), rockMap = texOf('Rock1'), leafMap = texOf('Grass1');
  for (const m of [treeMap, rockMap, leafMap]) { m.anisotropy = 4; }
  leafMap.generateMipmaps = false; leafMap.minFilter = THREE.LinearFilter;   // bordes de las hojas nítidos
  const lambert = (map, extra = {}) => patchCurvature(new THREE.MeshLambertMaterial({ map, ...extra }));
  const mats = {
    tree: lambert(treeMap),
    rock: lambert(rockMap),
    leaf: lambert(leafMap, { alphaTest: 0.5, side: THREE.DoubleSide }),
  };

  const geo = (n) => need(n).geometry;
  const trees = info.trees.map((t) => ({
    trunk: geo('Tree' + t.n + '_trunk'),
    tiers: mesh['Tree' + t.n + '_tiers'] ? mesh['Tree' + t.n + '_tiers'].geometry : null,
    altura: t.altura, radio: t.radio_tronco,
  }));
  return {
    info, mats, trees,
    rocks: info.rocks.map((r) => ({ geo: geo('Rock' + r.n), dim: r.dim })),
    stones: info.stones.map((r) => geo('Stone' + r.n)),
    logs: info.logs.map((r) => ({ geo: geo('Log' + r.n), dim: r.dim })),
    grass: info.grass.map((r) => geo('Grass' + r.n)),
    campWood: geo('Camp_wood'), campStones: geo('Camp_stones'),
  };
}

// puntos únicos de una geometría (para el casco convexo de los colliders)
export function uniquePoints(geometry) {
  const p = geometry.attributes.position, seen = new Map(), out = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 400) + ',' + Math.round(p.getY(i) * 400) + ',' + Math.round(p.getZ(i) * 400);
    if (!seen.has(k)) { seen.set(k, 1); out.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); }
  }
  return out;
}

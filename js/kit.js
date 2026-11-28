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
    tiers: mesh['Tree' + t.n + '_tiers'] ? stripBits(mesh['Tree' + t.n + '_tiers'].geometry) : null,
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

// 28-nov (Marcos: «elementos flotando como flores»): los pisos de follaje del bosque original llevan piezas sueltas de 8 triángulos (~0,3 m, color tostado, pegadas al tronco a 0,5-0,8 de altura:
// setas/piñas del modelo). Se veían como flores en el aire (y asomaban sobre el horizonte curvo). Se quitan las componentes conexas pequeñas.
function stripBits(geometry, maxTris = 8, maxSize = 0.8) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, pos = g.attributes.position, n = pos.count / 3;
  const key = (v) => pos.getX(v).toFixed(3) + ',' + pos.getY(v).toFixed(3) + ',' + pos.getZ(v).toFixed(3);
  const par = new Map(), find = (a) => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) par.set(a, b); };
  for (let i = 0; i < n; i++) { const t = [0, 1, 2].map((j) => key(i * 3 + j)); t.forEach((x) => { if (!par.has(x)) par.set(x, x); }); join(t[0], t[1]); join(t[1], t[2]); }
  const comp = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(key(i * 3)), c = comp.get(r) || { tris: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; comp.set(r, c); c.tris.push(i);
    for (let j = 0; j < 3; j++) for (let a = 0; a < 3; a++) { const v = [pos.getX(i * 3 + j), pos.getY(i * 3 + j), pos.getZ(i * 3 + j)][a]; c.min[a] = Math.min(c.min[a], v); c.max[a] = Math.max(c.max[a], v); }
  }
  const keep = [];
  for (const c of comp.values()) if (!(c.tris.length <= maxTris && Math.max(...c.max.map((m, a) => m - c.min[a])) < maxSize)) keep.push(...c.tris);
  if (keep.length === n) return geometry;
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], arr = new a.array.constructor(keep.length * 3 * a.itemSize);
    keep.forEach((t, i) => { for (let j = 0; j < 3 * a.itemSize; j++) arr[i * 3 * a.itemSize + j] = a.array[t * 3 * a.itemSize + j]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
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

// Segundo kit: «Forest Scene» (Dries Deryckere, CC BY 4.0) y «Low Poly Forest» (mikeW, CC BY 4.0), reducidos en Blender
// (copas de ~450 triángulos, texturas a 512 px): 3 árboles, un grupo de abetos, un tronco hueco con setas y hojarasca.
export async function loadKit2() {
  const gltf = await new GLTFLoader().loadAsync('./assets/forest-kit2.glb');
  const mesh = {};
  gltf.scene.traverse((o) => { if (o.isMesh) mesh[o.name] = o; });
  const need = (n) => { if (!mesh[n]) throw new Error('Falta la pieza «' + n + '» en forest-kit2.glb'); return mesh[n]; };
  const lam = (m, extra = {}) => patchCurvature(new THREE.MeshLambertMaterial({ map: m.map, ...extra }));
  const barkMat = lam(need('Arbol1_tronco').material);
  // las copas de «Low Poly Forest» eran naranjas: se tiran hacia el verde oliva del resto del mundo
  const leafMat = lam(need('Arbol1_copa').material, { side: THREE.DoubleSide, color: new THREE.Color(0xb4ffa0) });
  const sceneMat = (n) => lam(need(n).material, { side: THREE.DoubleSide, alphaTest: 0.4 });
  const bb = (g) => { g.computeBoundingBox(); return g.boundingBox; };
  const trees = [1, 2, 3].map((i) => {
    const t = need('Arbol' + i + '_tronco').geometry, c = need('Arbol' + i + '_copa').geometry;
    const top = Math.max(bb(t).max.y, bb(c).max.y), w = Math.max(bb(c).max.x - bb(c).min.x, bb(c).max.z - bb(c).min.z);
    return { trunk: t, crown: c, height: top, width: w };
  });
  return {
    trees, barkMat, leafMat,
    grove: { geo: need('Rincon1').geometry, mat: sceneMat('Rincon1') },
    log: { geo: need('Rincon2').geometry, mat: sceneMat('Rincon2') },
    litter: { geo: need('Rincon5').geometry, mat: sceneMat('Rincon5') },
  };
}

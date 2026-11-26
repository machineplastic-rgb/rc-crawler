// El mundo "real" de RC CRAWLER: el terreno procedural de montañas y ríos (el que se empezó a crear), a tamaño real (320 m),
// vestido con la estética de tu forest.glb: abetos, peñascos, troncos caídos, hierba y una hoguera de campamento.
import * as THREE from 'three';
import { WORLD, mulberry32, createHeightFn, buildGrid, gridHeights, realHeightFn } from './terrainGenerator.js';
import { buildTerrainMesh, buildWater } from './world.js';
import { uniquePoints } from './kit.js';

export const REAL = { K: 4, Kh: 4, size: 320, cell: 2 };

export function buildRealWorld({ RAPIER, world, scene, kit, noise2D, counts = {} }) {
  const { K, Kh, size, cell } = REAL, HALF = size / 2;
  const n = { trees: 190, boulders: 130, stones: 200, logs: 18, grass: 700, ...counts };
  const fn = createHeightFn(noise2D, { riverBank: [1.2, 6.5] });
  const h = realHeightFn(fn.h, K, Kh, 0.4);
  const riverZ = (x) => fn.riverZ(x / K) * K;
  const S = { x: WORLD.start.x * K, z: WORLD.start.z * K, yaw: WORLD.start.yaw };

  // ---- terreno (malla + collider heightfield) y río
  const grid = buildGrid(h, size, cell);
  world.createCollider(RAPIER.ColliderDesc.heightfield(grid.n, grid.n, gridHeights(grid), { x: size, y: 1, z: size }).setFriction(1.2).setRestitution(0));
  scene.add(buildTerrainMesh(grid, Kh));
  const water = buildWater(size, 160);
  scene.add(water.mesh);

  const rng = mulberry32(2027);
  const slopeAt = (x, z) => Math.hypot(h(x + 1.5, z) - h(x - 1.5, z), h(x, z + 1.5) - h(x, z - 1.5)) / 3;
  const dRiver = (x, z) => Math.abs(z - riverZ(x));
  const away = (x, z, px, pz, r) => Math.hypot(x - px, z - pz) > r;
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const matrix = (x, y, z, s, yaw, tilt = 0) => {
    e.set((rng() - 0.5) * tilt, yaw, (rng() - 0.5) * tilt); q.setFromEuler(e);
    return new THREE.Matrix4().compose(v1.set(x, y, z), q, v2.set(s, s, s));
  };
  const instanced = (geo, mat, list, cast = false) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  const hullCollider = (geo, m) => {   // casco convexo de la pieza ya colocada (posición, giro y escala)
    const pts = uniquePoints(geo), out = new Float32Array(pts.length * 3), v = new THREE.Vector3();
    pts.forEach((p, i) => { v.copy(p).applyMatrix4(m); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; });
    const d = RAPIER.ColliderDesc.convexHull(out);
    if (d) { world.createCollider(d.setFriction(1.1).setRestitution(0)); return true; }
    return false;
  };

  // ---- abetos: tronco con collider; las copas se pasan por debajo
  const taken = [];
  const farTree = (x, z, r) => taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > r);
  const perTree = kit.trees.map(() => []);
  let treeCount = 0;
  for (let i = 0; i < 9000 && treeCount < n.trees; i++) {
    const x = (rng() * 2 - 1) * (HALF - 14), z = (rng() * 2 - 1) * (HALF - 14), y = h(x, z);
    if (y < 1.2 || y > 38 || slopeAt(x, z) > 0.5 || dRiver(x, z) < 22 || !away(x, z, S.x, S.z, 26) || !farTree(x, z, 8)) continue;
    const t = Math.floor(rng() * kit.trees.length), s = 1.8 + rng() * 1.1;
    const m = matrix(x, y - 0.25 * s, z, s, rng() * 6.28, 0.04);
    perTree[t].push(m); taken.push([x, z]); treeCount++;
    const rad = Math.max(0.4, kit.trees[t].radio * s * 0.7);
    world.createCollider(RAPIER.ColliderDesc.cylinder(3.5, rad).setTranslation(x, y + 3.5, z).setFriction(0.6));
  }
  kit.trees.forEach((t, i) => { instanced(t.trunk, kit.mats.tree, perTree[i], true); if (t.tiers) instanced(t.tiers, kit.mats.leaf, perTree[i], true); });

  // ---- peñascos trepables (más en la zona rocosa del norte y alrededor de la montaña)
  const perRock = kit.rocks.map(() => []);
  let rockCount = 0, hullFails = 0;
  for (let i = 0; i < 9000 && rockCount < n.boulders; i++) {
    const inGarden = i % 3 !== 0;
    const x = (rng() * 2 - 1) * (HALF - 12), z = inGarden ? -8 * K - rng() * (HALF - 8 * K - 12) : (rng() * 2 - 1) * (HALF - 12), y = h(x, z);
    if (y < 0.4 || y > 45 || dRiver(x, z) < 6 || !away(x, z, S.x, S.z, 18)) continue;
    const t = Math.floor(rng() * kit.rocks.length), s = 1.0 + Math.pow(rng(), 2) * 3.2;
    const m = matrix(x, y - 0.15 * s, z, s, rng() * 6.28, 0.5);
    perRock[t].push(m); rockCount++;
    if (!hullCollider(kit.rocks[t].geo, m)) hullFails++;
  }
  kit.rocks.forEach((r, i) => instanced(r.geo, kit.mats.rock, perRock[i], true));

  // ---- piedras pequeñas y hierba (solo adorno)
  const perStone = kit.stones.map(() => []);
  for (let i = 0, c = 0; i < 6000 && c < n.stones; i++) {
    const x = (rng() * 2 - 1) * (HALF - 8), z = (rng() * 2 - 1) * (HALF - 8), y = h(x, z);
    if (y < 0.3 || y > 40 || slopeAt(x, z) > 0.9 || !away(x, z, S.x, S.z, 6)) continue;
    perStone[Math.floor(rng() * kit.stones.length)].push(matrix(x, y - 0.05, z, 1.0 + rng() * 1.6, rng() * 6.28, 0.6)); c++;
  }
  kit.stones.forEach((g, i) => instanced(g, kit.mats.rock, perStone[i], false));
  const perGrass = kit.grass.map(() => []);
  for (let i = 0, c = 0; i < 12000 && c < n.grass; i++) {
    const x = (rng() * 2 - 1) * (HALF - 8), z = (rng() * 2 - 1) * (HALF - 8), y = h(x, z);
    if (y < 0.8 || y > 34 || slopeAt(x, z) > 0.55 || dRiver(x, z) < 8) continue;
    perGrass[Math.floor(rng() * kit.grass.length)].push(matrix(x, y - 0.05, z, 1.4 + rng() * 1.6, rng() * 6.28, 0.1)); c++;
  }
  kit.grass.forEach((g, i) => instanced(g, kit.mats.leaf, perGrass[i], false));

  // ---- troncos caídos sueltos por el bosque
  const perLog = kit.logs.map(() => []);
  for (let i = 0, c = 0; i < 6000 && c < n.logs; i++) {
    const x = (rng() * 2 - 1) * (HALF - 14), z = (rng() * 2 - 1) * (HALF - 14), y = h(x, z);
    if (y < 1 || y > 30 || slopeAt(x, z) > 0.35 || dRiver(x, z) < 12 || !away(x, z, S.x, S.z, 22)) continue;
    const t = Math.floor(rng() * kit.logs.length), m = matrix(x, y - 0.1, z, 2.0 + rng() * 0.8, rng() * 6.28, 0.05);
    perLog[t].push(m); hullCollider(kit.logs[t].geo, m); c++;
  }
  kit.logs.forEach((l, i) => instanced(l.geo, kit.mats.tree, perLog[i], true));

  // ---- campamento junto a la salida (escena con historia: hoguera, troncos de asiento y piedras)
  const cx = S.x + 16, cz = S.z - 6, cy = h(cx, cz);
  instanced(kit.campWood, kit.mats.tree, [matrix(cx, cy - 0.05, cz, 2.1, 0)], true);
  instanced(kit.campStones, kit.mats.rock, [matrix(cx, cy - 0.05, cz, 2.1, 0)], true);
  world.createCollider(RAPIER.ColliderDesc.cylinder(0.5, 1.5).setTranslation(cx, cy + 0.5, cz).setFriction(0.8));
  for (let k = 0; k < 3; k++) {
    const a = 0.6 + k * 2.1, r = 4.6, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = h(x, z), t = k % kit.logs.length;
    const m = matrix(x, y - 0.05, z, 2.3, -a + Math.PI / 2, 0.03);
    instanced(kit.logs[t].geo, kit.mats.tree, [m], true); hullCollider(kit.logs[t].geo, m);
  }

  return {
    h, riverZ, water, spawn: S, half: HALF, size,
    info: { arboles: treeCount, penascos: rockCount, hullFails, tris: Math.round(grid.n * grid.n * 2) },
  };
}

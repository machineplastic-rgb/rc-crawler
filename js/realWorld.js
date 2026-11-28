// El mundo "real" de RC CRAWLER: el terreno procedural de montañas y ríos (el que se empezó a crear), a tamaño real (320 m),
// vestido con la estética de tu forest.glb: abetos, peñascos, troncos caídos, hierba y una hoguera de campamento.
import * as THREE from 'three';
import { WORLD, mulberry32, createHeightFn, buildGrid, gridHeights, realHeightFn } from './terrainGenerator.js';
import { buildPaintedTerrain, buildWater } from './world.js';
import { uniquePoints } from './kit.js';
import { buildHierba } from './hierba.js';
import { patchCurvature } from './curvedWorld.js';

export const REAL = { K: 4, Kh: 3, size: 320, cell: 2 };

// Caminos (puntos del mundo, en metros) que salen del campamento: uno al oeste, otro al este y uno que los une por el norte.
// Los árboles, rocas y troncos NO se colocan sobre ellos y el terreno se pinta de tierra.
const PATHS = [
  [[32, 64], [0, 72], [-40, 58], [-80, 40], [-112, 12], [-122, -30], [-100, -80], [-60, -112], [-10, -126], [30, -120]],
  [[32, 64], [70, 44], [102, 14], [118, -28], [92, -72], [56, -102], [30, -120]],
];
const PATH_W = 11;   // semiancho libre (m)
function pathDistance(x, z) {
  let best = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

export function buildRealWorld({ RAPIER, world, scene, kit, kit2 = null, noise2D, counts = {} }) {
  const { K, Kh, size, cell } = REAL, HALF = size / 2;
  const qh = new URLSearchParams(location.search).get('hierba');   // ?hierba=0 la quita; ?hierba=N cambia cuántas matas
  const n = { trees: 85, boulders: 60, stones: 180, logs: 16, grass: 0, trees2: 0, hierba: qh !== null && !isNaN(parseInt(qh)) ? parseInt(qh) : (matchMedia('(pointer: coarse)').matches ? 2600 : 5200), ...counts };
  const fn = createHeightFn(noise2D, { riverBank: [1.2, 6.5], rough: 0.4, pool: 0.15, mound: 0.8 });   // suave: pocas ondulaciones, vados poco profundos
  const h = realHeightFn(fn.h, K, Kh, 0.4);
  const riverZ = (x) => fn.riverZ(x / K) * K;
  const S = { x: WORLD.start.x * K, z: WORLD.start.z * K, yaw: WORLD.start.yaw };

  // ---- terreno (malla + collider heightfield) y río
  const grid = buildGrid(h, size, cell);
  world.createCollider(RAPIER.ColliderDesc.heightfield(grid.n, grid.n, gridHeights(grid), { x: size, y: 1, z: size }).setFriction(1.2).setRestitution(0));
  scene.add(buildPaintedTerrain(grid, Kh, { noise: noise2D, dirt: (x, z) => 1 - Math.min(1, Math.max(0, (pathDistance(x, z) - PATH_W * 0.35) / (PATH_W * 0.65))) }));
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
    if (y < 1.2 || y > 38 || slopeAt(x, z) > 0.5 || dRiver(x, z) < 22 || pathDistance(x, z) < PATH_W + 3 || !away(x, z, S.x, S.z, 30) || !farTree(x, z, 10)) continue;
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
    if (y < 0.4 || y > 45 || dRiver(x, z) < 6 || pathDistance(x, z) < PATH_W + 2 || !away(x, z, S.x, S.z, 24)) continue;
    const t = Math.floor(rng() * kit.rocks.length), s = 0.9 + Math.pow(rng(), 2) * 1.8;   // peñascos de 1 a 3,5 m: se pueden rodear o trepar
    const lo = Math.min(y, h(x + 0.8 * s, z), h(x - 0.8 * s, z), h(x, z + 0.8 * s), h(x, z - 0.8 * s));   // en pendiente se hunde hasta el lado de abajo: ninguna roca queda en el aire
    const m = matrix(x, lo - 0.15 * s, z, s, rng() * 6.28, 0.5);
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

  // ---- segundo kit: árboles de copa redonda, grupos de abetos, tronco hueco con setas y hojarasca (mucho más ligeros que los originales)
  let kit2Info = null;
  if (kit2) {
    const pos = (list, tries, test) => { const out = []; for (let i = 0; i < 6000 && out.length < tries; i++) { const x = (rng() * 2 - 1) * (HALF - 14), z = (rng() * 2 - 1) * (HALF - 14), y = h(x, z); if (test(x, y, z)) out.push([x, y, z]); } return out; };
    const free = (x, y, z, minD = 6) => y > 1.0 && y < 30 && slopeAt(x, z) < 0.4 && dRiver(x, z) > 14 && pathDistance(x, z) > PATH_W + 1 && away(x, z, S.x, S.z, 26) && farTree(x, z, minD);
    // árboles de copa redonda, de 8 a 12 m
    const perT = kit2.trees.map(() => []); let nT = 0;
    for (const [x, y, z] of pos(0, n.trees2, (x, y, z) => free(x, y, z, 9))) {   // 28-nov: desactivados (0): el tronco quedaba enterrado 2-3 m y las copas flotaban como astillas verdes
      const t = nT++ % kit2.trees.length, s = (8 + rng() * 4) / kit2.trees[t].height;
      perT[t].push(matrix(x, y - 0.1 * s, z, s, rng() * 6.28, 0.04)); taken.push([x, z]);
      world.createCollider(RAPIER.ColliderDesc.cylinder(3.5, Math.max(0.35, 0.06 * s * 0.9)).setTranslation(x, y + 3.5, z).setFriction(0.6));
    }
    kit2.trees.forEach((t, i) => { instanced(t.trunk, kit2.barkMat, perT[i], true); instanced(t.crown, kit2.leafMat, perT[i], true); });
    // grupos de abetos (el casco convexo de la parte baja hace de obstáculo)
    const groves = []; for (const [x, y, z] of pos(0, 5, (x, y, z) => free(x, y, z, 14))) { const m = matrix(x, y - 0.1, z, 2.6, rng() * 6.28, 0.02); groves.push(m); taken.push([x, z]); hullCollider(kit2.grove.geo, m); }
    instanced(kit2.grove.geo, kit2.grove.mat, groves, true);
    // troncos huecos con setas y hojarasca de adorno
    const logs2 = []; for (const [x, y, z] of pos(0, 7, (x, y, z) => y > 1 && y < 30 && slopeAt(x, z) < 0.3 && dRiver(x, z) > 10 && pathDistance(x, z) > PATH_W - 2 && away(x, z, S.x, S.z, 20))) { const m = matrix(x, y - 0.05, z, 1.5, rng() * 6.28, 0.03); logs2.push(m); hullCollider(kit2.log.geo, m); }
    instanced(kit2.log.geo, kit2.log.mat, logs2, true);
    const lit = []; for (const [x, y, z] of pos(0, 10, (x, y, z) => y > 0.9 && y < 30 && slopeAt(x, z) < 0.5 && dRiver(x, z) > 6)) lit.push(matrix(x, y - 0.02, z, 0.45 + rng() * 0.3, rng() * 6.28, 0.05));   // hojarasca discreta
    instanced(kit2.litter.geo, kit2.litter.mat, lit, false);
    kit2Info = { arboles2: nT, grupos: groves.length, huecos: logs2.length, hojarasca: lit.length };
  }

  // ---- troncos caídos sueltos por el bosque
  const perLog = kit.logs.map(() => []);
  for (let i = 0, c = 0; i < 6000 && c < n.logs; i++) {
    const x = (rng() * 2 - 1) * (HALF - 14), z = (rng() * 2 - 1) * (HALF - 14), y = h(x, z);
    if (y < 1 || y > 30 || slopeAt(x, z) > 0.35 || dRiver(x, z) < 12 || pathDistance(x, z) < PATH_W - 2 || !away(x, z, S.x, S.z, 22)) continue;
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

  // ---- PUENTE DE TABLONES (29-nov, referencia: Over the Hill): cubierta plana de tablones grisáceos de orilla a orilla, sin barandillas, a ~1 m sobre el agua.
  // Cruza el río en x = salida (aquí el río es casi recto a lo largo de x); los extremos se apoyan donde el terreno llega a la altura HB.
  const BX = S.x, BW = 3.4, HB = 1.1, zc = riverZ(BX);
  let zA = zc, zB = zc;
  for (let d = 0; d < 30 && h(BX, zc - d) < HB; d += 0.25) zA = zc - d - 0.25;
  for (let d = 0; d < 30 && h(BX, zc + d) < HB; d += 0.25) zB = zc + d + 0.25;
  const yDeck = HB + 0.04, BL = zB - zA + 1.6, zMid = (zA + zB) / 2;
  {
    const wood = patchCurvature(new THREE.MeshLambertMaterial({ color: 0xffffff })), woodDark = patchCurvature(new THREE.MeshLambertMaterial({ color: 0x6b573f }));
    const NP = Math.floor(BL / 0.34), plank = new THREE.InstancedMesh(new THREE.BoxGeometry(BW, 0.07, 0.3), wood, NP), mm = new THREE.Matrix4(), col = new THREE.Color(), prng = mulberry32(31);
    for (let i = 0; i < NP; i++) {
      const z = zA - 0.8 + 0.17 + i * 0.34, jy = (prng() - 0.5) * 0.04;
      mm.compose(v1.set(BX + (prng() - 0.5) * 0.08, yDeck - 0.035, z), q.setFromEuler(e.set(0, jy, 0)), v2.set(1, 1, 1)); plank.setMatrixAt(i, mm);
      col.setRGB(0.36 + prng() * 0.1, 0.33 + prng() * 0.08, 0.26 + prng() * 0.07); plank.setColorAt(i, col);   // grises y beige, desgastados
    }
    plank.castShadow = true; plank.receiveShadow = true; plank.frustumCulled = false; scene.add(plank);
    for (const sx of [-1.2, 1.2]) {   // dos vigas bajo la cubierta
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, BL), woodDark); beam.position.set(BX + sx, yDeck - 0.07 - 0.14, zMid); beam.castShadow = true; beam.frustumCulled = false; scene.add(beam);
    }
    for (const f of [1 / 3, 2 / 3]) for (const sx of [-1.35, 1.35]) {   // pilotes en el agua (solo adorno)
      const pz = zA + (zB - zA) * f, bed = h(BX + sx, pz), len = yDeck - 0.3 - (bed - 0.3);
      if (len > 0.6) { const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, len, 6), woodDark); pile.position.set(BX + sx, bed - 0.3 + len / 2, pz); pile.castShadow = true; pile.frustumCulled = false; scene.add(pile); }
    }
    world.createCollider(RAPIER.ColliderDesc.cuboid(BW / 2, 0.1, BL / 2).setTranslation(BX, yDeck - 0.1, zMid).setFriction(1.1).setRestitution(0));
  }

  // ---- hierba alta en montículos (no crece en la pista, la salida, el campamento ni el puente)
  const hierba = n.hierba > 0 ? buildHierba(scene, {
    h, rng: mulberry32(4242), noise2D, count: n.hierba, area: HALF - 8,
    ok: (x, z) => pathDistance(x, z) > 5.5 && Math.hypot(x - S.x, z - S.z) > 12 && Math.hypot(x - cx, z - cz) > 8 && !(Math.abs(x - BX) < 4 && z > zA - 4 && z < zB + 4),
  }) : null;

  return {
    h, riverZ, water, spawn: S, half: HALF, size, hierba, puente: { x: BX, zA, zB, y: yDeck, ancho: BW },
    info: { arboles: treeCount, penascos: rockCount, hullFails, tris: Math.round(grid.n * grid.n * 2), ...(kit2Info || {}) },
  };
}

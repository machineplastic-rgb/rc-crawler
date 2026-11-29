// El mundo "real" de RC CRAWLER: el terreno procedural de montañas y ríos, a tamaño real (320 m), con el río, el puente de tablones y el claro de salida.
// 29-nov (Marcos): SIN vegetación, árboles, troncos, piedras ni rocas: otro departamento crea esos assets y se integrarán aquí más adelante.
// Para integrarlos: buildRealWorld devuelve `utils` (colocación con InstancedMesh, colliders de casco convexo, pendiente, distancia al río y a los caminos, zonas libres).
import * as THREE from 'three';
import { WORLD, mulberry32, createHeightFn, buildGrid, gridHeights, realHeightFn } from './terrainGenerator.js';
import { buildPaintedTerrain, buildWater } from './world.js';
import { patchCurvature } from './curvedWorld.js';

export const REAL = { K: 4, Kh: 3, size: 640, cell: 2 };   // 30-nov (Marcos): mundo AL DOBLE (320 -> 640 m por lado); celda de 2 m (el relieve fino lo pondrán las piedrecitas de los assets, no el terreno)   // 30-nov: celda de 2 m -> 1 m para que el relieve a escala del coche (rueda de 0,72 m) se vea y se pise

// Caminos (puntos del mundo, en metros) que salen de la salida: uno al oeste, otro al este y uno que los une por el norte.
// El terreno se pinta de tierra a lo largo de ellos; los assets futuros deben dejarlos libres (pathDistance).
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

// puntos únicos de una geometría (para el casco convexo de los colliders)
export function uniquePoints(geometry) {
  const p = geometry.attributes.position, seen = new Map(), out = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 400) + ',' + Math.round(p.getY(i) * 400) + ',' + Math.round(p.getZ(i) * 400);
    if (!seen.has(k)) { seen.set(k, 1); out.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); }
  }
  return out;
}

export function buildRealWorld({ RAPIER, world, scene, noise2D }) {
  const { K, Kh, size, cell } = REAL, HALF = size / 2;
  const fn = createHeightFn(noise2D, { riverBank: [1.2, 6.5], rough: 0.4, pool: 0.15, mound: 0.8, half: size / K / 2 });   // suave: pocas ondulaciones, vados poco profundos
  const hBase = realHeightFn(fn.h, K, Kh, 0.4);
  const riverZ = (x) => fn.riverZ(x / K) * K;
  const S = { x: WORLD.start.x * K, z: WORLD.start.z * K, yaw: WORLD.start.yaw };

  // ---- RELIEVE A ESCALA DEL COCHE (30-nov, Marcos: «el coche es pequeño, el mundo debería notarse más grande»): el terreno base son lomas suaves de 6-26 m sin nada del tamaño de la rueda.
  // Encima se suman (1) bultos y crestas de 0,2-0,9 m (zonas rocosas por ruido grande: ahí hay que elegir línea), (2) cuatro colinas empinadas de 4,5-6,5 m con laderas de 35-45° para trepar,
  // (3) pozas más hondas en el río con piedras en el lecho (vados difíciles y vados fáciles). Se respetan el claro de salida, el puente y los caminos (suavizados, no borrados).
  const rz0 = (x) => riverZ(x);
  // COLINAS (30-nov, Marcos: «muchas más colinas, más sensación de mundo redondo»): una colina por celda de 40 m (posición, altura 2,2-6,5 m y anchura 4-9 m al azar pero fijos), suma de las 3x3 celdas vecinas.
  // Las más altas y estrechas dan laderas de 35-45° para trepar; las bajas y anchas, lomas suaves. Alrededor del río (cauce) se calman para que el vado sea legible.
  const CEL = 40, hh1 = (ix, iz, k) => { let n = (ix * 374761393 + iz * 668265263 + k * 1274126177) | 0; n = (n ^ (n >>> 13)) * 1103515245 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const smoothS = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function colinas(x, z) {
    const cx = Math.floor(x / CEL), cz = Math.floor(z / CEL); let y = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const ix = cx + a, iz = cz + b;
      if (hh1(ix, iz, 5) < 0.12) continue;   // alguna celda sin colina: claros llanos
      const px = (ix + 0.15 + 0.7 * hh1(ix, iz, 1)) * CEL, pz = (iz + 0.15 + 0.7 * hh1(ix, iz, 2)) * CEL, alt = 2.2 + 4.3 * Math.pow(hh1(ix, iz, 3), 1.3), sg = 4 + 5 * hh1(ix, iz, 4);
      const ex = x - px, ez = z - pz; y += alt * Math.exp(-(ex * ex + ez * ez) / (2 * sg * sg));
    }
    // las colinas altas se escalonan en terrazas de roca (mesetas con cantiles, como las cascadas de la referencia); las bajas siguen siendo lomas suaves
    const kT = smoothS(2.6, 4.6, y), f = y / 1.7, fl = Math.floor(f), terr = (fl + smoothS(0.55, 0.92, f - fl)) * 1.7;
    return y * (1 - kT) + terr * kT;
  }
  function relieve(x, z) {
    const rz = riverZ(x), d = Math.abs(z - rz);
    // zonas libres: salida y puente (nada de relieve), caminos suaves, y los bordes (muros de montaña)
    const dSalida = Math.hypot(x - S.x, z - S.z), dPuente = Math.max(Math.abs(x - S.x) - 9, 0) + Math.max(d - 20, 0);
    let libre = smoothS(10, 26, dSalida) * smoothS(0, 7, dPuente);
    libre *= 0.3 + 0.7 * smoothS(2, 9, pathDistance(x, z));
    libre *= 1 - smoothS(0.62, 0.76, Math.max(Math.abs(x), Math.abs(z)) / HALF);
    if (libre <= 0.001) return 0;
    // crestas y bultos: SOLO unos pocos (los pondrán las piedrecitas): zonas rocosas pequeñas y bajas
    const zon = (noise2D(x * 0.012 + 80, z * 0.012 - 40) + 1) / 2, rocoso = smoothS(0.62, 0.8, zon);
    const r1 = 1 - Math.abs(noise2D(x * 0.11, z * 0.11 + 5)), r2 = 1 - Math.abs(noise2D(x * 0.23 + 9, z * 0.23));
    let y = noise2D(x * 0.35, z * 0.35) * 0.05 + rocoso * (0.38 * r1 * r1 * r1 + 0.14 * r2 * r2 * r2);
    y *= smoothS(5, 13, d);
    y += colinas(x, z) * smoothS(12, 30, d);   // colinas: fuera del corredor del río
    // río: lecho y pozas CRUZABLES con la marcha 1 (30-nov, Marcos); piedras del lecho bajas
    const cauce = 1 - smoothS(3, 9, d);
    if (cauce > 0) {
      const poza = smoothS(0.2, 0.7, noise2D(x * 0.05 + 3, 17));
      y += -0.22 * cauce - 0.22 * poza * (1 - smoothS(0, 5.5, d)) + 0.16 * Math.pow(r2, 4) * (1 - poza) * cauce;
    }
    return y * libre;
  }
  const h = (x, z) => hBase(x, z) + relieve(x, z);

  // ---- terreno (malla + collider heightfield) y río
  const grid = buildGrid(h, size, cell);
  world.createCollider(RAPIER.ColliderDesc.heightfield(grid.n, grid.n, gridHeights(grid), { x: size, y: 1, z: size }).setFriction(1.2).setRestitution(0));
  scene.add(buildPaintedTerrain(grid, Kh, { noise: noise2D, dirt: (x, z) => 1 - Math.min(1, Math.max(0, (pathDistance(x, z) - PATH_W * 0.35) / (PATH_W * 0.65))) }));
  const water = buildWater(size, 160, { h });
  scene.add(water.mesh);

  // ---- utilidades para colocar assets (los del otro departamento) sin tocar el resto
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

  return {
    h, riverZ, water, spawn: S, half: HALF, size, hierba: null, puente: { x: BX, zA, zB, y: yDeck, ancho: BW },
    utils: { rng, slopeAt, dRiver, away, matrix, instanced, hullCollider, pathDistance, PATH_W, PATHS, K, Kh },
    info: { arboles: 0, penascos: 0, hullFails: 0, tris: Math.round(grid.n * grid.n * 2) },
  };
}

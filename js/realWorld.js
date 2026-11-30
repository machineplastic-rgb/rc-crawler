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
let PATHS_ACT = PATHS;   // caminos activos (los del mapa de datos si se carga)
function pathDistance(x, z) {
  let best = 1e9;
  for (const p of PATHS_ACT) for (let i = 0; i < p.length - 1; i++) {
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

// Parte la malla visible del terreno en zonas de 40 m (cada una con su propio índice sobre los MISMOS vértices) para dibujar solo las cercanas (zonas.js). La colisión no cambia.
function partirTerreno(mesh, grid, size, zonas) {
  const { n, vertices, indices } = grid, V = n + 1, ch = zonas.chunk, nC = Math.ceil(size / ch), cell = size / n, listas = new Map(), hmax = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    const v = indices[t], i = v % V, j = (v - i) / V, ci = Math.min(nC - 1, Math.floor(i * cell / ch)), cj = Math.min(nC - 1, Math.floor(j * cell / ch)), k = cj * nC + ci;
    let L = listas.get(k); if (!L) { L = []; listas.set(k, L); hmax.set(k, -1e9); }
    L.push(indices[t], indices[t + 1], indices[t + 2]);
    for (let q = 0; q < 3; q++) { const y = vertices[indices[t + q] * 3 + 1]; if (y > hmax.get(k)) hmax.set(k, y); }
  }
  const grupo = new THREE.Group();
  for (const [k, L] of listas) {
    const g = new THREE.BufferGeometry(); for (const nombre of Object.keys(mesh.geometry.attributes)) g.setAttribute(nombre, mesh.geometry.attributes[nombre]);
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(L), 1));
    const m = new THREE.Mesh(g, mesh.material); m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
    const ci = k % nC, cj = (k - ci) / nC; zonas.add(m, -size / 2 + (ci + 0.5) * ch, -size / 2 + (cj + 0.5) * ch, ch * 0.71 + 2, hmax.get(k));
  }
  return grupo;
}

export function buildRealWorld({ RAPIER, world, scene, noise2D, datos = null, zonas = null }) {   // datos = { H: Float32Array 321x321, meta } del mapa diseñado (30-nov); sin datos usa el terreno por funciones
  const { K, Kh, size, cell } = REAL, HALF = size / 2;
  const fn = createHeightFn(noise2D, { riverBank: [1.2, 6.5], rough: 0.4, pool: 0.15, mound: 0.8, half: size / K / 2 });   // suave: pocas ondulaciones, vados poco profundos
  const hBase = realHeightFn(fn.h, K, Kh, 0.4);
  PATHS_ACT = datos ? datos.meta.caminos : PATHS;
  const riverZ = datos ? ((x) => datos.meta.puente.z) : ((x) => fn.riverZ(x / K) * K);
  const S = datos ? { x: datos.meta.start.x, z: datos.meta.start.z, yaw: datos.meta.start.yaw } : { x: WORLD.start.x * K, z: WORLD.start.z * K, yaw: WORLD.start.yaw };
  // altura del mapa diseñado: interpolación bilineal de la malla de 2 m (en los nodos coincide exactamente con el collider)
  const hData = datos ? (() => { const { H, meta } = datos, V = meta.V, cs = meta.cell, hf = size / 2; return (x, z) => { const fx = (x + hf) / cs, fz = (z + hf) / cs; let i = Math.floor(fx), j = Math.floor(fz); i = Math.max(0, Math.min(V - 2, i)); j = Math.max(0, Math.min(V - 2, j)); const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j)); const a = H[j * V + i], b = H[j * V + i + 1], c = H[(j + 1) * V + i], d = H[(j + 1) * V + i + 1]; return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz; }; })() : null;
  const dRiosD = datos ? ((x, z) => { let best = 1e9; for (const L of Object.values(datos.meta.rios)) for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0; best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz))); } return best; }) : null;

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
  const h = hData || ((x, z) => hBase(x, z) + relieve(x, z));

  // ---- terreno (malla + collider heightfield) y río
  const grid = buildGrid(h, size, cell);
  world.createCollider(RAPIER.ColliderDesc.heightfield(grid.n, grid.n, gridHeights(grid), { x: size, y: 1, z: size }).setFriction(1.2).setRestitution(0));
  const terrenoMesh = buildPaintedTerrain(grid, Kh, { noise: noise2D, dirt: (x, z) => 1 - Math.min(1, Math.max(0, (pathDistance(x, z) - PATH_W * 0.35) / (PATH_W * 0.65))) });
  scene.add(zonas ? partirTerreno(terrenoMesh, grid, size, zonas) : terrenoMesh);
  const water = buildWater(size, 160, { h, zonas });
  scene.add(water.mesh);

  // ---- utilidades para colocar assets (los del otro departamento) sin tocar el resto
  const rng = mulberry32(2027);
  const slopeAt = (x, z) => Math.hypot(h(x + 1.5, z) - h(x - 1.5, z), h(x, z + 1.5) - h(x, z - 1.5)) / 3;
  const dRiver = dRiosD || ((x, z) => Math.abs(z - riverZ(x)));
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
    if (d) return world.createCollider(d.setFriction(1.1).setRestitution(0));   // devuelve el collider (se puede quitar con removeCollider)
    return null;
  };
  const removeCollider = (c) => { try { world.removeCollider(c, true); } catch (err) { /* ya quitado */ } };

  // ---- PUENTE DE TABLONES (29-nov, referencia: Over the Hill): cubierta plana de tablones grisáceos de orilla a orilla, sin barandillas, a ~1 m sobre el agua.
  // Cruza el río en x = salida (aquí el río es casi recto a lo largo de x); los extremos se apoyan donde el terreno llega a la altura HB.
  const BX = datos ? datos.meta.puente.x : S.x, BW = 3.4, HB = 1.1, zc = riverZ(BX);
  let zA = zc, zB = zc;
  if (datos) { zA = zc - 14; zB = zc + 14; }   // mapa diseñado: el puente cruza el valle de orilla a orilla (accesos llanos a 1,0 m)
  else {
  for (let d = 0; d < 30 && h(BX, zc - d) < HB; d += 0.25) zA = zc - d - 0.25;
  for (let d = 0; d < 30 && h(BX, zc + d) < HB; d += 0.25) zB = zc + d + 0.25;
  }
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
    utils: { rng, slopeAt, dRiver, away, matrix, instanced, hullCollider, removeCollider, pathDistance, PATH_W, PATHS, K, Kh },
    info: { arboles: 0, penascos: 0, hullFails: 0, tris: Math.round(grid.n * grid.n * 2) },
  };
}

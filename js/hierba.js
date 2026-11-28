// Hierba alta en MONTÍCULOS (29-nov, referencia: tráiler de «Over the Hill»): cúpulas suaves y bajas de color dorado-naranja repartidas por praderas,
// con la pista y la orilla limpias. Son sólidas y apoyadas en el suelo (nada de tarjetas sueltas, que era lo que flotaba). Se APLASTAN bajo las ruedas y se recuperan despacio.
import * as THREE from 'three';
import { patchCurvature } from './curvedWorld.js';

function domo(seed) {
  // MACOLLA: 20 hojas triangulares en 3 anillos (las de fuera se abren, las del centro van rectas). Base ámbar oscura, punta dorada; normales hacia arriba para que se iluminen como el suelo.
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pos = [], col = [], nor = [], base = new THREE.Color(0x8a5518), tip = new THREE.Color(0xf6c452), c = new THREE.Color();
  const anillos = [[9, 0.95, 0.55, 1.0], [7, 0.6, 0.28, 1.0], [4, 0.2, 0.08, 1.0]];   // [hojas, radio de la base, inclinación hacia fuera, altura]
  for (const [n, rb, lean, hh] of anillos) for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + rnd() * 0.5, w = 0.2 + rnd() * 0.1, hgt = (0.75 + rnd() * 0.4) * hh, l = lean * (0.7 + rnd() * 0.6);
    const cx = Math.cos(a0) * rb * 0.55, cz = Math.sin(a0) * rb * 0.55, tx = Math.cos(a0 + 0.2) * (rb * 0.55 + l), tz = Math.sin(a0 + 0.2) * (rb * 0.55 + l);
    const px = -Math.sin(a0) * w, pz = Math.cos(a0) * w, ruido = 0.88 + rnd() * 0.24;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, tx, hgt, tz);
    c.copy(base).multiplyScalar(ruido); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    c.copy(tip).multiplyScalar(ruido); col.push(c.r, c.g, c.b);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

// opts: h(x,z), rng(), noise2D, ok(x,z) (false = no crecer aquí), count, area (semilado)
export function buildHierba(scene, opts) {
  const { h, rng, noise2D, ok, count = 5200, area = 150 } = opts;
  const geos = [domo(11), domo(97)];
  const mat = patchCurvature(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const items = [[], []];
  const slope = (x, z) => Math.hypot(h(x + 1.5, z) - h(x - 1.5, z), h(x, z + 1.5) - h(x, z - 1.5)) / 3;
  const palette = [new THREE.Color(1, 1, 1), new THREE.Color(1.0, 0.86, 0.62), new THREE.Color(0.95, 0.7, 0.45), new THREE.Color(1.0, 0.95, 0.75), new THREE.Color(0.9, 0.55, 0.38)];
  for (let tries = 0; tries < count * 12 && items[0].length + items[1].length < count; tries++) {
    const x = (rng() * 2 - 1) * area, z = (rng() * 2 - 1) * area;
    // praderas: manchas grandes de ruido; densidad más alta en el centro de cada mancha
    const d = noise2D(x * 0.018 + 3, z * 0.018 - 7) * 0.7 + noise2D(x * 0.06, z * 0.06) * 0.3;
    if (d < -0.05 || rng() > 0.3 + d * 1.0) continue;
    const y = h(x, z);
    if (y < 0.25 || y > 30 || slope(x, z) > 0.5 || !ok(x, z)) continue;
    // macizo: una mata principal y 0-3 vecinas solapadas más pequeñas (así se leen como un montículo grumoso, no como una bola)
    const r0 = 1.0 + rng() * 0.9 + Math.max(0, d) * 0.4, hh0 = 0.6 + rng() * 0.5, nv = rng() < 0.65 ? 1 + Math.floor(rng() * 3) : 0;
    for (let k = -1; k < nv; k++) {
      const a = rng() * 6.28, dd = k < 0 ? 0 : r0 * (0.6 + rng() * 0.5), px = x + Math.cos(a) * dd, pz = z + Math.sin(a) * dd;
      if (k >= 0 && !ok(px, pz)) continue;
      const r = k < 0 ? r0 : r0 * (0.6 + rng() * 0.3), hh = k < 0 ? hh0 : hh0 * (0.7 + rng() * 0.3), py = h(px, pz);
      if (py < 0.2) continue;
      items[rng() < 0.5 ? 0 : 1].push({ x: px, z: pz, y: Math.min(py, h(px + r * 0.7, pz), h(px - r * 0.7, pz), h(px, pz + r * 0.7), h(px, pz - r * 0.7)) - 0.08, r, hh, rot: rng() * 6.28, col: palette[Math.floor(rng() * palette.length)] });
    }
  }
  const meshes = [], all = [];
  items.forEach((list, v) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geos[v], mat, list.length);
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
    list.forEach((it, i) => { it.im = im; it.i = i; it.sq = 1; im.setColorAt(i, it.col); all.push(it); });
    scene.add(im); meshes.push(im);
  });
  // rejilla espacial para encontrar rápido las matas cercanas al coche
  const CELL = 6, grid = new Map(), key = (cx, cz) => cx * 4096 + cz;
  all.forEach((it) => { const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL)); (grid.get(k) || grid.set(k, []).get(k)).push(it); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const write = (it) => {
    q.setFromAxisAngle(up, it.rot);
    const w = 1 + (1 - it.sq) * 0.25;   // al aplastarse se ensancha un poco
    m.compose(pos.set(it.x, it.y, it.z), q, sc.set(it.r * w, it.hh * it.sq, it.r * w));
    it.im.setMatrixAt(it.i, m);
  };
  all.forEach(write);
  meshes.forEach((im) => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  const activos = new Set(), pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  // update: aplasta las matas bajo las ruedas y el chasis y deja recuperarse a las demás
  function update(car, dt) {
    const t = car.body.translation(), r = car.body.rotation(), qq = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    for (let i = 0; i < 4; i++) { const l = car.wheelLocal(i); pts[i].set(l.x, l.y, l.z).applyQuaternion(qq).add(pos.set(t.x, t.y, t.z)); }
    pts[4].set(t.x, t.y, t.z);
    for (const p of pts) {
      const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const list = grid.get(key(cx + a, cz + b)); if (!list) continue;
        for (const it of list) {
          const dx = it.x - p.x, dz = it.z - p.z, R = it.r * 0.75 + 0.55;
          if (dx * dx + dz * dz < R * R && p.y - it.y < it.hh + 1.2) {
            const k = Math.sqrt(dx * dx + dz * dz) / R, tgt = 0.32 + 0.68 * k * k;
            if (tgt < it.sq) { it.sq = tgt; activos.add(it); }
          }
        }
      }
    }
    let cambio = false;
    for (const it of activos) {
      // recuperación lenta (~5 s) salvo las que siguen bajo el coche
      it.sq = Math.min(1, it.sq + dt * 0.22);
      if (it.sq >= 0.999) { it.sq = 1; activos.delete(it); }
      write(it); cambio = true;
    }
    if (cambio) for (const im of meshes) im.instanceMatrix.needsUpdate = true;
  }
  return { meshes, update, count: all.length, items: all, aplastadas: () => activos.size };
}

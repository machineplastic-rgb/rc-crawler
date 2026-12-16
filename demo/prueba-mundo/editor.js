// EDITOR DE COLOCACIÓN (10-dic, el autor: «un editor para ir colocando rocas, piedras, plantas o puentes y que tú lo implementes»).
// ETAPA 1: piedras y plantas (sin colisión). Se abre con la tecla O (o con ?editor=1), la simulación queda quieta mientras se edita.
// Lo colocado se guarda solo en el navegador (localStorage) y con «Guardar» baja un archivo; para dejarlo fijo en el juego, el archivo es `editor_piezas.json` (esta carpeta).
import * as THREE from 'three';
import { helechoOficial } from '../ASSETS/joyas/helecho-oficial/helecho.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patchCurvature } from '../public/js/curvedWorld.js';
import * as PZ from '../ASSETS/escala/piezas.js';
import { bellotaOficial } from '../ASSETS/joyas/bellota-oficial/bellota.js';

// piezas nuevas del visor (pinos, vallas, conos, torre). Si no están (demo publicada), el editor sigue sin ellas
let EXTRA = null;
const CLAVE = 'rc_editor_piezas';
const ARCHIVO = new URL('./editor_piezas.json', import.meta.url).href;
const azarH = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// piedra baja redondeada y facetada, con el color de las rocas del juego (arriba más clara, abajo más oscura); origen en la base
function piedra(R, achatada, semilla) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.44 * azarH(semilla * 31 + Math.round(p.getX(i) * 7) * 3 + Math.round(p.getY(i) * 7) * 5 + Math.round(p.getZ(i) * 7) * 11);
    p.setXYZ(i, p.getX(i) * R * k, Math.max(p.getY(i), -0.35) * R * achatada * k, p.getZ(i) * R * k * (0.85 + 0.3 * azarH(semilla)));
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, n.getY(i) * 0.5 + 0.5)); col.push(0.27 + 0.23 * t, 0.25 + 0.21 * t, 0.4 + 0.15 * t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }));
  m.castShadow = m.receiveShadow = true; m.position.y = R * achatada * 0.28;
  const o = new THREE.Group(); o.add(m); return o;
}

// ---- MADERA (etapa 2): rampas y plataforma de tablones. Origen = borde de entrada, centrado; sube hacia +X. `userData.hull` = puntos de la colisión (un casco convexo liso:
// el coche es de rayos y no agarra aristas, así que la colisión es una cuña limpia y los tablones son solo dibujo)
const PALETAS = [      // como las maderas del kit de puentes: marrones cálidos con contraste claro/oscuro; cada pieza elige una mezcla
  [0x4a2e1a, 0x5d3a20, 0x6b4426, 0x7a5130, 0x8a5a36], [0x6b4426, 0x8a5a36, 0xa87b52, 0xc4a07a, 0x5d3a20], [0xa87b52, 0xc4a07a, 0xd2b48c, 0x8a5a36, 0xb8926a],
  [0x8a7058, 0x7d6650, 0x947a5f, 0x6f5a46, 0x86705a], [0x7a4a30, 0x6a3f28, 0x8a5a3e, 0x5a3322, 0x70452c],
];
function pintar(g, color, k, v = 0.14) { const c = new THREE.Color(color), f = 1 - v + 2 * v * azarH(k), col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r * f, c.g * f, c.b * f); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
function cajaC(w, h, d, x, y, z, rz, color, semilla, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  return pintar(g, color, semilla);
}
function troncoC(largo, r, x, y, z, rz, color, semilla) {      // tronco tumbado a lo largo de X (luego girado rz)
  const g = new THREE.CylinderGeometry(r, r * 1.08, largo, 7).toNonIndexed(); g.deleteAttribute('uv'); g.rotateZ(Math.PI / 2);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz), new THREE.Vector3(1, 1, 1)));
  return pintar(g, color, semilla, 0.15);
}
// tronco redondeado con la cara cortada clara y la corteza oscura; eje 'x' o 'z', centrado en el origen
function rollo(r, largo, eje, semilla, corteza = 0x5a3d28) {
  const g = new THREE.CylinderGeometry(r * 0.93, r, largo, 8).toNonIndexed(); g.deleteAttribute('uv'); if (eje === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
  const n = g.attributes.normal, col = [], cb = new THREE.Color(corteza), cc = new THREE.Color(0xd2a064);
  for (let i = 0; i < g.attributes.position.count; i++) { const ap = Math.abs(eje === 'x' ? n.getX(i) : n.getZ(i)) > 0.9, c = ap ? cc : cb, f = ap ? 0.92 + 0.12 * azarH(semilla + i) : 0.82 + 0.3 * azarH(semilla * 3 + Math.floor(i / 3)); col.push(c.r * f, c.g * f, c.b * f); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function posteC(h, x, yBase, z, redondo, color, semilla) {      // poste vertical, a veces algo inclinado
  const r = 0.07 + 0.05 * azarH(semilla), inc = (azarH(semilla + 3) - 0.5) * 0.08;
  if (redondo) { const g = new THREE.CylinderGeometry(r, r * 1.1, h, 6).toNonIndexed(); g.deleteAttribute('uv'); g.rotateZ(inc); g.translate(x, yBase + h / 2, z); return pintar(g, color, semilla, 0.1); }
  return cajaC(r * 2, h, r * 2, x, yBase + h / 2, z, inc, color, semilla);
}
function estiloMadera(semilla) {      // todo el aspecto sale de la semilla de la pieza: dos piezas casi nunca se parecen
  const f = (k) => azarH(semilla * 7.31 + k * 13.7);
  return { pal: PALETAS[Math.floor(f(1) * PALETAS.length)], ancho: 0.2 + 0.24 * f(2), hueco: 0.012 + 0.05 * f(3), troncos: f(4) > 0.5, viejo: f(5), musgo: f(6) > 0.78, cruz: f(7) > 0.55, redondos: f(8) > 0.5, grueso: 0.055 + 0.04 * f(9), cruzadas: Math.floor(f(10) * 3.99), rollizo: f(11) > 0.68 };
}
// tablones de un tramo de longitud S, de anchos distintos, con clavos; algunos faltan (se ve la base oscura), otros rotos, sueltos o hundidos.
// situar(geo, d, gr, ra, ry) lleva la tablilla (centrada en su origen) a su sitio. Los huecos son solo dibujo: la colisión es una superficie lisa.
function tablones(S, W, st, semilla, situar) {
  const lista = []; let t = 0; for (let i = 0; t < S - 0.05; i++) { const w = Math.min(S - t, st.ancho * (0.8 + 0.4 * azarH(semilla * 3 + i))); lista.push([t, w, i]); t += w; }
  const partes = [];
  for (const [t0, w, i] of lista) {
    const k = semilla * 13 + i, rot = azarH(k + 5), falta = st.viejo > 0.3 && rot > 0.93 && i > 0 && i < lista.length - 1, roto = st.viejo > 0.5 && rot > 0.84 && !falta, suelto = st.viejo > 0.35 && rot < 0.08, hund = azarH(k + 9) > 0.93;
    if (falta) continue;
    let color = st.pal[Math.floor(azarH(k + 14) * st.pal.length)]; if (st.musgo && azarH(k + 11) > 0.75) color = 0x9a8f78; else if (st.viejo > 0.5 && azarH(k + 12) > 0.85) color = 0x3d2c20;
    const gr = st.grueso * (0.85 + 0.4 * azarH(k + 4)) - (hund ? 0.03 : 0), largoZ = roto ? W * (0.45 + 0.2 * azarH(k + 2)) : W - 0.16 * azarH(k), dz = roto ? (azarH(k + 1) > 0.5 ? 1 : -1) * (W - largoZ) / 2 : (azarH(k + 3) - 0.5) * 0.1, ww = Math.max(0.08, w - st.hueco);
    if (st.rollizo && !roto) {      // cubierta de troncos redondeados, uno al lado de otro
      const r = Math.max(0.06, Math.min(0.2, ww / 2)), tr = rollo(r, W - 0.04 + 0.1 * azarH(k), 'z', k, color); tr.translate(0, 0.07 - 2 * r, (azarH(k + 3) - 0.5) * 0.08);
      partes.push(situar(tr, t0 + w / 2, 2 * r, 0, (azarH(k + 7) - 0.5) * 0.03)); continue;
    }
    const g = [cajaC(ww, gr, largoZ, 0, 0, dz, 0, color, k)];
    for (const sz of [-1, 1]) if (ww > 0.12) g.push(cajaC(0.05, 0.03, 0.05, 0, gr / 2, dz + sz * (largoZ / 2 - 0.12), 0, 0x2e2a28, k + sz));
    partes.push(situar(mergeGeometries(g), t0 + w / 2, gr, (suelto ? 0.04 : 0.006) * (azarH(k + 6) - 0.5) * 2 + (suelto ? 0.05 : 0), (azarH(k + 7) - 0.5) * (suelto ? 0.12 : 0.025)));
  }
  return partes;
}
function maderaObj(partes, hull) {
  const m = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }));
  m.castShadow = m.receiveShadow = true; const o = new THREE.Group(); o.add(m); o.userData.hull = hull; return o;
}
function troncoSuelto(L, r, semilla) {      // tronco tumbado a lo largo de +X, hundido un tercio en el suelo; ramita cortada y nudos. Colisión: cilindro liso
  const y0 = r * 0.7, partes = [rollo(r, L, 'x', semilla)]; partes[0].translate(L / 2, y0, 0);
  const nr = 1 + Math.floor(azarH(semilla + 1) * 2.99);
  for (let q = 0; q < nr; q++) { const x = L * (0.2 + 0.6 * azarH(semilla + q * 5)), a = azarH(semilla + q * 7) * Math.PI * 2, lg = r * (0.7 + 0.6 * azarH(semilla + q)); const m = rollo(r * 0.22, lg, 'x', semilla + q * 9); m.rotateZ(0); m.translate(lg / 2 + r * 0.8, 0, 0); m.rotateX(a); partes.push(m.translate(x, y0, 0)); }
  const hull = []; for (const x of [0, L]) for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; hull.push([x, y0 + Math.sin(t) * r, Math.cos(t) * r]); }
  return maderaObj(partes, hull);
}
function rampa(L, W, H, semilla) {
  const st = estiloMadera(semilla), a = Math.atan2(H, L), S = Math.hypot(L, H), nx = -Math.sin(a), ny = Math.cos(a), ca = Math.cos(a), sa = Math.sin(a);
  const mat = (g, x, y, rz, ry) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); return g; };
  const partes = tablones(S, W, st, semilla, (g, d, gr, ra, ry) => mat(g, ca * d + nx * gr / 2, sa * d + ny * gr / 2 - 0.07, a + ra, ry));
  partes.push(cajaC(S, 0.1, W - 0.2, ca * S / 2 - nx * 0.05, sa * S / 2 - ny * 0.05 - 0.07, 0, a, 0x2a1d14, semilla + 40));      // base oscura: lo que se ve por los huecos
  for (let q = 0; q < st.cruzadas; q++) {      // tablones cruzados por encima, como en el puente
    const d = S * (0.15 + 0.7 * azarH(semilla + 60 + q)), yaw = (azarH(semilla + 70 + q) > 0.5 ? 1 : -1) * (0.45 + 0.7 * azarH(semilla + 80 + q)), lg = W * (0.75 + 0.3 * azarH(semilla + 90 + q));
    const g = cajaC(lg, 0.045, 0.2, 0, 0, 0, 0, st.pal[q % st.pal.length], semilla + 100 + q), clavos = [-1, 1].map((sg) => cajaC(0.05, 0.03, 0.05, sg * (lg / 2 - 0.12), 0.03, 0, 0, 0x2e2a28, semilla + sg));
    const gg = mergeGeometries([g, ...clavos]); gg.rotateY(yaw); gg.rotateY(Math.PI / 2 * 0); partes.push(mat(gg, ca * d + nx * 0.07, sa * d + ny * 0.07 - 0.07, a, 0));
  }
  for (const sz of [-1, 1]) {
    const z = sz * (W / 2 - 0.07 + (azarH(semilla + sz) - 0.5) * 0.06), sobra = 0.1 + 0.4 * azarH(semilla + 4 + sz);
    if (st.troncos) partes.push(troncoC(S + sobra, 0.11 + 0.03 * azarH(semilla + sz * 2), ca * S / 2 - nx * 0.2, sa * S / 2 - 0.2 * ny - 0.07, z, a, 0x5a4636, semilla + sz));
    else partes.push(cajaC(S + sobra, 0.3 + 0.1 * azarH(semilla + sz * 5), 0.14, ca * S / 2 - nx * 0.17, sa * S / 2 - 0.17 * ny - 0.07, z, a, 0x5a4636, semilla + sz));
    const np = 2 + Math.floor(azarH(semilla + 8 + sz) * 2.99);
    for (let q = 0; q < np; q++) { const f = (q + 1) / np * (0.9 + 0.1 * azarH(semilla + q * 3 + sz)), px = L * f, hy = H * f; partes.push(posteC(hy + 0.5 - 0.1 + 0.1 * azarH(semilla + q), px - 0.09, -0.5, z * 1.01, st.redondos, 0x5a4636, semilla + f * 9 + sz + q)); }
    if (st.cruz) { const x0 = L * 0.3, y0 = H * 0.3 - 0.45, x1 = L * 0.95, y1 = H * 0.95 - 0.1, lg = Math.hypot(x1 - x0, y1 - y0); partes.push(cajaC(lg, 0.1, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, z * 1.06, Math.atan2(y1 - y0, x1 - x0), 0x4f3d30, semilla + 21 + sz)); }
  }
  partes.push(cajaC(0.08 + 0.05 * azarH(semilla + 3), H + 0.4, W - 0.1, L - 0.04, (H - 0.4) / 2 - 0.1, 0, 0, 0x4f3d30, semilla + 3));
  const hull = []; for (const z of [-W / 2, W / 2]) hull.push([0, -0.5, z], [0, 0, z], [L, H, z], [L, -0.5, z]);
  return maderaObj(partes, hull);
}
function plataforma(W, D, H, semilla) {
  const st = estiloMadera(semilla);
  const partes = tablones(W, D, st, semilla, (g, d, gr, ra, ry) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(d, H - gr / 2, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, ra, 'YXZ')), new THREE.Vector3(1, 1, 1))); return g; });
  partes.push(cajaC(W, 0.1, D - 0.2, W / 2, H - 0.12, 0, 0, 0x2a1d14, semilla + 40));
  for (let q = 0; q < st.cruzadas; q++) {
    const d = W * (0.15 + 0.7 * azarH(semilla + 60 + q)), yaw = (azarH(semilla + 70 + q) > 0.5 ? 1 : -1) * (0.45 + 0.7 * azarH(semilla + 80 + q)), lg = D * (0.75 + 0.3 * azarH(semilla + 90 + q));
    const g = cajaC(lg, 0.045, 0.2, 0, 0, 0, 0, st.pal[q % st.pal.length], semilla + 100 + q), clavos = [-1, 1].map((sg) => cajaC(0.05, 0.03, 0.05, sg * (lg / 2 - 0.12), 0.03, 0, 0, 0x2e2a28, semilla + sg));
    const gg = mergeGeometries([g, ...clavos]); gg.rotateY(yaw); gg.translate(d, H + 0.04, 0); partes.push(gg);
  }
  for (const sz of [-1, 1]) {
    const z = sz * (D / 2 - 0.07 + (azarH(semilla + sz) - 0.5) * 0.06);
    if (st.troncos) partes.push(troncoC(W + 0.1 + 0.3 * azarH(semilla + 5 + sz), 0.11 + 0.03 * azarH(semilla + sz * 2), W / 2, H - 0.26, z, 0, 0x5a4636, semilla + sz));
    else partes.push(cajaC(W + 0.1 + 0.3 * azarH(semilla + 5 + sz), 0.3 + 0.1 * azarH(semilla + sz * 5), 0.14, W / 2, H - 0.24, z, 0, 0x5a4636, semilla + sz));
    const np = 2 + Math.floor(azarH(semilla + 8 + sz) * 2.99);
    for (let q = 0; q < np; q++) partes.push(posteC(H + 0.5 + 0.08 * azarH(semilla + q), W * (0.06 + 0.88 * q / (np - 1)), -0.5, z * 1.01, st.redondos, 0x5a4636, semilla + q * 5 + sz));
    if (st.cruz) { const x0 = W * 0.08, x1 = W * 0.92, y0 = -0.3, y1 = H - 0.3, lg = Math.hypot(x1 - x0, y1 - y0); partes.push(cajaC(lg, 0.1, 0.06, W / 2, (y0 + y1) / 2, z * 1.06, Math.atan2(y1 - y0, x1 - x0), 0x4f3d30, semilla + 21 + sz)); }
  }
  const hull = []; for (const z of [-D / 2, D / 2]) hull.push([0, -0.5, z], [0, H, z], [W, H, z], [W, -0.5, z]);
  return maderaObj(partes, hull);
}

export async function crearEditor({ scene, camera, canvas, hMalla, rocas = [], solidas = [], excluir = [], fijas = [], bloques = [], hierba = null, world = null, RAPIER = null, decir, alEntrar, alSalir }) {
  try { EXTRA = await import('../visor-assets/editor-piezas.js'); } catch (e) { console.warn('Editor sin las piezas del visor:', e.message); }
  // ---- plantas que son archivos del juego (hierba)
  const loader = new GLTFLoader(), matas = {};
  await Promise.all([['hierba', 'MATA_HIERBA_A'], ['hierba_seca', 'MATA_HIERBA_SECA']].map(async ([id, n]) => {
    try {
      const g = await loader.loadAsync('../ASSETS/hierba-y-flores/' + n + '.glb'); g.scene.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      const c = new THREE.Box3().setFromObject(g.scene); matas[id] = { obj: g.scene, alto: Math.max(0.05, c.max.y - c.min.y), base: c.min.y };
    } catch (_) { /* si falta el archivo, esa pieza no sale */ }
  }));
  const mata = (id, h) => { if (EXTRA) return EXTRA.mataPintada(id === 'hierba_seca', h); const t = matas[id], o = t.obj.clone(); o.scale.setScalar(h / t.alto); const w = new THREE.Group(); o.position.y = -t.base * (h / t.alto); w.add(o); return w; };

  // ---- catálogo: id, nombre, grupo y cómo se fabrica (tamaño 1 = el normal)
  const CAT = [
    { id: 'piedra_peq', n: 'Piedra pequeña', g: 'Piedras', hacer: (s) => piedra(0.35, 0.7, s) },
    { id: 'piedra_med', n: 'Piedra mediana', g: 'Piedras', hacer: (s) => piedra(0.8, 0.75, s) },
    { id: 'piedra_gra', n: 'Piedra grande', g: 'Piedras', hacer: (s) => piedra(1.6, 0.8, s) },
    { id: 'laja', n: 'Laja plana', g: 'Piedras', hacer: (s) => piedra(1.3, 0.28, s) },
    { id: 'helecho', n: 'Helecho', g: 'Plantas', hacer: () => helechoOficial(2.4) },
    { id: 'fuki', n: 'Hoja de fuki', g: 'Plantas', hacer: () => PZ.hojaFuki(1.3, 2.2) },
    { id: 'zarza', n: 'Zarza', g: 'Plantas', hacer: () => PZ.zarza(2.4, 3.4, 4, true) },
    { id: 'rampa_corta', n: 'Rampa corta (0,8 m)', g: 'Madera (con colisión)', col: true, hacer: (s) => rampa(4.2, 3, 0.8, s) },
    { id: 'rampa_larga', n: 'Rampa larga (1,5 m)', g: 'Madera (con colisión)', col: true, hacer: (s) => rampa(7, 3.2, 1.5, s) },
    { id: 'plataforma', n: 'Plataforma (0,8 m)', g: 'Madera (con colisión)', col: true, hacer: (s) => plataforma(3.2, 3, 0.8, s) },
    { id: 'tronco_corto', n: 'Tronco corto (2,4 m)', g: 'Troncos (con colisión)', col: true, hacer: (s) => troncoSuelto(2.4, 0.22, s) },
    { id: 'tronco_largo', n: 'Tronco largo (4,6 m)', g: 'Troncos (con colisión)', col: true, hacer: (s) => troncoSuelto(4.6, 0.3, s) },
    { id: 'tronco_grueso', n: 'Tronco grueso (3,2 m)', g: 'Troncos (con colisión)', col: true, hacer: (s) => troncoSuelto(3.2, 0.5, s) },
    { id: 'setas', n: 'Setas', g: 'Pequeños', hacer: () => PZ.setas('roja', 1, 4) },
    { id: 'bellota', n: 'Bellota', g: 'Pequeños', hacer: () => bellotaOficial(0.45) },
    ...(EXTRA ? EXTRA.CATALOGO : []),
  ];
  const porId = Object.fromEntries(CAT.map((c) => [c.id, c]));

  // ---- estado
  const grupo = new THREE.Group(); grupo.name = 'editor_piezas'; scene.add(grupo);
  const parchados = new WeakSet();
  const curvar = (o) => EXTRA ? EXTRA.curvarTodo(o) : o.traverse(      // (curvarTodo respeta lo pintado)
    (q) => { if (q.isMesh && q.material) for (const m of [].concat(q.material)) if (!parchados.has(m)) { parchados.add(m); patchCurvature(m); m.needsUpdate = true; } });
  // colisión de las piezas de madera: se crea al entrar en el grupo y se quita al salir (borrar, deshacer, quitar)
  const sol = (o) => { if (!world || !RAPIER || o.userData.colH !== undefined) return; if (o.userData.duro) { o.userData.colH = EXTRA.colision(o, RAPIER, world); return; } if (!o.userData.hull) return; o.updateMatrixWorld(true); const v = new THREE.Vector3(), a = []; for (const p of o.userData.hull) { v.set(p[0], p[1], p[2]).applyMatrix4(o.matrixWorld); a.push(v.x, v.y, v.z); } const d = RAPIER.ColliderDesc.convexHull(new Float32Array(a)); if (d) o.userData.colH = world.createCollider(d.setFriction(1.1)).handle; };
  const desol = (o) => { if (o.userData.colH === undefined || !world) return; const c = world.getCollider(o.userData.colH); if (c) world.removeCollider(c, true); delete o.userData.colH; };
  const add0 = grupo.add.bind(grupo), rem0 = grupo.remove.bind(grupo);
  grupo.add = (o) => { add0(o); sol(o); return grupo; };
  grupo.remove = (o) => { desol(o); rem0(o); return grupo; };
  const deshacer = [];
  let activo = false, elegida = CAT[0].id, giro = 0, esc = 1, azar = true, semilla = 1, fantasma = null, pos = null, ultimo = null;
  const cam = { x: 0, y: 30, z: 0, yaw: 0, pitch: -1.0 };
  const teclas = new Set(), rayo = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const nuevaPieza = (id, s) => { const c = porId[id]; PZ.reinicia(s); const o = c.hacer(s); o.userData.tipo = id;
    if (EXTRA && /^(rampa|plataforma)/.test(id)) EXTRA.pintar(o, 'madera', { clavos: 5, semilla: s });
    if (EXTRA && /^tronco/.test(id)) EXTRA.pintar(o, 'corteza');
    if (EXTRA) EXTRA.pintarPlanta(o, id);
    return o; };
  const colocarObj = (o, x, y, z, gi, es) => { o.position.set(x, y, z); o.rotation.y = gi; o.scale.multiplyScalar(es); o.userData.datos = { x, y, z, giro: gi, esc: es }; };

  // ---- guardar / cargar
  const sinModelo = [];      // piezas guardadas que ahora no se pueden crear: se conservan en el archivo tal cual
  const datos = () => [...grupo.children.map((o) => ({ t: o.userData.tipo, s: o.userData.semilla, ...o.userData.datos })), ...sinModelo];
  // además de guardarse en el navegador, cada cambio se vuelca al archivo del juego si el servidor lo permite (tools/serve-raiz.js); si no, no pasa nada
  const volcar = (nombre, obj) => { try { fetch('/guardar/' + nombre, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj, null, 1), keepalive: true }).catch(() => {}); } catch (_) { /* */ } };
  const guardarLocal = () => { const o = { piezas: datos() }; try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (_) { /* sin espacio */ } volcar('piezas', o); };
  const anadir = (t, s, x, y, z, gi, es) => { if (!porId[t]) return null; const o = nuevaPieza(t, s); o.userData.semilla = s; colocarObj(o, x, y, z, gi, es); if (o.userData.duro) { EXTRA.preparar(o, hMalla); o.traverse((q) => { if (q.isMesh) [].concat(q.material).forEach((m) => parchados.add(m)); }); } else curvar(o); grupo.add(o); return o; };
  const cargar = (lista) => { for (const p of lista || []) if (!porId[p.t]) sinModelo.push(p); else anadir(p.t, p.s || 1, p.x, p.y, p.z, p.giro || 0, p.esc || 1); };
  try {
    // manda el ARCHIVO si tiene piezas; si está vacío se usa lo guardado en el navegador (y al primer cambio pasa al archivo)
    let lista = []; try { const r = await fetch(ARCHIVO, { cache: 'no-store' }); if (r.ok) lista = (await r.json()).piezas || []; } catch (_) { /* */ }
    if (!lista.length) { const local = localStorage.getItem(CLAVE); if (local) lista = JSON.parse(local).piezas || []; }
    cargar(lista); if (lista.length) guardarLocal();
  } catch (_) { /* sin archivo todavía */ }

  // ---- MODO QUITAR (10-dic): objetos que ya estaban en el juego. Rocas de la montaña = se marca su punto y se quitan al recargar (zona2.js lo lee);
  // objetos sueltos (plantas, bellotas, monedas...) = se esconden al momento y se recuerdan por posición.
  let guardarQ0 = false; const CLAVE_Q = 'rc_editor_quitar', ARCHIVO_Q = new URL('./editor_quitar.json', import.meta.url).href;
  let modo = 'poner'; const quitados = { rocas: [], objetos: [], fijas: [] }; let cands = null, golpe = null, pendientes = 0;
  const marcas = new THREE.Group(); scene.add(marcas); marcas.visible = false;
  const anillo = (x, y, z, color) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 28), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.15, z); m.renderOrder = 999; return m; };
  const huella = (o) => { const p = new THREE.Vector3(); o.getWorldPosition(p); return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), k: o.type + '|' + (o.name || '') }; };
  const enSolidas = (o) => solidas.some((s) => s === o || s.getObjectById?.(o.id));
  function candidatos() {      // objetos sueltos pequeños, de primer nivel, que no son el coche, el terreno, una madera sólida ni nada del editor
    const out = [];
    for (const o of scene.children) {
      if (o === grupo || o === marcas || o === fantasma || excluir.includes(o) || o.isLight || o.isSprite || o.isPoints || o.isCamera || !o.visible && !o.userData.editorQuitado) continue;
      if (!(o.isGroup || o.isMesh) || o.isInstancedMesh || enSolidas(o)) continue;
      let kit = false; o.traverse((q) => { if (/^KIT_/.test(q.name) || q.isInstancedMesh || q.isSprite) kit = true; }); if (kit) continue;
      const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); if (!isFinite(s.x) || Math.max(s.x, s.y, s.z) > 9 || rocas.includes(o)) continue;
      out.push(o);
    }
    return out;
  }
  const clave = (a, b) => a.k === b.k && Math.abs(a.x - b.x) < 0.3 && Math.abs(a.z - b.z) < 0.3;
  function esconderGuardados() { cands = candidatos(); for (const q of quitados.objetos) for (const o of cands) if (clave(huella(o), q)) { o.visible = false; o.userData.editorQuitado = true; } cands = null; }
  const guardarQ = () => { try { localStorage.setItem(CLAVE_Q, JSON.stringify(quitados)); } catch (_) { /* */ } volcar('quitar', quitados); };
  try {
    let q = {}; try { q = await (await fetch(ARCHIVO_Q, { cache: 'no-store' })).json(); } catch (_) { /* */ }
    if (!((q.rocas || []).length + (q.objetos || []).length + (q.fijas || []).length)) { const l = localStorage.getItem(CLAVE_Q); if (l) { q = JSON.parse(l); guardarQ0 = true; } }
    quitados.rocas = q.rocas || []; quitados.objetos = q.objetos || []; quitados.fijas = q.fijas || [];
  } catch (_) { /* sin lista todavía */ }
  if (guardarQ0) guardarQ();
  esconderGuardados();
  const posFija = (f) => { const p = new THREE.Vector3(); if (f.g) f.g.getWorldPosition(p); else p.set(f.x, 0, f.z); return p; };
  const refrescaMarcas = () => { marcas.clear(); for (const [x, z] of quitados.rocas) marcas.add(anillo(x, hMalla(x, z) + 1, z, 0xff3030)); };
  function apuntarQuitar() {
    const lista = [...grupo.children, ...rocas, ...bloques, ...(cands || (cands = candidatos()))];
    const hs = rayo.intersectObjects(lista, true).filter((h) => h.object.visible); golpe = null; if (!hs.length) return;
    const h = hs.sort((a, b) => a.distance - b.distance)[0]; let o = h.object; while (o.parent && o.parent !== scene) o = o.parent;
    if (h.object.parent && (() => { let p = h.object; while (p.parent && p.parent !== grupo) p = p.parent; return p.parent === grupo; })()) { let p = h.object; while (p.parent !== grupo) p = p.parent; golpe = { tipo: 'pieza', o: p, punto: h.point, texto: 'Pieza del editor: se quita ahora' }; }
    else if (bloques.includes(h.object)) {      // roca fija fundida en un bloque: se busca la más cercana al punto del clic
      let mejor = null, md = 1e9; for (const f of fijas) { const p = posFija(f), d = Math.hypot(p.x - h.point.x, p.z - h.point.z) - f.r; if (d < md) { md = d; mejor = f; } }
      if (mejor && md < 1.2 && !quitados.fijas.includes(mejor.key)) { const p = posFija(mejor); golpe = { tipo: 'fija', key: mejor.key, punto: new THREE.Vector3(p.x, h.point.y, p.z), texto: 'Roca fija (se quita al recargar)' }; }
    }
    else if (rocas.includes(h.object)) golpe = { tipo: 'roca', punto: h.point, texto: 'Roca de la montaña (se quita al recargar)' };
    else golpe = { tipo: 'objeto', o, punto: h.point, texto: 'Objeto suelto: se quita ahora' };
  }
  function quitar() {
    if (!golpe) return;
    if (golpe.tipo === 'pieza') { grupo.remove(golpe.o); deshacer.push({ op: 'borrar', o: golpe.o }); guardarLocal(); golpe = null; refrescar(); return; }
    if (golpe.tipo === 'fija') { quitados.fijas.push(golpe.key); deshacer.push({ op: 'quitarFija', key: golpe.key }); pendientes++; golpe = null; guardarQ(); refrescaMarcas(); refrescar(); return; }
    if (golpe.tipo === 'roca') { const p = [+golpe.punto.x.toFixed(1), +golpe.punto.z.toFixed(1)]; quitados.rocas.push(p); deshacer.push({ op: 'quitarRoca', p }); pendientes++; }
    else { const q = huella(golpe.o); quitados.objetos.push(q); golpe.o.visible = false; golpe.o.userData.editorQuitado = true; deshacer.push({ op: 'quitarObj', o: golpe.o, q }); cands = null; }
    golpe = null; guardarQ(); refrescaMarcas(); refrescar();
  }
  function devolverTodo() { for (const q of quitados.objetos) for (const o of candidatos().concat(scene.children.filter((c) => c.userData.editorQuitado))) if (clave(huella(o), q)) { o.visible = true; delete o.userData.editorQuitado; } if (quitados.rocas.length || quitados.fijas.length) pendientes = 1; quitados.rocas = []; quitados.objetos = []; quitados.fijas = []; guardarQ(); refrescaMarcas(); cands = null; refrescar(); }
  const aro = anillo(0, 0, 0, 0xffd040); aro.visible = false; scene.add(aro);

  // ---- BROCHA DE HIERBA (10-dic): trazos de círculos (x, z, radio, +1 pinta / -1 borra) guardados en lista; se vuelcan a una rejilla de 2 m
  // (la misma de la hierba) que la hierba lee como "pincel". Al soltar el ratón se recalculan las zonas y la hierba nace/desaparece al momento.
  // La hierba solo crece donde el sitio vale (no en caminos, agua, rocas ni pendientes fuertes): ahí el pincel no la fuerza.
  const CLAVE_H = 'rc_editor_hierba', ARCHIVO_H = new URL('./editor_hierba.json', import.meta.url).href, HG = 320, HC = 2, HN = 321;
  const trazos = [], rejilla = new Int8Array(HN * HN), rejG = new Int8Array(HN * HN); let radioH = 6, pintando = false, ultimoSello = null, nTrazo = 0;
  const sello = (x, z, r, v) => { const i0 = Math.max(0, Math.floor((x - r + HG) / HC)), i1 = Math.min(HN - 1, Math.ceil((x + r + HG) / HC)), j0 = Math.max(0, Math.floor((z - r + HG) / HC)), j1 = Math.min(HN - 1, Math.ceil((z + r + HG) / HC)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(-HG + i * HC - x, -HG + j * HC - z) <= r) rejilla[j * HN + i] = v; };
  const rehacerRejilla = () => { rejilla.fill(0); for (const [x, z, r, v] of trazos) sello(x, z, r, v); };
  const guardarH = () => { try { localStorage.setItem(CLAVE_H, JSON.stringify({ trazos })); } catch (_) { /* */ } volcar('hierba', { trazos }); };
  const aplicarHierba = () => { if (hierba) hierba.recalcular(); };
  if (hierba) hierba.cfg.pincel = (x, z) => { const i = Math.round((x + HG) / HC), j = Math.round((z + HG) / HC); return i < 0 || j < 0 || i >= HN || j >= HN ? 0 : rejG[j * HN + i] ? -1 : rejilla[j * HN + i]; };
  try {
    let q = {}; try { q = await (await fetch(ARCHIVO_H, { cache: 'no-store' })).json(); } catch (_) { /* */ }
    if (!(q.trazos || []).length) { const l = localStorage.getItem(CLAVE_H); if (l) q = JSON.parse(l); }
    for (const t of q.trazos || []) trazos.push(t); if (trazos.length) { rehacerRejilla(); aplicarHierba(); guardarH(); }
  } catch (_) { /* sin trazos todavía */ }
  function pintarEn(p, borrar) {
    if (!p || !hierba) return; if (ultimoSello && Math.hypot(p.x - ultimoSello.x, p.z - ultimoSello.z) < radioH * 0.4) return;
    const v = borrar ? -1 : 1, t = [+p.x.toFixed(1), +p.z.toFixed(1), radioH, v]; trazos.push(t); nTrazo++; sello(t[0], t[1], t[2], v); ultimoSello = { x: p.x, z: p.z };
  }

  // ---- CINTAS DE GRAVILLA Y TIERRA (10-dic): se arrastra el ratón y queda una cinta pegada al suelo, de borde deshecho y puntas que se difuminan
  // (mismo dibujo de piedrecitas que la gravilla de la zona 1). Bajo la cinta no crece hierba. Solo dibujo: el agarre del coche no cambia.
  const CLAVE_G = 'rc_editor_gravilla', ARCHIVO_G = new URL('./editor_gravilla.json', import.meta.url).href;
  const tiras = [], grupoG = new THREE.Group(); grupoG.name = 'editor_gravilla'; scene.add(grupoG);
  let anchoG = 3.5, tipoG = 'g', trazoG = null, previaG = null;
  const suaveG = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
  const matGrava = (() => {
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 256; const tinta = lienzo.getContext('2d'); tinta.fillStyle = '#a08f7c'; tinta.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) { const x = rnd() * 256, y = rnd() * 256, r = i < 40 ? 14 + rnd() * 22 : 2.5 + rnd() * 3.5, giro = rnd() * 3.14, tono = i < 40 ? ['rgba(136,116,96,.35)', 'rgba(182,165,140,.35)'][i % 2] : ['#8e7e6e', '#ab9b86', '#b9a992'][Math.floor(rnd() * 3)]; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { tinta.fillStyle = tono; tinta.beginPath(); tinta.ellipse(x + dx, y + dy, r, r * 0.72, giro, 0, 6.3); tinta.fill(); } }
    const grano = new THREE.CanvasTexture(lienzo); grano.wrapS = grano.wrapT = THREE.RepeatWrapping; grano.colorSpace = THREE.SRGBColorSpace; grano.anisotropy = 4;
    const m = new THREE.MeshLambertMaterial({ map: grano, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); patchCurvature(m); return m;
  })();
  const resamp = (pts, d) => { const out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { let [x0, z0] = pts[i - 1]; const [x1, z1] = pts[i]; let seg = Math.hypot(x1 - x0, z1 - z0); while (acc + seg >= d && seg > 1e-6) { const t = (d - acc) / seg; x0 += (x1 - x0) * t; z0 += (z1 - z0) * t; out.push([x0, z0]); seg = Math.hypot(x1 - x0, z1 - z0); acc = 0; } acc += seg; } out.push(pts[pts.length - 1]); return out; };
  function geoCinta(t, idx) {
    let p = resamp(t.p, 0.9); if (p.length < 3) return null; for (let k = 0; k < 3; k++) p = p.map((q, i) => (i === 0 || i === p.length - 1 ? q : [(p[i - 1][0] + q[0] + p[i + 1][0]) / 3, (p[i - 1][1] + q[1] + p[i + 1][1]) / 3]));
    let sd = 11 + idx * 97; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, N = 10, v = [], col = [], uv = [], ix = [], mitad = t.a / 2, tierra = t.k === 't';
    p.forEach((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, w = mitad * (1 + 0.1 * Math.sin(i * 0.37) + 0.06 * Math.sin(i * 0.91)), punta = suaveG(0, 6, i) * suaveG(0, 6, p.length - 1 - i);
      for (let k = 0; k <= N; k++) { const s = k / N * 2 - 1, g = 0.8 + 0.16 * rnd(), borde = Math.abs(s), alfa = (borde > 0.98 ? 0 : borde > 0.7 ? 0.25 + 0.4 * rnd() : borde > 0.45 ? 0.8 + 0.2 * rnd() : 1) * punta, x = q[0] + nx * w * s, z = q[1] + nz * w * s;
        v.push(x, hMalla(x, z) + 0.03, z); if (tierra) col.push(g * 0.8, g * 0.58, g * 0.42, alfa); else col.push(g, g, g * 1.04, alfa); uv.push(x / 3.2, z / 3.2); }
      if (i < p.length - 1) for (let k = 0; k < N; k++) { const o = i * (N + 1) + k; ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    if (g.getAttribute('normal').getY(1) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); }
    g.userData.pts = p; return g;
  }
  const mallaCinta = (t, i) => { const g = geoCinta(t, i); if (!g) return null; const m = new THREE.Mesh(g, matGrava); m.receiveShadow = true; m.renderOrder = 1; return m; };
  function reconstruirG() {
    for (const m of [...grupoG.children]) { grupoG.remove(m); m.geometry.dispose(); }
    rejG.fill(0); tiras.forEach((t, i) => { const m = mallaCinta(t, i); if (m) { m.userData.i = i; grupoG.add(m); for (const [x, z] of m.geometry.userData.pts) sello2(x, z, t.a / 2 + 0.6); } });
  }
  function sello2(x, z, r) { const i0 = Math.max(0, Math.floor((x - r + HG) / HC)), i1 = Math.min(HN - 1, Math.ceil((x + r + HG) / HC)), j0 = Math.max(0, Math.floor((z - r + HG) / HC)), j1 = Math.min(HN - 1, Math.ceil((z + r + HG) / HC)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(-HG + i * HC - x, -HG + j * HC - z) <= r) rejG[j * HN + i] = 1; }
  const guardarG = () => { const o = { tiras }; try { localStorage.setItem(CLAVE_G, JSON.stringify(o)); } catch (_) { /* */ } volcar('gravilla', o); };
  try {
    let q = {}; try { q = await (await fetch(ARCHIVO_G, { cache: 'no-store' })).json(); } catch (_) { /* */ }
    if (!(q.tiras || []).length) { const l = localStorage.getItem(CLAVE_G); if (l) q = JSON.parse(l); }
    for (const t of q.tiras || []) tiras.push(t); if (tiras.length) { reconstruirG(); aplicarHierba(); guardarG(); }
  } catch (_) { /* sin cintas todavía */ }
  function previaCinta() { if (previaG) { grupoG.remove(previaG); previaG.geometry.dispose(); previaG = null; } if (trazoG && trazoG.length >= 3) { previaG = mallaCinta({ p: trazoG, a: anchoG, k: tipoG }, 999); if (previaG) grupoG.add(previaG); } }
  function seguirG(p) { if (!trazoG || !p) return; const u = trazoG[trazoG.length - 1]; if (Math.hypot(p.x - u[0], p.z - u[1]) < 1.2) return; trazoG.push([p.x, p.z]); previaCinta(); }
  function terminarG() {
    if (!trazoG) return; const t = { p: trazoG.map(([x, z]) => [+x.toFixed(1), +z.toFixed(1)]), a: anchoG, k: tipoG }; trazoG = null; if (previaG) { grupoG.remove(previaG); previaG.geometry.dispose(); previaG = null; }
    if (t.p.length < 3) return; tiras.push(t); deshacer.push({ op: 'gravilla' }); reconstruirG(); guardarG(); aplicarHierba(); refrescar();
  }
  function borrarCinta() { const hs = rayo.intersectObjects(grupoG.children, false); if (!hs.length) return; const i = hs[0].object.userData.i; if (i === undefined) return; const [t] = tiras.splice(i, 1); deshacer.push({ op: 'borrarG', t, i }); reconstruirG(); guardarG(); aplicarHierba(); refrescar(); }

  // ---- suelo bajo el cursor: rocas y maderas con rayo; el terreno avanzando por el rayo hasta cruzar su altura
  function suelo() {
    let mejor = null;
    const hs = [...rayo.intersectObjects(rocas, false), ...rayo.intersectObjects(solidas.filter((o) => !o.isGroup || o.name !== 'editor_piezas'), true)].filter((h) => !grupo.children.some((g) => g === h.object || g.getObjectById(h.object.id)));
    if (hs.length) mejor = hs.sort((a, b) => a.distance - b.distance)[0];
    const o = rayo.ray.origin, d = rayo.ray.direction; let a = 0, b = -1;
    for (let t = 0.5; t < 600; t += t < 60 ? 1 : 4) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < hMalla(x, z)) { b = t; break; } a = t; }
    let pt = null;
    if (b > 0) { for (let i = 0; i < 18; i++) { const m = (a + b) / 2, x = o.x + d.x * m, y = o.y + d.y * m, z = o.z + d.z * m; if (y < hMalla(x, z)) b = m; else a = m; } pt = { dist: b, x: o.x + d.x * b, z: o.z + d.z * b }; pt.y = hMalla(pt.x, pt.z); }
    if (mejor && (!pt || mejor.distance < pt.dist + 0.05)) return { x: mejor.point.x, y: mejor.point.y, z: mejor.point.z };
    return pt && { x: pt.x, y: pt.y, z: pt.z };
  }
  function apuntar(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(true); rayo.setFromCamera(ndc, camera); pos = suelo(); ultimo = e;
    if (modo === 'hierba') { aro.visible = !!pos; if (pos) { aro.position.set(pos.x, pos.y + 0.15, pos.z); aro.scale.setScalar(radioH); } if (pintando) pintarEn(pos, e.shiftKey || ultimaBorra); }
    if (modo === 'gravilla') { aro.visible = !!pos; if (pos) { aro.position.set(pos.x, pos.y + 0.15, pos.z); aro.scale.setScalar(anchoG / 2); } if (trazoG) seguirG(pos); }
    if (modo === 'quitar') { apuntarQuitar(); aro.visible = !!golpe; if (golpe) aro.position.set(golpe.punto.x, golpe.punto.y + 0.15, golpe.punto.z); const st = document.getElementById('ed-estado'); if (st) st.textContent = golpe ? golpe.texto : 'Apunta a una roca o a un objeto'; }
  }

  // ---- fantasma (la pieza elegida, translúcida, siguiendo el cursor)
  function hacerFantasma() {
    if (fantasma) { scene.remove(fantasma); fantasma = null; }
    const o = nuevaPieza(elegida, semilla); if (o.userData.duro) EXTRA.fantasma(o); else o.traverse((q) => { if (q.isMesh) { q.material = [].concat(q.material).map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.55; c.depthWrite = false; patchCurvature(c); return c; }); if (q.material.length === 1) q.material = q.material[0]; q.castShadow = false; } });
    fantasma = o; scene.add(fantasma); ponerFantasma();
  }
  function ponerFantasma() { if (!fantasma) return; fantasma.visible = !!pos && activo && modo === 'poner'; if (pos) { fantasma.position.set(pos.x, pos.y, pos.z); } fantasma.rotation.y = giro; fantasma.scale.setScalar(esc); }

  // ---- acciones
  function poner() {
    if (modo === 'quitar') { quitar(); return; }
    if (modo === 'hierba' || modo === 'gravilla') return;
    if (!pos) return;
    const mad = !!porId[elegida].col, gi = azar && !mad ? Math.random() * Math.PI * 2 : giro, es = azar && !mad ? esc * (0.85 + Math.random() * 0.4) : esc;
    const o = anadir(elegida, semilla, pos.x, pos.y - (mad ? 0.02 : 0), pos.z, gi, es); if (!o) return;
    deshacer.push({ op: 'poner', o }); semilla = 1 + Math.floor(Math.random() * 900); hacerFantasma(); guardarLocal(); refrescar();
  }
  function borrarBajoCursor() {
    const hs = rayo.intersectObjects(grupo.children, true); if (!hs.length) return;
    let o = hs[0].object; while (o.parent && o.parent !== grupo) o = o.parent;
    if (o.parent !== grupo) return; grupo.remove(o); deshacer.push({ op: 'borrar', o }); guardarLocal(); refrescar();
  }
  function atras() { const u = deshacer.pop(); if (!u) return; if (u.op === 'poner') grupo.remove(u.o);
    else if (u.op === 'quitarRoca') { const i = quitados.rocas.findIndex((r) => r[0] === u.p[0] && r[1] === u.p[1]); if (i >= 0) quitados.rocas.splice(i, 1); pendientes = Math.max(0, pendientes - 1); guardarQ(); refrescaMarcas(); }
    else if (u.op === 'quitarFija') { const i = quitados.fijas.indexOf(u.key); if (i >= 0) quitados.fijas.splice(i, 1); pendientes = Math.max(0, pendientes - 1); guardarQ(); refrescaMarcas(); }
    else if (u.op === 'gravilla') { tiras.pop(); reconstruirG(); guardarG(); aplicarHierba(); }
    else if (u.op === 'borrarG') { tiras.splice(u.i, 0, u.t); reconstruirG(); guardarG(); aplicarHierba(); }
    else if (u.op === 'hierba') { trazos.splice(Math.max(0, trazos.length - u.n), u.n); rehacerRejilla(); guardarH(); aplicarHierba(); }
    else if (u.op === 'quitarObj') { u.o.visible = true; delete u.o.userData.editorQuitado; const i = quitados.objetos.indexOf(u.q); if (i >= 0) quitados.objetos.splice(i, 1); guardarQ(); cands = null; }
    else grupo.add(u.o);
    guardarLocal(); refrescar(); }
  function descargar() {
    guardarLocal(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ piezas: datos() }, null, 1)], { type: 'application/json' })); a.download = 'editor_piezas.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    decir && decir('Guardado: ' + grupo.children.length + ' piezas', 2.5);
  }
  function triangulos() { return Math.round(PZ.triangulos(grupo)); }

  // ---- panel
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;left:8px;top:8px;z-index:60;width:188px;max-height:92vh;overflow:auto;background:rgba(22,22,34,.86);color:#eef;font:12px/1.35 system-ui,sans-serif;border-radius:8px;padding:8px;display:none;user-select:none';
  document.body.appendChild(caja);
  const botonCss = 'display:block;width:100%;margin:2px 0;padding:4px 6px;border:0;border-radius:5px;background:#3a3c58;color:#fff;font:inherit;text-align:left;cursor:pointer';
  function refrescar() {
    const grupos = [...new Set(CAT.map((c) => c.g))];
    caja.innerHTML = '<b>EDITOR</b> · O o Esc para salir<div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0"><button data-m="poner" style="' + botonCss + ';text-align:center;width:auto;flex:1 1 44%;' + (modo === 'poner' ? 'background:#5b6cff' : '') + '">Colocar</button><button data-m="quitar" style="' + botonCss + ';text-align:center;width:auto;flex:1 1 44%;' + (modo === 'quitar' ? 'background:#c94646' : '') + '">Quitar (T)</button><button data-m="hierba" style="' + botonCss + ';text-align:center;width:auto;flex:1 1 44%;' + (modo === 'hierba' ? 'background:#3f9b4a' : '') + '">Hierba (G)</button><button data-m="gravilla" style="' + botonCss + ';text-align:center;width:auto;flex:1 1 44%;' + (modo === 'gravilla' ? 'background:#a08560' : '') + '">Gravilla (R)</button></div>'
      + (modo === 'quitar' ? '<div id="ed-estado" style="background:#2a2a40;border-radius:5px;padding:5px;margin-bottom:4px">Apunta a una roca o a un objeto</div><div style="opacity:.8">Quitados: ' + (quitados.rocas.length + quitados.fijas.length) + ' rocas · ' + quitados.objetos.length + ' objetos</div>' + (pendientes ? '<button data-a="recargar" style="' + botonCss + ';background:#c94646">Recargar para quitar las rocas</button>' : '') + '<button data-a="devolver" style="' + botonCss + '">Devolver todo lo quitado</button><div style="margin-top:6px;opacity:.75">Clic en un objeto o roca: quitar<br>Ctrl+Z: deshacer</div>' : '')
      + (modo === 'hierba' ? '<div style="background:#2a2a40;border-radius:5px;padding:5px;margin-bottom:4px">' + (hierba ? 'Arrastra para pintar hierba.<br><b>Mayús</b> (o la casilla) = borrar hierba.' : 'La hierba está apagada en este mundo.') + '</div><div style="opacity:.7">Tamaño de brocha</div>' + [[3, 'Pequeña · 3 m'], [6, 'Media · 6 m'], [12, 'Grande · 12 m']].map(([r, n]) => '<button data-r="' + r + '" style="' + botonCss + (radioH === r ? ';background:#3f9b4a' : '') + '">' + n + '</button>').join('') + '<label style="display:block;margin-top:6px"><input type="checkbox" data-bo ' + (ultimaBorra ? 'checked' : '') + '> borrar en vez de pintar</label><div style="opacity:.8;margin-top:4px">Trazos: ' + trazos.length + '</div><button data-a="vaciarH" style="' + botonCss + '">Quitar todo lo pintado</button><div style="margin-top:6px;opacity:.75">Ctrl+Z: deshacer el último trazo<br>La hierba no crece en caminos, agua, rocas ni cuestas.</div>' : '')
      + (modo === 'gravilla' ? '<div style="background:#2a2a40;border-radius:5px;padding:5px;margin-bottom:4px">Arrastra para dibujar una cinta de camino.<br><b>Mayús+clic</b> sobre una cinta la borra.</div><div style="opacity:.7">Ancho</div>' + [[2, 'Fina · 2 m'], [3.5, 'Media · 3,5 m'], [5, 'Ancha · 5 m']].map(([r, n]) => '<button data-ag="' + r + '" style="' + botonCss + (anchoG === r ? ';background:#a08560' : '') + '">' + n + '</button>').join('') + '<div style="opacity:.7;margin-top:4px">Material</div>' + [['g', 'Gravilla gris'], ['t', 'Tierra']].map(([k, n]) => '<button data-kg="' + k + '" style="' + botonCss + (tipoG === k ? ';background:#a08560' : '') + '">' + n + '</button>').join('') + '<div style="opacity:.8;margin-top:4px">Cintas: ' + tiras.length + '</div><button data-a="vaciarG" style="' + botonCss + '">Quitar todas las cintas</button><div style="margin-top:6px;opacity:.75">Ctrl+Z: deshacer<br>Bajo la cinta no crece hierba.<br>Solo dibujo: el agarre del coche no cambia.</div>' : '')
      + (modo !== 'poner' ? '' : '<span style="opacity:.8">' + grupo.children.length + ' piezas · ~' + (triangulos() / 1000).toFixed(1) + ' k tris</span>'
      + grupos.map((g) => '<div style="margin-top:6px;opacity:.7">' + g + '</div>' + CAT.filter((c) => c.g === g).map((c) => '<button data-p="' + c.id + '" style="' + botonCss + (c.id === elegida ? ';background:#5b6cff' : '') + '">' + c.n + '</button>').join('')).join('')
      + '<label style="display:block;margin-top:8px"><input type="checkbox" data-az ' + (azar ? 'checked' : '') + '> giro y tamaño al azar</label>'
      + '<div style="margin-top:6px"><button data-a="atras" style="' + botonCss + '">Deshacer (Ctrl+Z)</button><button data-a="guardar" style="' + botonCss + '">Guardar archivo</button><button data-a="vaciar" style="' + botonCss + '">Borrar todo</button></div>'
      + '<div style="margin-top:8px;opacity:.75">Clic: colocar · Mayús+clic: borrar<br>Clic derecho y arrastrar: girar vista<br>W A S D: mover · Q / E: bajar / subir<br>Rueda: acercar · Z / X: girar pieza<br>+ / −: tamaño · Mayús: ir rápido</div>');
  }
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('button'), c = e.target.closest('input');
    if (c && c.dataset.az !== undefined) { azar = c.checked; return; }
    if (c && c.dataset.bo !== undefined) { ultimaBorra = c.checked; return; }
    if (!b) return;
    if (b.dataset.p) { elegida = b.dataset.p; semilla = 1 + Math.floor(Math.random() * 900); hacerFantasma(); refrescar(); }
    else if (b.dataset.m) { modo = b.dataset.m; golpe = null; aro.visible = false; if (fantasma) fantasma.visible = modo === 'poner' && !!pos; refrescar(); }
    else if (b.dataset.r) { radioH = +b.dataset.r; refrescar(); }
    else if (b.dataset.ag) { anchoG = +b.dataset.ag; refrescar(); }
    else if (b.dataset.kg) { tipoG = b.dataset.kg; refrescar(); }
    else if (b.dataset.a === 'vaciarG') { if (tiras.length && confirm('¿Quitar todas las cintas de gravilla y tierra?')) { tiras.length = 0; reconstruirG(); guardarG(); aplicarHierba(); deshacer.length = 0; refrescar(); } }
    else if (b.dataset.a === 'vaciarH') { if (trazos.length && confirm('¿Quitar todos los trazos de hierba?')) { trazos.length = 0; rehacerRejilla(); guardarH(); aplicarHierba(); deshacer.length = 0; refrescar(); } }
    else if (b.dataset.a === 'recargar') location.reload();
    else if (b.dataset.a === 'devolver') devolverTodo();
    else if (b.dataset.a === 'atras') atras();
    else if (b.dataset.a === 'guardar') descargar();
    else if (b.dataset.a === 'vaciar') { if (grupo.children.length && confirm('¿Borrar las ' + grupo.children.length + ' piezas colocadas?')) { for (const o of [...grupo.children]) { grupo.remove(o); deshacer.push({ op: 'borrar', o }); } guardarLocal(); refrescar(); } }
  });
  caja.addEventListener('pointerdown', (e) => e.stopPropagation());

  // ---- entrar y salir
  function abrir() {
    if (activo) return; activo = true;
    const d = new THREE.Vector3(); camera.getWorldDirection(d);
    cam.x = camera.position.x; cam.z = camera.position.z; cam.y = Math.max(camera.position.y + 12, hMalla(cam.x, cam.z) + 22); cam.yaw = Math.atan2(d.x, d.z); cam.pitch = -0.95;
    alEntrar && alEntrar(); caja.style.display = 'block'; refrescaMarcas(); marcas.visible = true; refrescar(); hacerFantasma(); decir && decir('Editor: elige una pieza a la izquierda', 3);
  }
  function cerrar() { if (!activo) return; activo = false; pintando = false; trazoG = null; aro.scale.setScalar(1); caja.style.display = 'none'; marcas.visible = false; aro.visible = false; if (fantasma) { scene.remove(fantasma); fantasma = null; } guardarLocal(); alSalir && alSalir(); }

  // ---- entradas (en captura sobre la ventana: así el juego no las ve mientras se edita)
  let giraVista = false, ultimaBorra = false;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyO' && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.stopImmediatePropagation(); activo ? cerrar() : abrir(); return; }
    if (!activo) return;
    if (/^F\d+$/.test(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { cerrar(); return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); atras(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyT') { modo = modo === 'poner' ? 'quitar' : 'poner'; golpe = null; aro.visible = false; ponerFantasma(); refrescar(); }
    else if (e.code === 'KeyG') { modo = modo === 'hierba' ? 'poner' : 'hierba'; golpe = null; aro.visible = false; aro.scale.setScalar(1); ponerFantasma(); refrescar(); }
    else if (e.code === 'KeyR') { modo = modo === 'gravilla' ? 'poner' : 'gravilla'; golpe = null; aro.visible = false; aro.scale.setScalar(1); ponerFantasma(); refrescar(); }
    else if (e.code === 'KeyZ') { giro -= 0.26; azar = false; refrescar(); ponerFantasma(); }
    else if (e.code === 'KeyX') { giro += 0.26; azar = false; refrescar(); ponerFantasma(); }
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') { esc = Math.min(6, esc * 1.12); ponerFantasma(); }
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') { esc = Math.max(0.2, esc / 1.12); ponerFantasma(); }
    else teclas.add(e.code);
    e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { teclas.delete(e.code); }, true);
  addEventListener('blur', () => teclas.clear());
  const sobreLienzo = (e) => activo && e.target === canvas;
  addEventListener('pointerdown', (e) => {
    if (!sobreLienzo(e)) return; e.stopImmediatePropagation(); e.preventDefault();
    if (e.button === 2) { giraVista = true; ultimo = e; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* */ } return; }
    if (e.button === 0) { apuntar(e); if (modo === 'gravilla') { if (e.shiftKey) borrarCinta(); else if (pos) trazoG = [[pos.x, pos.z]]; } else if (modo === 'hierba') { pintando = true; ultimoSello = null; nTrazo = 0; pintarEn(pos, e.shiftKey || ultimaBorra); } else if (e.shiftKey && modo === 'poner') borrarBajoCursor(); else poner(); }
  }, true);
  addEventListener('pointermove', (e) => {
    if (!activo || (e.target !== canvas && !giraVista)) return;
    if (giraVista) { e.stopImmediatePropagation(); cam.yaw -= (e.clientX - ultimo.clientX) * 0.005; cam.pitch = Math.max(-1.5, Math.min(0.5, cam.pitch - (e.clientY - ultimo.clientY) * 0.005)); ultimo = e; return; }
    e.stopImmediatePropagation(); apuntar(e); ponerFantasma();
  }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (trazoG) terminarG(); if (pintando) { pintando = false; if (nTrazo) { deshacer.push({ op: 'hierba', n: nTrazo }); guardarH(); aplicarHierba(); refrescar(); } } if (!sobreLienzo(e) && !giraVista) return; if (giraVista && e.button === 2) giraVista = false; e.stopImmediatePropagation(); }, true);
  addEventListener('wheel', (e) => { if (!sobreLienzo(e)) return; e.preventDefault(); e.stopImmediatePropagation(); const d = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); const paso = -e.deltaY * 0.02 * Math.max(1, cam.y - hMalla(cam.x, cam.z) + 4) * 0.12; cam.x += d.x * paso; cam.y += d.y * paso; cam.z += d.z * paso; }, { capture: true, passive: false });
  canvas.addEventListener('contextmenu', (e) => { if (activo) e.preventDefault(); });

  // ---- cámara libre (la llama mundo.js en vez de la del coche)
  function camaraLibre(dt) {
    const rapido = teclas.has('ShiftLeft') || teclas.has('ShiftRight') ? 3 : 1, alto = Math.max(3, cam.y - hMalla(cam.x, cam.z)), v = (6 + alto * 0.7) * rapido * dt;
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    if (teclas.has('KeyW') || teclas.has('ArrowUp')) { cam.x += fx * v; cam.z += fz * v; }
    if (teclas.has('KeyS') || teclas.has('ArrowDown')) { cam.x -= fx * v; cam.z -= fz * v; }
    if (teclas.has('KeyA') || teclas.has('ArrowLeft')) { cam.x += fz * v; cam.z -= fx * v; }
    if (teclas.has('KeyD') || teclas.has('ArrowRight')) { cam.x -= fz * v; cam.z += fx * v; }
    if (teclas.has('KeyE')) cam.y += v; if (teclas.has('KeyQ')) cam.y -= v;
    cam.y = Math.max(cam.y, hMalla(cam.x, cam.z) + 1.5);
    camera.position.set(cam.x, cam.y, cam.z);
    camera.lookAt(cam.x + Math.sin(cam.yaw) * Math.cos(cam.pitch), cam.y + Math.sin(cam.pitch), cam.z + Math.cos(cam.yaw) * Math.cos(cam.pitch));
    if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
    if (ultimo && !giraVista && ultimo.clientX !== undefined) { apuntar(ultimo); ponerFantasma(); }
  }

  if (EXTRA) EXTRA.crearPinos({ scene, camera, grupo });
  if (new URLSearchParams(location.search).has('editor')) setTimeout(abrir, 800);
  return { get activo() { return activo; }, camara: camaraLibre, grupo, datos, abrir, cerrar, descargar, CAT, crear: nuevaPieza, curvar, get n() { return grupo.children.length; } };
}

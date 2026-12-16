// Rampa congelada tal como estaba en el editor el 16-dic-2026
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const azarH = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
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

export { rampa };

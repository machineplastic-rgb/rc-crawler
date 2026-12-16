// SEÑALES DE FLECHA: cuatro modelos, cada uno a derecha (dir = 1) y a izquierda (dir = -1). Cada señal es una sola malla,
// color por vértice y UNA textura de veta en gris (sirve para cualquier color).
// Origen en la base del poste, de cara a +Z. Medidas en metros de juego (rueda = 0,72). Los postes siguen bajo tierra para las cuestas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { veta } from './veta.js';

const azar = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

// base = altura a la que empieza el tablón (veta horizontal, cae entera en un tablón de la textura); null = poste (veta vertical)
export function pintar(g, color, semilla, base = null) {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), p = g.attributes.position, col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2), n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const f = (0.94 + 0.12 * azar(semilla + Math.floor(i / 6))) * (0.82 + 0.18 * Math.min(1, Math.max(0, p.getY(i)) / 1.4));      // más oscuro junto al suelo
    col.set([c.r * f, c.g * f, c.b * f], i * 3);
    const lado = Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i);
    const u = base === null ? (lado + 0.14) * 1.05 + 0.35 : (p.getY(i) - base) * 0.9 + 0.35 + 0.33 * (semilla % 3);
    uv.set([u, (base === null ? p.getY(i) : p.getX(i)) * 0.55 + semilla * 0.21], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export function tabla(puntos, fondo, z, color, semilla, bisel = 0.018, base = null) {
  const s = new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: fondo - bisel * 2, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, z - fondo / 2 + bisel);
  return pintar(g, color, semilla, base);
}
// desconchón o mancha de pintura: polígono irregular, casi plano, a la profundidad z
function mancha(cx, cy, rx, ry, z, color, k, base) {
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 0.45 + 0.75 * azar(k * 7 + i); pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); }
  return tabla(pts, 0.008, z, color, k, 0.001, base);
}
function tornillo(x, y, z, k) {
  const g = new THREE.CylinderGeometry(0.04, 0.048, 0.04, 8).rotateX(Math.PI / 2).translate(x, y, z + 0.015);
  const raya = new THREE.BoxGeometry(0.055, 0.012, 0.008).rotateZ(azar(k) * 3).translate(x, y, z + 0.038);
  return [pintar(g, 0x4a4642, k), pintar(raya, 0x1e1b19, k)];
}
// poste cuadrado, algo irregular, con la testa en bisel clara y un par de grietas
function poste(x, alto, ancho, color, k) {
  const a = ancho / 2;
  const partes = [tabla([[x - a, -0.45], [x + a, -0.45], [x + a * 0.9, alto * 0.45], [x + a * 0.96, alto - 0.1], [x - a * 0.86, alto], [x - a * 0.93, alto * 0.5]], ancho * 0.9, 0, color, k, 0.03)];
  partes.push(tabla([[x - a * 0.74, alto - 0.03], [x + a * 0.8, alto - 0.12], [x + a * 0.8, alto - 0.085], [x - a * 0.74, alto + 0.008]], ancho * 0.7, 0, 0xc79a68, k + 1, 0.004));
  for (const [dx, y, l, j] of [[-0.35, alto - 0.42, 0.34, 0], [0.3, 0.45, 0.5, 1], [-0.1, 0.9, 0.28, 2]])
    partes.push(tabla([[x + dx * a, y], [x + dx * a + 0.014, y + l * 0.5], [x + dx * a + 0.004, y + l], [x + dx * a - 0.006, y + l * 0.45]], 0.006, ancho * 0.45 + 0.002, 0x2e1c10, k + j, 0.001));
  return partes;
}
function malla(partes) {
  const mapa = veta();
  const m = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshLambertMaterial({ vertexColors: true, map: mapa }));
  m.userData.mapa = mapa; m.castShadow = m.receiveShadow = true;
  return m;
}
const BLANCO = 0xf3e9d2;

// la roja sin desconchones de geometría, para la prueba de intemperie (envejecido.js)
export const senalRojaLisa = (d = 1) => roja(d, true);

// 1 · ROJA (la de la referencia): dos listones pintados y desconchados, flecha blanca, poste oscuro con restos de verde
function roja(d, sinManchas = false) {
  const X = (pts) => pts.map(([x, y]) => [d * x, y]);
  const P = poste(0, 2.62, 0.32, 0x8a5732, 1);
  if (!sinManchas) P.push(mancha(0.08, 2.34, 0.07, 0.17, 0.148, 0x6f9a5a, 3, null), mancha(0.11, 2.14, 0.04, 0.09, 0.148, 0x86ad66, 4, null), mancha(-0.07, 2.48, 0.05, 0.06, 0.148, 0x6f9a5a, 5, null));
  const z = 0.2, f = z + 0.05;
  P.push(tabla(X([[-0.72, 1.33], [0.66, 1.31], [1.05, 1.66], [-0.66, 1.645], [-0.74, 1.55], [-0.64, 1.5], [-0.75, 1.42]]), 0.1, z, 0xbf4633, 11, 0.018, 1.33));
  P.push(tabla(X([[-0.69, 1.665], [1.06, 1.675], [0.68, 2.03], [-0.71, 2.045], [-0.63, 1.9], [-0.73, 1.8]]), 0.1, z, 0xc9513b, 12, 0.018, 1.67));
  P.push(tabla(X([[-0.46, 1.585], [0.22, 1.585], [0.22, 1.43], [0.76, 1.675], [0.22, 1.925], [0.22, 1.775], [-0.46, 1.775]]), 0.014, f + 0.005, BLANCO, 13, 0.002, 1.3));
  // pintura saltada: asoma la madera, sobre el rojo y sobre la flecha
  for (const [x, y, w, h, k] of [[-0.56, 1.38, 0.13, 0.045, 20], [0.38, 1.36, 0.17, 0.035, 21], [0.3, 1.99, 0.2, 0.035, 22], [-0.64, 1.76, 0.07, 0.07, 23], [-0.34, 1.95, 0.1, 0.03, 24], [0.87, 1.64, 0.06, 0.05, 25], [-0.5, 1.56, 0.07, 0.025, 26]])
    if (!sinManchas) P.push(mancha(d * x, y, w, h, f, 0xc08a5a, k, 1.3));
  for (const [x, y, w, h, k] of [[-0.42, 1.72, 0.09, 0.04, 30], [0.04, 1.6, 0.11, 0.022, 31], [0.45, 1.8, 0.05, 0.04, 32]])
    if (!sinManchas) P.push(mancha(d * x, y, w, h, f + 0.013, 0xd27a63, k, 1.3));
  for (const [x, w] of [[-0.58, 0.11], [0.84, 0.1]]) P.push(mancha(d * x, 1.657, w, 0.007, f, 0x6a3a26, 34, 1.3));      // la junta entre listones, solo en los extremos
  for (const [x, y, w, h, k] of [[-0.2, 1.4, 0.2, 0.025, 35], [0.55, 1.93, 0.09, 0.03, 36], [-0.55, 1.98, 0.08, 0.02, 37]]) if (!sinManchas) P.push(mancha(d * x, y, w, h, f - 0.001, 0xd98e74, k, 1.3));      // pintura gastada
  P.push(...tornillo(0, 1.86, f + 0.015, 40), ...tornillo(0, 1.45, f + 0.015, 41));
  for (const [x, y, k] of [[-0.3, 1.5, 50], [0.4, 1.85, 51]]) P.push(mancha(d * x, y, 0.16, 0.03, z - 0.055, 0xc08a5a, k, 1.3));      // por detrás
  return malla(P);
}

// 2 · MADERA: un tablón ancho sin pintar, cola de golondrina y tres galones blancos a brocha
function madera(d) {
  const X = (pts) => pts.map(([x, y]) => [d * x, y]);
  const P = poste(0, 2.3, 0.28, 0x9a6a40, 2);
  const z = 0.18, f = z + 0.055;
  P.push(tabla(X([[-0.88, 1.38], [0.6, 1.36], [1.04, 1.74], [0.6, 2.12], [-0.86, 2.09], [-0.62, 1.74]]), 0.11, z, 0xc08c56, 14, 0.026, 1.38));
  for (const [x, j] of [[-0.34, 0], [0.04, 1], [0.42, 2]])
    P.push(tabla(X([[x, 1.5], [x + 0.17, 1.5], [x + 0.38, 1.74], [x + 0.17, 1.98], [x, 1.98], [x + 0.21, 1.74]]), 0.014, f, BLANCO, 15 + j, 0.002, 1.3));
  for (const [x, y, w, h, k] of [[-0.2, 1.62, 0.07, 0.05, 60], [0.2, 1.87, 0.08, 0.04, 61], [0.6, 1.68, 0.05, 0.05, 62]]) P.push(mancha(d * x, y, w, h, f + 0.009, 0xc08c56, k, 1.38));
  P.push(mancha(d * -0.55, 1.95, 0.05, 0.04, f, 0x6b4526, 63, 1.38), mancha(d * 0.05, 1.42, 0.34, 0.008, f, 0x5a371f, 64, 1.38), mancha(d * -0.4, 2.04, 0.28, 0.007, f, 0x5a371f, 65, 1.38));      // nudo y rajas
  P.push(...tornillo(-0.04 * d, 2.02, f, 42), ...tornillo(0.04 * d, 1.44, f, 43));
  return malla(P);
}

// 3 · AMARILLA de circuito: panel ancho sobre dos postes cortos, tres galones oscuros
function amarilla(d) {
  const X = (pts) => pts.map(([x, y]) => [d * x, y]);
  const P = [...poste(-0.72, 1.86, 0.2, 0x86603e, 3), ...poste(0.72, 1.9, 0.2, 0x8c6440, 4)];
  const z = 0.15, f = z + 0.045;
  P.push(tabla([[-1.02, 0.86], [1.0, 0.84], [1.02, 1.3], [-1.0, 1.31]], 0.09, z, 0xe8a92c, 16, 0.016, 0.86));
  P.push(tabla([[-1.0, 1.325], [1.02, 1.315], [1.0, 1.76], [-1.02, 1.75]], 0.09, z, 0xf0b533, 17, 0.016, 1.33));
  for (const [x, j] of [[-0.68, 0], [-0.17, 1], [0.34, 2]])
    P.push(tabla(X([[x, 0.93], [x + 0.2, 0.93], [x + 0.53, 1.31], [x + 0.2, 1.68], [x, 1.68], [x + 0.33, 1.31]]), 0.014, f, 0x33261f, 18 + j, 0.002, 0.8));
  for (const [x, y, w, h, k] of [[-0.86, 0.9, 0.12, 0.05, 70], [0.82, 1.68, 0.13, 0.04, 71], [0.9, 0.93, 0.07, 0.07, 72], [-0.34, 1.7, 0.16, 0.025, 73], [-0.9, 1.5, 0.05, 0.09, 74]]) P.push(mancha(x, y, w, h, f + 0.002, 0xa9763f, k, 0.8));
  P.push(mancha(d * -0.05, 1.3, 0.06, 0.04, f + 0.01, 0xe8a92c, 75, 0.8), mancha(d * 0.62, 1.5, 0.05, 0.05, f + 0.01, 0xf0b533, 76, 0.8));
  for (const x of [-0.72, 0.72]) P.push(...tornillo(x, 1.62, f, 44), ...tornillo(x, 1.02, f, 45));
  return malla(P);
}

// 4 · AZUL sobre tronco: poste redondo con cuerda y dos tablillas largas, un poco torcidas
function azul(d) {
  const P = [];
  const tronco = new THREE.CylinderGeometry(0.13, 0.175, 2.85, 7, 4).translate(0, 0.975, 0), q = tronco.attributes.position;
  for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + 0.025 * Math.sin(q.getY(i) * 2.3));
  tronco.computeVertexNormals();
  P.push(pintar(tronco.toNonIndexed(), 0x7b5233, 5));
  P.push(pintar(new THREE.CylinderGeometry(0.115, 0.128, 0.03, 7).translate(0.025 * Math.sin(2.4 * 2.3), 2.41, 0), 0xd2a873, 6));
  P.push(pintar(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 5).rotateZ(1.1).translate(-0.17 * d, 0.85, 0), 0x6a452a, 7));      // muñón
  for (const [y, k] of [[2.17, 8], [2.24, 9], [2.31, 10]]) P.push(pintar(new THREE.TorusGeometry(0.14, 0.026, 4, 9).rotateX(Math.PI / 2).translate(0.025 * Math.sin(y * 2.3), y, 0), 0xcdb184, k));
  const tablilla = (y, largo, giro, color, k) => {
    const h = 0.19, x0 = -0.32, x1 = largo, parte = [];
    const X = (pts) => pts.map(([x, yy]) => [d * x, y + yy]);
    parte.push(tabla(X([[x0, -h], [x1 - 0.27, -h], [x1, 0], [x1 - 0.27, h], [x0, h], [x0 + 0.08, 0.03]]), 0.09, 0.19, color, k, 0.018, y - h));
    parte.push(tabla(X([[0.14, -0.04], [x1 - 0.5, -0.04], [x1 - 0.5, -0.11], [x1 - 0.27, 0], [x1 - 0.5, 0.11], [x1 - 0.5, 0.04], [0.14, 0.04]]), 0.014, 0.24, BLANCO, k + 1, 0.002, y - h));
    parte.push(mancha(d * (x1 - 0.42), y - 0.14, 0.13, 0.028, 0.245, 0xb99068, k + 2, y - h), mancha(d * -0.22, y + 0.12, 0.08, 0.035, 0.245, 0xb99068, k + 3, y - h));
    parte.push(...tornillo(0, y, 0.235, k + 4));
    for (const g of parte) g.translate(0, -y, 0).rotateZ(giro * d).translate(0, y, 0);
    return parte;
  };
  P.push(...tablilla(1.9, 1.2, 0.075, 0x2f7f93, 80), ...tablilla(1.42, 0.95, -0.055, 0x4a98a6, 90));
  return malla(P);
}

export const SENALES = [['roja', 'Flecha roja', roja], ['madera', 'Flecha de madera', madera], ['amarilla', 'Panel amarillo', amarilla], ['azul', 'Flechas azules', azul]];
export const senal = (i, dir = 1) => SENALES[i][2](dir);

// para el visor: un modelo (izquierda y derecha) o las ocho juntas
export function senalPar(i) {
  const g = new THREE.Group();
  for (const [dir, x] of [[-1, -1.6], [1, 1.6]]) { const s = senal(i, dir); s.position.x = x; g.add(s); }
  g.userData = { sitio: { x: 0, z: -3.5, giro: 0.1 }, vista: { dist: 9, alto: 1.3 }, cocheEn: { x: 3.8, z: -1, giro: -2.6 } };
  return g;
}
export function senalesTodas() {
  const g = new THREE.Group();
  SENALES.forEach((_, i) => [[-1, 1.8], [1, -2]].forEach(([dir, z]) => { const s = senal(i, dir); s.position.set((i - 1.5) * 3.2, 0, z); g.add(s); }));
  g.userData = { sitio: { x: 0, z: -4, giro: 0 }, vista: { dist: 17, alto: 1.2 }, cocheEn: { x: 8.5, z: -3, giro: -1.9 } };
  return g;
}

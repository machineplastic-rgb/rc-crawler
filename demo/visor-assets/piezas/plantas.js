// PLANTAS Y ÁRBOLES PINTADOS (14-dic). Hojas dibujadas a pincel con RECORTE: tarjetas planas con muy pocos triángulos.
// Copas y arbustos: luz de «nube pintada» (cada tarjeta se ilumina como la forma redonda a la que pertenece).
import * as THREE from 'three';
import { textura, pintar, SIN_PINTAR } from './pintado.js';

let n0 = 1;
const azar = (a = 0, b = 1) => { const s = Math.sin(n0++ * 91.731 + 3.1) * 47453.5453; return a + (b - a) * (s - Math.floor(s)); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const materiales = {};
function hoja(nombre, { color = false } = {}) {
  const k = nombre + color;
  if (!materiales[k]) {
    const map = textura(nombre, 'png');
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: color, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 });
    // las dos caras usan la MISMA normal (la de la forma madre): si no, la cara de atrás sale negra
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
    m.customProgramCacheKey = () => 'hoja' + (color ? '_c' : '');
    materiales[k] = m;
  }
  return materiales[k];
}
function malla(t, mat) {
  const g = new THREE.BufferGeometry();
  for (const [n, a, k] of [['position', t.pos, 3], ['normal', t.nor, 3], ['uv', t.uv, 2], ['color', t.col, 3]]) if (a.length) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.sinColision = true; m.userData.mapa = mat.map;
  return m;
}
const nuevo = () => ({ pos: [], nor: [], uv: [], col: [] });
// cuatro esquinas + trozo de la textura [u0,u1]x[v0,v1]
function tarjeta(t, q, u0, u1, v0, v1, normales, color) {
  const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    t.pos.push(q[i].x, q[i].y, q[i].z); const n = normales[i]; t.nor.push(n.x, n.y, n.z); t.uv.push(...uvs[i]);
    if (color) t.col.push(color.r, color.g, color.b);
  }
}

// ---- MATA DE HIERBA: 6 tarjetas curvadas en estrella (36 triángulos). seca = la dorada
export function mataPintada(seca = false, alto = 1.4) {
  const t = nuevo(), u0 = seca ? 0.5 : 0, u1 = u0 + 0.5;
  n0 = seca ? 31 : 11;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI + azar(-0.2, 0.2), lado = V(Math.cos(a), 0, Math.sin(a)), frente = V(-lado.z, 0, lado.x).multiplyScalar(i % 2 ? 1 : -1);
    const h = alto * azar(0.75, 1.08), an = h * 0.62, pie = frente.clone().multiplyScalar(azar(0, 0.16) * alto).addScaledVector(lado, azar(-0.12, 0.12) * alto);
    for (let k = 0; k < 3; k++) {
      const p = (s, j) => pie.clone().addScaledVector(lado, s * an * (0.7 + 0.1 * j)).addScaledVector(frente, h * 0.32 * (j / 3) ** 2).setY(h * j / 3);
      const n = (j) => V(0, 1, 0).addScaledVector(frente, 0.35 + 0.2 * j).normalize();
      tarjeta(t, [p(-1, k), p(1, k), p(1, k + 1), p(-1, k + 1)], u0, u1, k / 3, (k + 1) / 3, [n(k), n(k), n(k + 1), n(k + 1)]);
    }
  }
  const g = new THREE.Group(), m = malla(t, hoja('mata')); m.castShadow = false; g.add(m); return g;
}

// ---- COPA: tarjetas sobre un elipsoide; la normal sale del centro (luz de la forma entera) y abajo va más oscura
function copa(t, c, rx, ry, rz, n, tam, tinte, plano = 0) {
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + azar(-0.3, 0.3), f = azar(0.62, 1);
    const d = V(Math.cos(a) * r, y, Math.sin(a) * r), p = V(d.x * rx * f, d.y * ry * f, d.z * rz * f).add(c);
    const cara = d.clone().add(V(azar(-0.5, 0.5), azar(-0.3, 0.6) + plano, azar(-0.5, 0.5))).normalize();
    const e1 = V(-cara.z, 0, cara.x).normalize(), e2 = V().crossVectors(cara, e1), g = azar(0, 6.28), s = tam * azar(0.75, 1.2) / 2;
    const x = e1.clone().multiplyScalar(Math.cos(g)).addScaledVector(e2, Math.sin(g)).multiplyScalar(s), z = V().crossVectors(cara, x.clone().normalize()).multiplyScalar(s);
    const q = [p.clone().sub(x).sub(z), p.clone().add(x).sub(z), p.clone().add(x).add(z), p.clone().sub(x).add(z)];
    const normales = q.map((v) => V((v.x - c.x) / (rx * rx), (v.y - c.y) / (ry * ry) + 0.45 / ry, (v.z - c.z) / (rz * rz)).normalize());
    const luz = 0.62 + 0.5 * (d.y * 0.5 + 0.5) + azar(-0.07, 0.07);
    tarjeta(t, q, 0, 1, 0, 1, normales, tinte.clone().multiplyScalar(luz));
  }
}
const VERDE = new THREE.Color(1.05, 1.08, 0.95), AMARILLO = new THREE.Color(2.1, 1.35, 0.55), ROJIZO = new THREE.Color(2.3, 0.72, 0.5);
export function arbusto(semilla = 1) {
  const t = nuevo(); n0 = semilla * 97;
  const tinte = semilla === 3 ? AMARILLO : VERDE;
  copa(t, V(0, 0.75, 0), 1.25, 0.95, 1.15, 44, 0.95, tinte);
  copa(t, V(0.95, 0.45, 0.35), 0.75, 0.6, 0.75, 20, 0.75, tinte);
  copa(t, V(-0.85, 0.5, -0.3), 0.8, 0.65, 0.75, 20, 0.75, tinte);
  const g = new THREE.Group(); g.add(malla(t, hoja('ramillete', { color: true }))); return g;
}

// ---- ÁRBOLES: tronco que se afina y se tuerce, pintado con la corteza
function tronco(partes, puntos, r0, r1, lados, color) {
  const pos = [], col = [];
  let antes = null;
  for (let i = 0; i < puntos.length; i++) {
    const k = i / (puntos.length - 1), r = r0 + (r1 - r0) * k + (i === 0 ? r0 * 0.45 : 0);
    const d = V().subVectors(puntos[Math.min(i + 1, puntos.length - 1)], puntos[Math.max(i - 1, 0)]).normalize(), x = V().crossVectors(d, V(0, 0, 1)).normalize(), z = V().crossVectors(x, d);
    const aro = Array.from({ length: lados }, (_, j) => { const a = j / lados * Math.PI * 2; return puntos[i].clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(z, Math.sin(a) * r); });
    if (antes) for (let j = 0; j < lados; j++) {
      const q = [antes[j], antes[(j + 1) % lados], aro[(j + 1) % lados], aro[j]];
      for (const m of [0, 2, 1, 0, 3, 2]) { pos.push(q[m].x, q[m].y, q[m].z); col.push(color.r, color.g, color.b); }
    }
    antes = aro;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; partes.add(m);
  return m;
}
// colisión: un prisma alrededor del tronco (la copa no choca)
function solido(r, h) {
  const pos = [], idx = [], N = 6;
  for (const y of [-0.3, h]) for (let j = 0; j < N; j++) pos.push(Math.cos(j / N * 6.283) * r, y, -Math.sin(j / N * 6.283) * r);
  for (let j = 0; j < N; j++) { const k = (j + 1) % N; idx.push(j, k, k + N, j, k + N, j + N); }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
export function arbolHoja(cual = 0) {
  const g = new THREE.Group(), t = nuevo(); n0 = cual * 53 + 7;
  const tinte = [VERDE, AMARILLO, ROJIZO][cual % 3], gris = new THREE.Color(0x8d6a4a);
  const eje = [V(0, -0.3, 0), V(0.05, 1.6, 0.02), V(-0.22, 3.3, 0.1), V(0.05, 4.9, -0.05), V(0.15, 6.0, 0)];
  tronco(g, eje, 0.42, 0.12, 9, gris);
  const ramas = [[eje[2], V(-1.7, 4.8, 0.4)], [eje[2], V(1.5, 5.0, -0.7)], [eje[3], V(0.7, 6.2, 1.2)]];
  for (const [a, b] of ramas) tronco(g, [a, a.clone().lerp(b, 0.5).add(V(0, 0.25, 0)), b], 0.19, 0.05, 7, gris);
  g.children.forEach((m) => pintar(m, 'corteza'));
  copa(t, V(0.1, 6.5, 0), 2.1, 1.6, 2.0, 74, 1.35, tinte);
  copa(t, V(-1.9, 5.1, 0.4), 1.4, 1.05, 1.35, 36, 1.15, tinte);
  copa(t, V(1.7, 5.3, -0.7), 1.35, 1.0, 1.3, 34, 1.15, tinte);
  copa(t, V(0.7, 6.0, 1.45), 1.1, 0.85, 1.1, 24, 1.0, tinte);
  g.add(malla(t, hoja('ramillete', { color: true })));
  g.userData = { duro: solido(0.45, 4), sitio: { x: 0, z: -9, giro: 0.4 }, vista: { dist: 22, alto: 4 } };
  return g;
}
// PINO ROJO (akamatsu): tronco rojizo torcido y copas en pisos aplastados
export function pinoRojo(cual = 0) {
  const g = new THREE.Group(), t = nuevo(); n0 = cual * 71 + 19;
  const rojo = new THREE.Color(0xa85a3a), s = cual ? -1 : 1, tinte = new THREE.Color(1.1, 1.1, 1);
  const eje = [V(0, -0.3, 0), V(0.3 * s, 1.8, 0.05), V(0.1 * s, 3.8, -0.1), V(-0.55 * s, 5.6, 0), V(-0.3 * s, 7.2, 0.1)];
  tronco(g, eje, 0.38, 0.1, 9, rojo);
  const pisos = [[eje[2], V(1.9 * s, 4.7, 0.4), 1.6], [eje[3], V(-2.1 * s, 6.1, -0.4), 1.5], [eje[3], V(1.3 * s, 6.7, -0.8), 1.25], [eje[4], V(-0.2 * s, 7.7, 0.15), 1.8]];
  for (const [a, b, r] of pisos) {
    tronco(g, [a, a.clone().lerp(b, 0.55).add(V(0, -0.15, 0)), b.clone().add(V(0, -0.2, 0))], 0.15, 0.045, 7, rojo);
    copa(t, b, r, r * 0.34, r * 0.9, Math.round(26 * r), 1.05, tinte, 0.9);
  }
  g.children.forEach((m) => pintar(m, 'corteza'));
  g.add(malla(t, hoja('pinaza', { color: true })));
  g.userData = { duro: solido(0.4, 4), sitio: { x: 0, z: -10, giro: 0.4 }, vista: { dist: 24, alto: 4.5 } };
  return g;
}

// ---- HOJAS CAÍDAS: un corro de hojas secas casi planas (sin colisión)
export function hojasCaidas(semilla = 1) {
  const t = nuevo(); n0 = semilla * 37;
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996, r = 1.7 * Math.sqrt((i + 0.5) / 34) * azar(0.8, 1.2), c = V(Math.cos(a) * r, azar(0.03, 0.09), Math.sin(a) * r);
    const g = azar(0, 6.28), s = azar(0.16, 0.3), x = V(Math.cos(g) * s, azar(-0.05, 0.08), Math.sin(g) * s), z = V(-Math.sin(g) * s, azar(-0.05, 0.08), Math.cos(g) * s);
    const u0 = azar() > 0.5 ? 0.5 : 0, q = [c.clone().sub(x).add(z), c.clone().add(x).add(z), c.clone().add(x).sub(z), c.clone().sub(x).sub(z)];
    tarjeta(t, q, u0, u0 + 0.5, 0, 1, [V(0, 1, 0), V(0, 1, 0), V(0, 1, 0), V(0, 1, 0)], new THREE.Color(1, 1, 1).multiplyScalar(azar(0.75, 1.15)));
  }
  const g = new THREE.Group(), m = malla(t, hoja('hojarasca', { color: true })); m.castShadow = false; g.add(m); return g;
}

// ---- plantas que ya existían: se les cambia el dibujo de las hojas
export function pintarPlanta(o, id) {
  if (SIN_PINTAR) return o;
  const nombre = { fuki: 'fuki', zarza: 'hoja_zarza' }[id];
  if (nombre) o.traverse((q) => { if (q.isMesh && q.material.map) { q.material = hoja(nombre); if (id === 'fuki') q.material.emissiveIntensity = 0.5; q.userData.mapa = q.material.map; } });
  if (id === 'brotes') pintar(o, 'goma', { repite: 0.6 });
  if (id === 'setas' || id === 'bellota') {
    // los sombreros ya llevan su textura: se marcan para que las motas no la tapen (salían blancos)
    o.traverse((q) => { if (q.isMesh && q.material.map) q.userData.pintado = true; });
    pintar(o, 'goma', { repite: 0.5 });
  }
  return o;
}

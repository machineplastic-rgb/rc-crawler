// BANDERINES: tres postes distintos (tronco, escuadrado con tornapunta y rayado), cuerda que cuelga y triángulos de tela
// que se mecen con el viento (lo calcula la tarjeta gráfica: ni un dibujo de más). Dos mallas: postes (con colisión) y tela+cuerda (sin ella).
// Origen en el suelo; el recorrido va a lo largo de X. Los postes siguen bajo tierra para las cuestas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tabla, pintar } from './senal.js';
import { veta } from './veta.js';
import { uT, uViento } from './viento.js';
import { textura, SIN_PINTAR } from './pintado.js';

const ALTO_CUERDA = 3.2, CAIDA = 0.45;
const azar = (n) => { const s = Math.sin(n * 57.3 + 7.7) * 43758.5453; return s - Math.floor(s); };

// ---------- postes (en x = 0)
const cuerdaLiada = (r, y = ALTO_CUERDA) => [-0.055, 0, 0.055].map((dy, i) => pintar(new THREE.TorusGeometry(r, 0.028, 4, 9).rotateX(Math.PI / 2).translate(0, y + dy, 0), 0xcdb184, 20 + i));
function tronco() {
  const g = new THREE.CylinderGeometry(0.11, 0.165, 4.05, 7, 5).translate(0, 1.425, 0), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + 0.03 * Math.sin(q.getY(i) * 1.9));
  g.computeVertexNormals();
  return [pintar(g.toNonIndexed(), 0x7b5233, 1),
    pintar(new THREE.CylinderGeometry(0.095, 0.108, 0.035, 7).translate(0.03 * Math.sin(3.45 * 1.9), 3.46, 0), 0xd2a873, 2),
    pintar(new THREE.CylinderGeometry(0.03, 0.05, 0.2, 5).rotateZ(-1.0).translate(0.19, 1.45, 0), 0x6a452a, 3),
    pintar(new THREE.CylinderGeometry(0.025, 0.042, 0.14, 5).rotateZ(1.2).translate(-0.16, 2.35, 0.03), 0x6a452a, 4),
    ...cuerdaLiada(0.125)];
}
function escuadrado() {
  const P = [tabla([[-0.13, -0.6], [0.13, -0.6], [0.115, 1.6], [0.12, 3.4], [-0.115, 3.42], [-0.125, 1.4]], 0.23, 0, 0x96683f, 2, 0.028)];
  P.push(tabla([[-0.17, 3.4], [0.17, 3.39], [0.12, 3.52], [-0.12, 3.53]], 0.31, 0, 0x4d4540, 3, 0.02));      // capuchón
  // tornapunta por detrás, clavada al poste
  P.push(pintar(new THREE.BoxGeometry(0.14, 2.0, 0.12).rotateX(0.5).translate(0, 0.62, -0.57), 0x7d5434, 5));
  P.push(pintar(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 7).rotateX(Math.PI / 2).translate(0, 1.45, 0), 0x4a4642, 6));
  return [...P, ...cuerdaLiada(0.16)];
}
function rayado() {
  const P = [], tramo = 0.42;
  for (let i = 0; i < 9; i++) {
    const y0 = -0.45 + i * tramo, y1 = Math.min(y0 + tramo, 3.3);
    P.push(tabla([[-0.135, y0], [0.135, y0], [0.135, y1], [-0.135, y1]], 0.25, 0, i % 2 ? 0xc8372a : 0xece2cc, 1 + i % 3, 0.014));
  }
  P.push(pintar(new THREE.ConeGeometry(0.19, 0.26, 4).rotateY(Math.PI / 4).translate(0, 3.43, 0), 0xc8372a, 4));
  for (const [x, y, k] of [[-0.06, 0.55, 1], [0.07, 1.3, 2], [-0.08, 2.2, 3], [0.05, 0.1, 4]])      // pintura saltada
    P.push(tabla([[x - 0.04, y], [x + 0.02, y - 0.03], [x + 0.05, y + 0.05 + 0.05 * azar(k)], [x - 0.02, y + 0.08]], 0.006, 0.128, 0xa87b52, k, 0.001));
  return [...P, ...cuerdaLiada(0.175)];
}
export const POSTES = { tronco, escuadrado, rayado };

// ---------- cuerda y tela: color liso y 'aVuela' = hacia dónde empuja el viento (la longitud es cuánto)
function suelta(puntos, color, vuela, uv) {
  const g = new THREE.BufferGeometry().setFromPoints(puntos);
  g.computeVertexNormals();
  const n = puntos.length, c = new THREE.Color(color), col = new Float32Array(n * 3), v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); v.set(vuela[i], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aVuela', new THREE.BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const COLORES = [0xd0493a, 0xf3e9d2, 0xd0493a, 0xee9a5a];
function tramoDeCuerda(a, b, desde) {
  const partes = [], largo = a.distanceTo(b);
  const en = (t) => a.clone().lerp(b, t).setY(THREE.MathUtils.lerp(a.y, b.y, t) - CAIDA * 4 * t * (1 - t));
  const eje = b.clone().sub(a).setY(0).normalize(), lado = new THREE.Vector3(-eje.z, 0, eje.x);
  const peso = (w) => [lado.x * w, 0, lado.z * w];
  // cuerda: cinta en cruz, se mueve poco
  const S = 14, pts = [], vu = [], uvc = [];
  for (let i = 0; i < S; i++) {
    const t0 = i / S, t1 = (i + 1) / S, p = en(t0), q = en(t1), w0 = 0.25 * 4 * t0 * (1 - t0), w1 = 0.25 * 4 * t1 * (1 - t1);
    for (const d of [new THREE.Vector3(0, 0.022, 0), lado.clone().multiplyScalar(0.022)]) {
      pts.push(p.clone().add(d), p.clone().sub(d), q.clone().add(d), q.clone().add(d), p.clone().sub(d), q.clone().sub(d));
      for (const w of [w0, w0, w1, w1, w0, w1]) vu.push(peso(w));
      const u0 = (i % 4) / 4 + 0.01, u1 = (i % 4) / 4 + 0.24;
      uvc.push(u0, 0.42, u0, 0.08, u1, 0.42, u1, 0.42, u0, 0.08, u1, 0.08);
    }
  }
  partes.push(suelta(pts, 0xcdb184, vu, uvc));
  // banderines: triángulos en 4 franjas para que la tela ondee
  const N = Math.max(3, Math.round((largo - 0.7) / 0.62)), F = 4, medio = 0.23 / largo;
  for (let i = 0; i < N; i++) {
    const t = (0.42 + (largo - 0.84) * i / (N - 1)) / largo, izq = en(t - medio), der = en(t + medio);
    const alto = 0.52 + 0.06 * azar(desde + i), base = 0.25 * 4 * t * (1 - t);
    const punta = izq.clone().lerp(der, 0.5).add(new THREE.Vector3(0, -alto, 0)).addScaledVector(lado, 0.06 * Math.sin(i * 2.3 + desde));
    const fila = (r) => [izq.clone().lerp(punta, r / F), der.clone().lerp(punta, r / F)];
    const p = [], v = [], t2 = [], cual = Math.floor(azar(desde * 7 + i * 3 + 2) * 4);      // nueva, manchada, agujereada o muy rota
    const U = (r, lado) => (cual + (lado ? 1 - 0.5 * r / F : 0.5 * r / F)) / 4, W = (r) => 1 - 0.5 * r / F;
    for (let r = 0; r < F; r++) {
      const [a0, b0] = fila(r), [a1, b1] = fila(r + 1), w0 = base + Math.pow(r / F, 1.25), w1 = base + Math.pow((r + 1) / F, 1.25);
      p.push(a0, a1, b0); v.push(peso(w0), peso(w1), peso(w0)); t2.push(U(r, 0), W(r), U(r + 1, 0), W(r + 1), U(r, 1), W(r));
      if (r < F - 1) { p.push(b0, a1, b1); v.push(peso(w0), peso(w1), peso(w1)); t2.push(U(r, 1), W(r), U(r + 1, 0), W(r + 1), U(r + 1, 1), W(r + 1)); }
    }
    partes.push(suelta(p, COLORES[(desde + i) % COLORES.length], v, t2));
  }
  return partes;
}

const VIENTO_GLSL = `uniform float uT, uViento;
attribute vec3 aVuela;
`;
function ondear(sh) {
  sh.uniforms.uT = uT; sh.uniforms.uViento = uViento;
  sh.vertexShader = VIENTO_GLSL + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float w = length(aVuela);
  if (w > 0.0) {
    float fase = uT * 3.1 - (position.x + position.z) * 1.6 + position.y * 2.2 + modelMatrix[3].x * 0.3;
    float racha = 0.7 + 0.3 * sin(uT * 0.55 + position.x * 0.25);
    transformed += aVuela * uViento * racha * (0.2 * sin(fase) + 0.07 * sin(fase * 2.1) + 0.05);
    transformed.y += w * uViento * racha * 0.07 * (0.6 + 0.4 * sin(fase * 0.8));
  }`);
}

// sitios = lista de [tipo de poste, x, z]; la cuerda une cada poste con el siguiente
function montar(sitios) {
  const g = new THREE.Group(), duros = [], telas = [];
  for (const [tipo, x, z] of sitios) for (const p of POSTES[tipo]()) duros.push(p.translate(x, 0, z));
  for (let i = 1; i < sitios.length; i++) {
    const a = new THREE.Vector3(sitios[i - 1][1], ALTO_CUERDA, sitios[i - 1][2]), b = new THREE.Vector3(sitios[i][1], ALTO_CUERDA, sitios[i][2]);
    telas.push(...tramoDeCuerda(a, b, (i - 1) * 9));
  }
  const mapa = veta();
  const postes = new THREE.Mesh(mergeGeometries(duros), new THREE.MeshLambertMaterial({ vertexColors: true, map: mapa }));
  postes.userData.mapa = mapa; postes.castShadow = postes.receiveShadow = true;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x1a0c08 }), fondo = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  if (!SIN_PINTAR) for (const m of [mat, fondo]) { m.map = textura('banderolas', 'png'); m.alphaTest = 0.5; }
  for (const m of [mat, fondo]) { m.onBeforeCompile = ondear; m.customProgramCacheKey = () => 'banderin_viento'; }
  const tela = new THREE.Mesh(mergeGeometries(telas), mat);
  tela.customDepthMaterial = fondo; tela.castShadow = true; tela.userData.mapa = mat.map; tela.userData.sinColision = true;
  g.add(postes, tela);
  return g;
}

export const banderinesTramo = (tipo) => montar([[tipo, -2.8, 0], [tipo, 2.8, 0]]);
export function banderines() {
  const g = montar([['tronco', -5.4, -0.3], ['escuadrado', 0, 0.5], ['rayado', 5.2, -0.6]]);
  g.userData = { sitio: { x: 0, z: -4.5, giro: 0.05 }, vista: { dist: 17, alto: 1.6 }, cocheEn: { x: 9, z: -2, giro: -2.2 } };
  return g;
}

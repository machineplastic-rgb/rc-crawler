// PIÑA CERRADA de pino japonés (akamatsu), tumbada: corta y rechoncha, pocas escamas en rombo, rabito y dos parejas de agujas.
// Una sola malla, color por vértice, sin textura. Origen en el suelo, bajo el centro.
import * as THREE from 'three';

const LARGO = 0.62, N = 7, FILAS = 6, GORDO = 0.23;
const radio = (t) => GORDO * Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * t)), 0.7) * (1 - 0.22 * t);      // ancha junto al rabito, punta roma
function punto(t, a, sale = 0) {
  const r = radio(t) + sale;
  return new THREE.Vector3(Math.cos(a) * r, t * LARGO, -Math.sin(a) * r);
}

export function pinaCerrada() {
  const pos = [], col = [];
  const tri = (a, b, c, ka, kb = ka, kc = ka) => { pos.push(...a.toArray(), ...b.toArray(), ...c.toArray()); for (const k of [ka, kb, kc]) { const x = new THREE.Color(k); col.push(x.r, x.g, x.b); } };
  const fila = (j) => Math.min(1, Math.max(0, j / FILAS)), angulo = (j, i) => (i + j * 0.5) / N * Math.PI * 2;
  for (let j = 0; j <= FILAS; j++) for (let i = 0; i < N; i++) {
    const B = punto(fila(j - 1), angulo(j - 1, i + 1)), L = punto(fila(j), angulo(j, i)), R = punto(fila(j), angulo(j, i + 1)), T = punto(fila(j + 1), angulo(j + 1, i));
    const C = punto(fila(j), angulo(j, i + 0.5), 0.03);      // el botón de cada escama
    for (const [a, b] of [[B, R], [R, T], [T, L], [L, B]]) if (a.distanceToSquared(b) > 1e-6) tri(a, b, C, 0x5e412c, 0x5e412c, 0xbe9670);
  }
  const g = new THREE.BufferGeometry();
  const cuerpo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cuerpo.rotateZ(-Math.PI / 2 + 0.12).translate(-LARGO / 2, GORDO * 0.93, 0);      // tumbada, la punta algo baja
  const todo = Array.from(cuerpo.attributes.position.array); pos.length = 0; pos.push(...todo);
  // rabito
  const v = (x, y, z) => new THREE.Vector3(x, y, z), base = v(-LARGO / 2, GORDO * 0.9, 0), fin = v(-LARGO / 2 - 0.13, GORDO * 0.75, 0.02);
  for (let k = 0; k < 4; k++) {
    const esquina = (p, n, r) => p.clone().add(v(0, Math.cos(n * Math.PI / 2) * r, Math.sin(n * Math.PI / 2) * r));
    tri(esquina(base, k, 0.045), esquina(fin, k, 0.032), esquina(base, k + 1, 0.045), 0x4a3222);
    tri(esquina(base, k + 1, 0.045), esquina(fin, k, 0.032), esquina(fin, k + 1, 0.032), 0x4a3222);
  }
  // agujas de dos en dos, caídas en el suelo
  for (const [x, z, a] of [[-0.42, 0.06, 0.5], [0.12, 0.3, -0.25]]) for (const abre of [-0.13, 0.13]) {
    const o = v(x, 0.015, z), d = v(Math.cos(a + abre), 0, Math.sin(a + abre)), lado = v(-d.z, 0, d.x).multiplyScalar(0.016);
    tri(o.clone().add(lado), o.clone().addScaledVector(d, 0.48), o.clone().sub(lado), 0x6d8a3c, 0x93ad52, 0x6d8a3c);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const malla = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  malla.userData.mapa = null; malla.userData.sitio = { x: -1.6, z: 1.6, giro: 0.35 }; malla.castShadow = malla.receiveShadow = true;
  return malla;
}

// META Y BALIZAS (14-dic, según tus imágenes): postes rojos y blancos, barril y arco a cuadros sobre bases de piedra.
import * as THREE from 'three';
import { taller, acabar } from './torre.js';
import { pintar } from './pintado.js';
import { rocaPintada } from './rocapintada.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ROJO = 0xc23a2b, BLANCO = 0xeadfc4, MADERA = 0xb0793f, OSCURO = 0x7b5233, HIERRO = 0x565a63;
const acaba = (t, clavos, semilla, tam = 0.07) => { const m = acabar(t.pos, t.col, t.pos.length / 3, t.redondeo); pintar(m, 'madera', { clavos, semilla, tamClavo: tam }); return m; };
const piedra = (x, z, r, semilla) => { const p = rocaPintada(r, 0.75, semilla, 'calida', 0.8, 2); p.position.set(x, 0, z); return p; };

// poste cuadrado a franjas, con la punta achaflanada
function franjas(t, x, z, alto, lado, tramo, empieza = 0, inclina = 0) {
  const en = (y) => V(x + inclina * y, y, z);
  t.viga(en(-0.2), en(0.35), lado, OSCURO, lado);
  let y = 0.35, i = empieza;
  while (y < alto - 0.01) { const y1 = Math.min(y + tramo, alto); t.viga(en(y), en(y1 - 0.012), lado * t.rnd(0.97, 1.02), i % 2 ? BLANCO : ROJO, lado, i % 2 ? BLANCO : ROJO); y = y1; i++; }
  t.viga(en(alto), en(alto + 0.14), lado * 0.92, MADERA, lado * 0.6);
}
export function posteBaliza(cual = 0) {
  const t = taller(), alto = [2.6, 2.0, 3.2][cual % 3];
  franjas(t, 0, 0, alto, 0.42, [0.55, 0.42, 0.66][cual % 3], cual, [0, 0.025, -0.015][cual % 3]);
  t.atado(V(0, 0, 0), V([0, 0.025, -0.015][cual % 3] * alto, alto, 0), 0.42, 0.42, 0.75, [-0.07, 0.04]);
  const g = new THREE.Group(); g.add(acaba(t, 0, 5 + cual));
  if (cual !== 1) g.add(piedra(0.42, 0.18, 0.3, 4 + cual), piedra(-0.3, -0.3, 0.22, 9 + cual));
  g.userData = { sitio: { x: 0, z: -4, giro: 0.4 }, vista: { dist: 8, alto: 1.3 } };
  return g;
}

// BARRIL de duelas con dos aros; duelas separadas un pelo para que cada una lleve su veta y su tono
export function barril() {
  const t = taller(), N = 12, ALT = [0, 0.3, 0.85, 1.4, 1.7], RAD = [0.58, 0.69, 0.75, 0.69, 0.58], P = (a, r, y) => V(Math.cos(a) * r, y, -Math.sin(a) * r);
  for (let k = 0; k < N; k++) {
    const a = (k + 0.015) / N * Math.PI * 2, b = (k + 0.985) / N * Math.PI * 2, color = t.tono([MADERA, 0xa56a35, 0xc08a4c][k % 3], 0.08);
    for (let i = 0; i < 4; i++) t.cara([P(a, RAD[i], ALT[i]), P(b, RAD[i], ALT[i]), P(b, RAD[i + 1], ALT[i + 1]), P(a, RAD[i + 1], ALT[i + 1])], color);
  }
  t.cara(Array.from({ length: N }, (_, k) => P(k / N * Math.PI * 2, 0.56, 1.66)), t.tono(0x8f6238));
  for (const [y, r] of [[0.36, 0.72], [1.34, 0.72]]) for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2, b = (k + 1) / N * Math.PI * 2;
    t.cara([P(a, r, y - 0.07), P(b, r, y - 0.07), P(b, r, y + 0.07), P(a, r, y + 0.07)], new THREE.Color(HIERRO));
  }
  const g = new THREE.Group(); g.add(acaba(t, 0, 2));
  g.userData = { sitio: { x: 0, z: -4, giro: 0.4 }, vista: { dist: 7, alto: 0.9 } };
  return g;
}

// ARCO DE META: dos postes rojos sobre piedras, travesaño de troncos y tablero a cuadros de tres tablas
export function arcoCuadros() {
  const t = taller(), X = 4.9, ALTO = 6.6, Y = 4.7, LADO = 0.55, N = 15, ANCHO = N * LADO, Z = 0.16;
  for (const s of [-1, 1]) {
    franjas(t, s * X, 0, ALTO, 0.66, 1.35, 0);
    t.viga(V(s * (X + 1.1), -0.2, 0), V(s * (X + 0.2), 2.4, 0), 0.34, OSCURO, 0.3);      // tornapunta por fuera
    for (const y of [Y - 0.1, Y + 3 * LADO + 0.1]) t.atado(V(s * X, 0, 0), V(s * X, ALTO, 0), 0.66, 0.66, y, [-0.07, 0.07]);
  }
  t.viga(V(-X - 0.7, ALTO - 0.45, 0), V(X + 0.7, ALTO - 0.38, 0), 0.42, MADERA, 0.38);
  for (let r = 0; r < 3; r++) {      // cada tabla del tablero, un poco movida
    const ya = t.rnd(-0.03, 0.03), yb = t.rnd(-0.05, 0.02), abajo = (x) => Y + r * LADO + 0.015 + ya + (yb - ya) * (x / ANCHO + 0.5);
    for (let k = 0; k < N; k++) {
      const x0 = -ANCHO / 2 + k * LADO, x1 = x0 + LADO - 0.004, color = t.tono((k + r) % 2 ? BLANCO : ROJO, 0.05), c = [V(x0, abajo(x0), Z), V(x1, abajo(x1), Z), V(x1, abajo(x1) + LADO - 0.03, Z), V(x0, abajo(x0) + LADO - 0.03, Z)];
      t.cara(c, color); t.cara(c.map((v) => V(v.x, v.y, -Z)).reverse(), color);
    }
    const i = -ANCHO / 2, d = ANCHO / 2, arriba = (x) => abajo(x) + LADO - 0.03;
    t.cara([V(i, arriba(i), Z), V(d, arriba(d), Z), V(d, arriba(d), -Z), V(i, arriba(i), -Z)], t.tono(MADERA));
    t.cara([V(i, abajo(i), -Z), V(d, abajo(d), -Z), V(d, abajo(d), Z), V(i, abajo(i), Z)], t.tono(OSCURO));
    for (const [x, l] of [[i, -1], [d, 1]]) { const q = [V(x, abajo(x), Z), V(x, abajo(x), -Z), V(x, arriba(x), -Z), V(x, arriba(x), Z)]; t.cara(l > 0 ? q : q.reverse(), t.tono(MADERA)); }
    for (const x of [i + 0.3, d - 0.3]) t.clavo(V(x, abajo(x) + LADO / 2, Z + 0.01), V(0, 0, 1), 0.09);
  }
  const g = new THREE.Group(), madera = acaba(t, 6, 13, 0.11);
  g.add(madera);
  for (const s of [-1, 1]) g.add(piedra(s * (X + 0.1), 0.5, 0.85, 3 + s), piedra(s * (X - 0.55), -0.4, 0.55, 8 + s), piedra(s * (X + 1.1), -0.35, 0.6, 12 + s));
  g.userData = { sitio: { x: 0, z: -7, giro: 0.3 }, vista: { dist: 24, alto: 3.5 }, cocheEn: { x: 0, z: 2, giro: 0 } };
  return g;
}

// VALLAS DE MADERA: cuatro tramos distintos para montar circuitos, con la carpintería de las pasarelas (torre.js).
// TAMAÑO (el autor, 13-dic): coche a 1:8; vallas «un poco» menores que la primera versión grande (~63 cm reales de alto, ~1,65 m de largo).
// Todos miden lo mismo: de poste a poste 13,2 m, a lo largo de X y centrados en el origen. El poste de cada punta es IDÉNTICO
// en los cuatro, así que dos tramos se encajan haciendo coincidir sus postes, rectos o en curva.
import * as THREE from 'three';
import { taller, acabar } from './torre.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FRENTE = V(0, 0, 1);
const DORADO = 0xc8894a, ROJIZO = 0xa9603a, CLARO = 0xdca96a, PARDO = 0xa07e60, VIEJO = 0x9a8570;
const ESCALA = 2.2, BASE = 6;      // el dibujo se hace a BASE y luego se agranda entero
export const LARGO = BASE * ESCALA;
const M = BASE / 2, POSTE = 0.46, ALTO = 2.1;

// un poste de unión: taller propio, para que salga siempre exactamente igual
// cabeza de poste: achaflanada y PINTADA también por arriba (antes, corte claro de madera cruda), con su raja
function cabeza(t, x, y, alto, lado, color, punta) {
  t.viga(V(x, y, 0), V(x, y + alto, 0), lado, color, punta, t.tono(color, 0.05).multiplyScalar(1.12).getHex());
  const s = y + alto + 0.006, r = punta * 0.42;
  t.tri(V(x - r, s, r * 0.3), V(x + r * 0.1, s, -r * 0.02), V(x + r, s, -r * 0.45), t.tono(0x3a281c, 0.1));
}
function postePunta(x) {
  const t = taller();
  t.viga(V(x, -0.15, 0), V(x, ALTO, 0), POSTE, 0x8f5432, POSTE * 0.94);
  cabeza(t, x, ALTO, 0.2, POSTE * 0.94, 0x8f5432, 0.24);
  return t;
}
function tramo(montar) {
  const t = taller();
  for (const x of [-M, M]) { const p = postePunta(x); t.pos.push(...p.pos); t.col.push(...p.col); }
  montar(t);
  for (let i = 0; i < t.pos.length; i++) t.pos[i] *= ESCALA;
  const malla = acabar(t.pos, t.col, t.pos.length / 3, t.redondeo);
  Object.assign(malla.userData, { sitio: { x: -3, z: -7, giro: 0.35 }, vista: { dist: 22, alto: 2 }, cocheEn: { x: 2.5, z: -1.5, giro: -2.5 } });
  return malla;
}
const posteMedio = (t, alto, color, lado = 0.36, x = 0) => {
  t.viga(V(x, -0.15, 0), V(x, alto, 0), lado, color, lado * 0.93);
  cabeza(t, x, alto, 0.14, lado * 0.93, color, 0.2);
};
const clavos = (t, x, y, z) => { t.clavo(V(x, y, z), FRENTE); t.clavo(V(x, y, -z), V(0, 0, -1)); };

// 1 · TRAVESAÑOS: la valla de campo, dos vigas algo torcidas y atadas al poste del medio
export const vallaTravesanos = () => tramo((t) => {
  posteMedio(t, 1.95, PARDO);
  t.viga(V(-M, 1.66, 0.02), V(0.05, 1.56, 0.02), 0.27, DORADO, 0.24);
  t.viga(V(-0.05, 1.56, -0.02), V(M, 1.72, -0.02), 0.25, CLARO, 0.27);
  t.viga(V(-M, 0.78, -0.02), V(0.05, 0.88, -0.02), 0.25, ROJIZO, 0.23);
  t.viga(V(-0.05, 0.88, 0.02), V(M, 0.74, 0.02), 0.26, DORADO, 0.24);
  t.atado(V(0, 0, 0), V(0, 1.95, 0), 0.36, 0.34, 1.56, [-0.07, 0.07]);
  for (const x of [-M, M]) for (const y of [1.68, 0.77]) clavos(t, x, y, POSTE / 2);
});

// 2 · ASPAS: viga gorda arriba y dos cruces de San Andrés
export const vallaAspas = () => tramo((t) => {
  posteMedio(t, 1.75, VIEJO);
  t.viga(V(-M, 1.78, 0), V(M, 1.82, 0), 0.3, CLARO, 0.28);
  for (const [x0, x1, c1, c2] of [[-M, 0, DORADO, ROJIZO], [0, M, PARDO, DORADO]]) {
    t.viga(V(x0, 0.28, 0.07), V(x1, 1.55, 0.07), 0.2, c1);
    t.viga(V(x0, 1.55, -0.07), V(x1, 0.28, -0.07), 0.2, c2);
    t.clavo(V((x0 + x1) / 2, 0.915, 0.17), FRENTE, 0.08);
  }
  t.atado(V(0, 0, 0), V(0, 1.75, 0), 0.36, 0.34, 1.5, [-0.07, 0.07]);
  for (const x of [-M, M]) clavos(t, x, 1.8, POSTE / 2);
});

// 3 · TABLONES: las tablas de verdad del puente clavadas, desparejas y con una partida
export const vallaTablones = () => tramo((t) => {
  posteMedio(t, 1.9, DORADO, 0.34);
  const Z = 0.3, tabla = (a, b, ancho) => t.tabla(V(a[0], a[1], Z), V(b[0], b[1], Z), ancho, FRENTE);
  tabla([-M - 0.2, 1.64], [M + 0.14, 1.74], 0.42);
  tabla([-M - 0.12, 1.12], [-0.42, 1.08], 0.38);       // la partida: dos trozos con las puntas caídas
  tabla([-0.2, 0.9], [M + 0.2, 1.16], 0.38);
  tabla([-M - 0.16, 0.58], [M + 0.1, 0.5], 0.4);
  for (const x of [-M, 0, M]) for (const y of [1.69, 1.08, 0.54]) t.clavo(V(x, y + (x === 0 && y === 1.08 ? -0.08 : 0), Z + 0.01), FRENTE, 0.07);
});

// 4 · ESTACAS: empalizada de palos con punta, cada uno a su altura, sujetos por dos vigas
export const vallaEstacas = () => tramo((t) => {
  const ALTOS = [1.55, 1.85, 1.4, 1.72, 1.95, 1.5, 1.8, 1.45, 1.68], COLOR = [CLARO, ROJIZO, DORADO, VIEJO, PARDO, DORADO, CLARO, ROJIZO, VIEJO];
  const n = ALTOS.length, paso = (BASE - POSTE) / (n + 0.2);
  for (let k = 0; k < n; k++) {
    const x = -((n - 1) / 2) * paso + k * paso, torcido = t.rnd(-0.07, 0.07), lado = t.rnd(0.3, 0.36), h = ALTOS[k];
    const a = V(x, -0.1, 0.09), b = V(x + torcido, h, 0.09);
    t.viga(a, b, lado, COLOR[k], lado * 0.95);
    t.viga(b, V(x + torcido * 1.15, h + 0.3, 0.09), lado * 0.95, COLOR[k], 0.04, COLOR[k]);
    t.clavo(V(x + torcido * 0.7, 1.2, 0.09 + lado / 2), FRENTE, 0.055);
    t.clavo(V(x + torcido * 0.3, 0.45, 0.09 + lado / 2), FRENTE, 0.055);
  }
  for (const [y, c] of [[1.2, PARDO], [0.45, ROJIZO]]) t.viga(V(-M, y, -0.16), V(M, y, -0.16), 0.19, c);
});

const TIPOS = [vallaTravesanos, vallaAspas, vallaTablones, vallaEstacas];

// las cuatro en fila, una delante de otra, para compararlas
export function vallasMuestra() {
  const g = new THREE.Group();
  TIPOS.forEach((hacer, i) => { const v = hacer(); v.position.set(0, 0, (1.5 - i) * 4.2 * ESCALA); g.add(v); });
  g.userData = { sitio: { x: -4, z: -6, giro: 0.6 }, vista: { dist: 46, alto: 1 }, cocheEn: { x: 10, z: 12, giro: -2.2 } };
  return g;
}
// un pasillo con curva montado solo con estos tramos: cada uno empieza en el poste donde acaba el anterior
export function vallasCircuito() {
  const g = new THREE.Group();
  const lado = (x, z, giros, desfase) => giros.forEach((grados, i) => {
    const a = grados * Math.PI / 180, dx = Math.cos(a), dz = -Math.sin(a), v = TIPOS[(i + desfase) % 4]();
    v.position.set(x + dx * LARGO / 2, 0, z + dz * LARGO / 2); v.rotation.y = a; g.add(v);
    x += dx * LARGO; z += dz * LARGO;
  });
  lado(-29, 9, [0, 0, 30, 60, 90], 0);
  lado(-29, -9, [0, 25, 55, 90], 2);
  g.userData = { sitio: { x: 0, z: 0, giro: 0 }, vista: { dist: 95, alto: 0 }, cocheEn: { x: -13, z: 0, giro: Math.PI / 2 } };
  return g;
}

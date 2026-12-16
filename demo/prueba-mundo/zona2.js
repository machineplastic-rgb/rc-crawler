// ZONA 2 · LA MONTAÑA (10-dic): sacada de prueba-montana/montana-dev.js como módulo del juego principal.
// SOLO lo propio de la montaña: rutas S (sencilla) y C (complicada), rocas de suelo/monte, pasarelas, pequeñas rutas de madera (balancines),
// rellenos de tierra, piedras bajas y bellotas. Luz, cielo, coche, cámara, agua y bucle son los del juego principal (mundo.js).
// Fuera respecto al dev: renderer, escena, luces, coche, cámara, mando, piloto automático, líneas de ayuda, río/cascada (HAY_RIO = false) y hierba (HIERBA_ACTIVA = false).
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './terreno.js';
import { tierraCols } from './bloques.js';
import * as PZ from '../ASSETS/escala/piezas.js';
import { bellotaOficial, tumbar } from '../ASSETS/joyas/bellota-oficial/bellota.js';
import { helechoOficial } from '../ASSETS/joyas/helecho-oficial/helecho.js';
import { montar, rot, leerCOL, crearColliders } from '../prueba-puentes/circuito.js';

export async function crearZona2({ world, scene, hMalla, kit, KIT = '../ASSETS/retos/puentes/kit/' }) {
const azar = (n) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const enTramos = (tabla, f) => { let i = 1; while (i < tabla.length - 1 && tabla[i][0] < f) i++; const [a, va] = tabla[i - 1], [b, vb] = tabla[i]; return va + (vb - va) * Math.max(0, Math.min(1, (f - a) / (b - a))); };
// ---------------------------------------- LAS DOS RUTAS (zigzags que ocupan toda la zona)
const P = (a, r) => T.polar(a, r);
const catmull = (a, b, c, d, t) => [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t));
// puntos de control: piernas que van y vienen a lo ancho de su banda mientras avanzan por el anillo
function zigzag({ desde, hasta, piernas, dentro, fuera, entrada, salida, semilla, alReves = 0 }) {
  const pts = entrada.map(([a, r]) => P(a, r)), paso = (hasta - desde) / (piernas - 1);
  for (let k = 0; k < piernas; k++) {
    const a = desde + paso * k, sube = (k + alReves) % 2 === 0, r0 = sube ? dentro(a) : fuera(a), r1 = sube ? fuera(a) : dentro(a);
    const w = (i) => (azar(semilla + k * 7 + i) - 0.5) * paso * 0.55;
    pts.push(P(a, r0), P(a + w(1), r0 + (r1 - r0) * 0.33), P(a + w(2), r0 + (r1 - r0) * 0.68), P(a, r1));
    if (k < piernas - 1) pts.push(P(a + paso * 0.5, r1 + (sube ? 3.5 : -3.5)));
  }
  pts.push(...salida.map(([a, r]) => P(a, r)));
  return pts;
}
function trazar(pts) {
  const fino = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 40; k++) fino.push(catmull(pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)], k / 40));
  fino.push(pts.at(-1));
  const out = [{ x: fino[0][0], z: fino[0][1], s: 0 }];
  let s = 0;
  for (let i = 1; i < fino.length; i++) {
    s += Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]);
    if (s - out.at(-1).s >= 0.35) out.push({ x: fino[i][0], z: fino[i][1], s });
  }
  return out;
}
const angulo = (x, z) => { const a = Math.atan2(z, x) / T.G; return a < 0 ? a + 360 : a; };
// altura: la del suelo del anillo + lo que la ruta lleva ganado + subidas y bajadas cortas (la escalada)
function levantar(v, { sube, diente, llanos }) {
  const L = v.at(-1).s;
  for (const m of v) {
    const f = m.s / L, a = angulo(m.x, m.z), arranque = suave(18, 40, m.s), u = (m.s % diente.periodo) / diente.periodo;
    const sierra = u < 0.26 ? u / 0.26 : u < 0.5 ? 1 : u < 0.86 ? 1 - (u - 0.5) / 0.36 : 0;
    const calma = llanos.reduce((c, [f0, ancho]) => Math.min(c, suave(ancho * 0.5, ancho, Math.abs(f - f0))), 1) * suave(22, 42, m.s) * suave(10, 28, L - m.s);
    m.h = T.alturaAnillo(a) + enTramos(sube, f) * arranque + sierra * diente.alto * calma;
    if (Math.hypot(m.x, m.z) > T.hondo(a) - 3) m.h = Math.max(m.h, hMalla(m.x, m.z) + 0.05);
    m.f = f;
  }
  for (let pase = 0; pase < 3; pase++) for (let i = 1; i < v.length - 1; i++) v[i].h = (v[i - 1].h + v[i].h * 2 + v[i + 1].h) / 4;
}
const SENCILLA = trazar(zigzag({ desde: 231.5, hasta: 312.5, piernas: 17, dentro: (a) => 137 + 2 * Math.sin(a), fuera: (a) => 186 + 4 * Math.sin(a * 0.7), entrada: [[221, 140], [226, 138], [229, 134]], salida: [[316.5, 178], [318.5, 156], [320, 140], [323, 140]], semilla: 5 }));
const DIFICIL = trazar(zigzag({ desde: 234.5, hasta: 313.5, piernas: 15, alReves: 1, dentro: (a) => T.hondo(a) - 3.5, fuera: (a) => Math.min(125, T.hondo(a) + 41), entrada: [[221, 140], [226, 138], [229.5, 130], [232.5, 120]], salida: [[319.5, 76], [320.5, 100], [319, 128], [320, 140], [323, 140]], semilla: 91 }));
levantar(SENCILLA, { sube: [[0, 0], [0.07, 2.6], [0.25, 6.5], [0.4, 9.5], [0.52, 12], [0.62, 9], [0.74, 6], [0.86, 4.5], [0.94, 2.4], [1, 0]], diente: { periodo: 33, alto: 2.7 }, llanos: [[0.52, 0.025]] });
levantar(DIFICIL, { sube: [[0, 0], [0.08, 3], [0.28, 6], [0.5, 10], [0.64, 5], [0.8, 4.5], [0.92, 3], [1, 0]], diente: { periodo: 27, alto: 2.6 }, llanos: [] });
// ---------------------------------------- CASCADA (la forma): el agua baja en POZAS PLANAS y SALTOS cortos; los caminos que la tocan se adaptan = VADOS
const AC = 261.5;
// la caída final, por el hueco del borde donde no dé la vuelta ningún camino
let AB = AC, libre = 0;
for (let a = AC - 10; a <= AC + 4; a += 0.25) {
  let d = 1e9;
  for (let q = -10; q <= 0; q += 2) { const [x, z] = P(a, T.hondo(a) + q); for (const m of DIFICIL) d = Math.min(d, Math.hypot(m.x - x, m.z - z)); }
  if (Math.min(d, 6) - Math.abs(a - AC + 4) * 0.12 > libre) { libre = Math.min(d, 6) - Math.abs(a - AC + 4) * 0.12; AB = a; }
}
const RIO = [[AC + 7, 44], [AC + 3.5, 31], [AC + 1, 19], [(AB + AC) / 2, 8], [AB, -8], [AB, -12]].map(([a, d]) => P(a, T.hondo(a) + d));
const POZAS = [];
const HAY_RIO = false;      // (11-dic, el autor) fuera TODO el río y la cascada por ahora; true los devuelve (se decidirá dónde al final)
const alSegmento = (a, b, x, z) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return { d: Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t), t }; };
for (let i = 0; HAY_RIO && i < RIO.length - 2; i++) {      // el último tramo es la caída al valle
  const a = RIO[i], b = RIO[i + 1], hs = [...SENCILLA, ...DIFICIL].filter((m) => alSegmento(a, b, m.x, m.z).d < 6).map((m) => m.h).sort((p, q) => p - q);
  let w = hs.length ? hs[Math.floor(hs.length / 2)] : T.alturaAnillo(AC) + 8 - i * 2.5;
  if (i) w = Math.min(w, POZAS[i - 1].w - 1.7);
  POZAS.push({ a, b, w });
}
const enRio = (x, z) => { let mejor = null; for (const p of POZAS) { const q = alSegmento(p.a, p.b, x, z); if (!mejor || q.d < mejor.d) mejor = { d: q.d, t: q.t, w: p.w, p }; } return mejor || { d: 99, t: 0, w: 0, p: null }; };
for (const v of [SENCILLA, DIFICIL]) {
  for (const m of v) { const q = enRio(m.x, m.z), k = 1 - suave(3, 11, q.d); if (k > 0) m.h += (q.w - 0.16 - m.h) * k; m.vado = q.d < 3.5; }
  for (let pase = 0; pase < 8; pase++) for (let i = 1; i < v.length - 1; i++) v[i].h = (v[i - 1].h + v[i].h * 2 + v[i + 1].h) / 4;
}
SENCILLA.forEach((m) => { m.w = 5; m.ruta = 'S'; });
// (11-dic) TRAMOS de la sencilla: tierra (camino marcado y bordeado de rocas) y roca (se difumina y casi no hay rocas), alternados. m.tipo y m.k0 (fuerza de la senda, suavizada en m.k)
{
  const L = SENCILLA.at(-1).s, T = []; let s0 = 0, tipo = 'tierra', q = 0;
  while (s0 < L) { const len = tipo === 'tierra' ? 70 + 90 * azar(500 + q * 7) : 38 + 40 * azar(500 + q * 7); T.push({ s0, s1: s0 + len, tipo }); s0 += len; tipo = tipo === 'tierra' ? 'roca' : 'tierra'; q++; }
  for (const m of SENCILLA) { const t = (m.s < 70 || m.s > L - 80) ? { tipo: 'tierra' } : T.find((x) => m.s >= x.s0 && m.s < x.s1) || T.at(-1); m.tipo = t.tipo; m.k0 = t.tipo === 'tierra' ? 1.7 : 0.25; }
  const n = SENCILLA.length;
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - 35); j <= Math.min(n - 1, i + 35); j++) { a += SENCILLA[j].k0; c++; } SENCILLA[i].k = a / c; }
} DIFICIL.forEach((m) => { m.w = 4; m.ruta = 'C'; });

// ---------------------------------------- RÍO COMO LISTA DE PUNTOS (11-dic, refactor): { x, z, h, ancho (semiancho), dx, dz } cada 1,5 m + consulta espacial como caminoCerca
const ANCHO_RIO = 2.3;
const RIO_PTS = [];
POZAS.forEach((p, i) => {
  const ex = p.b[0] - p.a[0], ez = p.b[1] - p.a[1], L = Math.hypot(ex, ez), dx = ex / L, dz = ez / L, n = Math.ceil(L / 1.5);
  for (let k = 0; k <= n; k++) { const u = k / n * L; RIO_PTS.push({ x: p.a[0] + dx * u, z: p.a[1] + dz * u, h: p.w, ancho: ANCHO_RIO * (i ? 1 : 0.12 + 0.88 * suave(0, 9, u)), dx, dz, i }); }
});
const rioGrid = new Map();
RIO_PTS.forEach((p) => { const k = Math.floor(p.x / 8) + ',' + Math.floor(p.z / 8); (rioGrid.get(k) || rioGrid.set(k, []).get(k)).push(p); });
const rioCerca = (x, z, r) => {
  const out = [];
  for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (const p of rioGrid.get(i + ',' + j) || []) if (Math.hypot(p.x - x, p.z - z) <= r) out.push(p);
  return out;
};
// el punto del río más cercano: { d (distancia al eje), p (punto), dentro (d − semiancho; <0 = dentro del cauce) }
const cauceEn = (x, z) => { let m = null, d = 1e9; for (const p of rioCerca(x, z, 12)) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; m = p; } } return m ? { d, p: m, dentro: d - m.ancho } : { d: 99, p: null, dentro: 99 }; };
// barro: dos pasos de la complicada, cuesta abajo y al borde
for (const m of DIFICIL) m.barro = (m.f > 0.57 && m.f < 0.592) || (m.f > 0.8 && m.f < 0.818);
// desfiladeros: paredes altas a los dos lados
for (const m of SENCILLA) m.canon = (m.f > 0.17 && m.f < 0.2) || (m.f > 0.68 && m.f < 0.71);
for (const m of DIFICIL) m.canon = (m.f > 0.36 && m.f < 0.4);
// (11-dic) los elementos especiales se anclan por FRACCIÓN t (0..1) del recorrido, no por índice fijo: enT(ruta, t) = muestra más cercana a esa fracción
const enT = (v, t) => Math.round(t * (v.length - 1));
// (11-dic) la complicada pasa a 2,3 m de otra vuelta 1,1 m más alta (su suelo de roca queda como pared dentro del carril): se aparta 1,4 m
const tA = enT(DIFICIL, 0.1588), tB = enT(DIFICIL, 0.1906), tC = enT(DIFICIL, 0.1614), tD = enT(DIFICIL, 0.1676), tE = enT(DIFICIL, 0.1782), tF = enT(DIFICIL, 0.1897);
for (let i = tA; i < tB; i++) {
  const a = DIFICIL[i - 2], b = DIFICIL[i + 2], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = suave(tC, tD, i) * (1 - suave(tE, tF, i)) * 1.4;
  DIFICIL[i].x += -(b.z - a.z) / l * k; DIFICIL[i].z += (b.x - a.x) / l * k;
}
const RUTAS = [SENCILLA, DIFICIL], todas = [...SENCILLA, ...DIFICIL];
for (const v of RUTAS) v.forEach((m) => { m.L = v.at(-1).s; });
for (const v of RUTAS) v.forEach((m, i) => { const a = v[Math.max(0, i - 2)], b = v[Math.min(v.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; m.nx = -(b.z - a.z) / l; m.nz = (b.x - a.x) / l; m.dx = (b.x - a.x) / l; m.dz = (b.z - a.z) / l; m.pend = (b.h - a.h) / l; m.i = i; });

// rejilla para encontrar deprisa el punto de camino más cercano
const rejilla = (lista, lado) => {
  const g = new Map();
  for (const m of lista) { const k = Math.floor(m.x / lado) + ',' + Math.floor(m.z / lado); (g.get(k) || g.set(k, []).get(k)).push(m); }
  return (x, z, radio) => { const out = [], i0 = Math.floor((x - radio) / lado), i1 = Math.floor((x + radio) / lado), j0 = Math.floor((z - radio) / lado), j1 = Math.floor((z + radio) / lado); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const q = g.get(i + ',' + j); if (q) out.push(...q); } return out; };
};
const cercanos = rejilla(todas, 8);
const masCerca = (x, z, y = null) => { let mejor = null, d2 = 1e9; for (const r of [8, 24, 80]) { for (const m of cercanos(x, z, r)) { const d = (m.x - x) ** 2 + (m.z - z) ** 2 + (y === null ? 0 : ((m.h + 0.8 - y) * 2) ** 2); if (d < d2) { d2 = d; mejor = m; } } if (mejor && d2 < r * r) break; } return mejor; };

// ---------------------------------------- PASARELAS entre las dos rutas (piezas del juego), donde las alturas casan solas
// orden de piezas de cada puente y altura EXACTA de su tablero a lo largo
const orden = (p) => { const lista = []; for (let i = 0; i < p.llanos; i++) lista.push([i % 2 ? 'recto_huecos' : 'recto_entero', 0]); for (let i = 0; i < p.rampas; i++) lista.splice(Math.round((i + 0.5) * lista.length / p.rampas), 0, ['rampa', 0]); return lista; };
const alturaTablero = (p, a) => { let a0 = 0, y = p.y0; for (const [nombre] of orden(p)) { const largo = nombre === 'rampa' ? 7 : 4, sube = nombre === 'rampa' ? 1.6 : 0; if (a < a0 + largo) return y + sube * Math.max(0, a - a0) / largo; a0 += largo; y += sube; } return y; };
const estorba = (p) => { const L = 7 * p.rampas + 4 * p.llanos; return todas.some((m) => { const a = (m.x - p.x0) * p.dx + (m.z - p.z0) * p.dz, l = Math.abs((m.x - p.x0) * p.dz - (m.z - p.z0) * p.dx); if (a < -0.8 || a > L + 0.8 || l > 1.8) return false; const dif = m.h - alturaTablero(p, a); return (dif < -0.35 && dif > -2.4) || (dif > 0.35 && dif < 2.5); }); };      // ¿su tablero pisa algún camino?
const pasarelas = [];
{
  const cand = [];
  for (let i = 0; i < DIFICIL.length; i += 6) {
    const c = DIFICIL[i]; if (c.barro || c.f < 0.1 || c.f > 0.92) continue;
    for (let j = 0; j < SENCILLA.length; j += 6) {
      const s = SENCILLA[j], d = Math.hypot(s.x - c.x, s.z - c.z), dh = s.h - c.h;
      if (d < 11 || d > 23 || Math.abs(dh) > 5.2) continue;
      const bajo = dh >= 0 ? c : s, alto = dh >= 0 ? s : c, rampas = Math.round(Math.abs(dh) / 1.6), largo = d - 4, llanos = Math.max(0, Math.round((largo - 7 * rampas) / 4)), L = 7 * rampas + 4 * llanos;
      const falta = Math.abs(L - largo), desajuste = Math.abs(Math.abs(dh) - rampas * 1.6);
      const cruza = todas.some((o) => { const ux = (alto.x - bajo.x) / d, uz = (alto.z - bajo.z) / d, a = (o.x - bajo.x) * ux + (o.z - bajo.z) * uz, l = Math.abs((o.x - bajo.x) * uz - (o.z - bajo.z) * ux), hp = bajo.h + (alto.h - bajo.h) * a / d; return a > 3.5 && a < d - 3.5 && l < o.w / 2 + 1.8 && o.h > hp - 2.2 && o.h < hp + 3; });      // otro camino por en medio
      if (!cruza && rampas >= 2 && falta < 1.8 && desajuste < 0.45) cand.push({ bajo, alto, rampas, llanos, d, f: c.f, nota: falta + desajuste * 3 });
    }
  }
  cand.sort((a, b) => a.nota - b.nota);
  for (const c of cand) {
    if (pasarelas.length >= 2 || pasarelas.some((p) => Math.abs(p.f - c.f) < 0.3)) continue;
    const dx = (c.alto.x - c.bajo.x) / c.d, dz = (c.alto.z - c.bajo.z) / c.d;
    const p = { ...c, dx, dz, x0: c.bajo.x + dx * 2.1, z0: c.bajo.z + dz * 2.1, y0: c.bajo.h + 0.14 };
    if (!estorba(p)) pasarelas.push(p);
  }
}
const maderas = pasarelas.flatMap((p) => {
  const out = []; let a0 = 0, y = p.y0;
  for (const [nombre] of orden(p)) { const largo = nombre === 'rampa' ? 7 : 4, sube = nombre === 'rampa' ? 1.6 : 0; for (let a = 0; a < largo; a++) out.push({ x: p.x0 + p.dx * (a0 + a), z: p.z0 + p.dz * (a0 + a), h: y + sube * a / largo }); a0 += largo; y += sube; }
  out.forEach((m, i) => { m.medio = i > 3 && i < out.length - 4; });
  return out;
});
const maderaCerca = rejilla(maderas, 8);

// ---------------------------------------- LA MONTAÑA ES EL SUELO (9-dic, el autor): rocas grandes de cima plana que encajan, desde el valle.
// Donde pasa una ruta, la cima de la roca queda a la altura del camino (inclinada con la cuesta); entre rutas, rocas que separan.
const caminoCerca = rejilla([...todas], 8);
// zonas que el autor dibujó sobre la vista del conjunto: praderas sobre la roca y tramos de roca ancha y lisa [x, z, radio]
const VERDES = [[-40, -104, 10], [-81, -152, 12], [1, -169, 11], [29, -168, 11], [75, -147, 11], [-7, -120, 8], [62, -71, 10], [99, -117, 10], [-101, -132, 11], [-118, -148, 10]];
const LISAS = [[-37, -87, 15], [-47, -151, 14], [16, -102, 15], [30, -151, 14], [-39, -179, 14]];
const enZona = (lista, x, z, extra = 0) => lista.some(([zx, zz, r]) => Math.hypot(x - zx, z - zz) < r + extra);
// entrada (primeros 52 m) y salida (últimos 58 m): despejadas, empiezan y acaban en la hierba
const embocadura = (x, z, rad) => caminoCerca(x, z, rad).some((m) => (m.s < 60 || m.s > m.L - 90) && Math.hypot(m.x - x, m.z - z) < rad);
const PICO = [[222, 8], [232, 17], [245, 27], [258, 34], [270, 40], [282, 34], [296, 27], [308, 20], [321, 11]];
const dPoligono = (p, x, z) => {      // distancia de un punto al polígono (negativa = dentro)
  let fuera = false, d = 1e9;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
    if (ex * (z - a[1]) - ez * (x - a[0]) < 0) fuera = true;
  }
  return fuera ? d : -d;
};
// 10-dic (el autor): FRANJA ROJA de la ladera: rocas irregulares a distintas alturas que unen el final de las rocas de abajo con el arranque del muro alto
// BANDA DEL MURO (10-dic, el autor): toda la ladera, del pie de la meseta (cresta a ~16 m) hasta las rocas del macizo, y de ahí hasta la cascada (x -194, z -86). El coche NO debe poder subir:
// las rocas quedan por encima del borde de la meseta, a distintas alturas. Lado de la meseta (N→S) y luego lado del macizo (S→N).
const MURO_BANDA = [[-123, -163], [-127, -157], [-132, -152], [-138, -148], [-144, -144], [-148, -140], [-152, -136], [-156, -132], [-160, -128], [-164, -124], [-168, -120], [-172, -116], [-176, -112], [-178, -108], [-180, -104], [-183, -100], [-184, -96], [-186, -92], [-192, -88],
  [-181, -88], [-178, -92], [-177, -96], [-174, -100], [-171, -104], [-167, -108], [-165, -112], [-163, -116], [-159, -120], [-153, -124], [-146, -126], [-141, -128], [-140, -136], [-136, -142], [-131, -146], [-126, -151], [-120, -156], [-116, -162]];
const MUROS = [MURO_BANDA];
const dentroPol = (P, qx, qz) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > qz) !== (zj > qz) && qx < (xj - xi) * (qz - zi) / (zj - zi) + xi) d = !d; } return d; };
// semillas con separación MUY variada: salen rocas grandes y pequeñas mezcladas
let semillas = [];
{
  const g = new Map(), LADO_G = 14;
  const libre = (x, z, r) => { const i0 = Math.floor(x / LADO_G), j0 = Math.floor(z / LADO_G); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const o of g.get(i + ',' + j) || []) if (Math.hypot(o.x - x, o.z - z) < (o.r + r) / 2) return false; return true; };
  for (let k = 0; k < 90000; k++) {
    const x = (azar(k * 2.13 + 1) - 0.5) * 380, z = -azar(k * 3.71 + 5) * 235, a = angulo(x, z), r = Math.hypot(x, z);
    if (a < 216 || a > 327 || r < T.hondo(a) - 10 || r > T.borde(a) - 4) continue;
    const cerca = caminoCerca(x, z, 12).some((m) => Math.hypot(m.x - x, m.z - z) < 8);
    if (!cerca && (a < 225 || a > 318)) continue;
    const az = azar(k * 5.3 + 9), liso = enZona(LISAS, x, z), tam = liso ? 13 + az * 6 : cerca ? 6 + az * az * 6.5 : 12.5 + az * 6;      // (11-dic) piezas más grandes (antes 10+5,5 / 9+5; junto a las rutas se queda como estaba: 6+6,5·az²)
    if (!libre(x, z, tam)) continue;
    const o = { x, z, r: tam, liso, verde: enZona(VERDES, x, z) }, c = Math.floor(x / LADO_G) + ',' + Math.floor(z / LADO_G);
    (g.get(c) || g.set(c, []).get(c)).push(o); semillas.push(o);
  }
}
// semillas de las franjas (10-dic): rejilla irregular de ~6 m con tamaños y huecos variados (piezas reales, `muro`) y una fila exterior de «fantasmas» (se quitan) que acota las celdas
{
  const lejosDeTodas = (x, z, d) => semillas.every((o) => Math.hypot(o.x - x, o.z - z) > d);
  const enMuro = (x, z) => MUROS.some((P) => dentroPol(P, x, z)), dMuro = (x, z) => Math.min(...MUROS.map((P) => Math.abs(dPoligono(P, x, z))));
  const puntos = [];
  for (let x = -204; x <= -108; x += 5.6) for (let z = -172; z <= -76; z += 5.6) puntos.push([x + (azar(x * 7.1 + z * 3.3) - 0.5) * 6, z + (azar(x * 2.9 - z * 5.7) - 0.5) * 6]);
  for (const [jx, jz] of puntos) if (enMuro(jx, jz) && azar(jx * 4.1 - jz * 1.7) > 0.08 && lejosDeTodas(jx, jz, 5.6)) { const az = azar(jx * 1.3 + jz); semillas.push({ x: jx, z: jz, r: 6 + az * 6, liso: false, verde: false, muro: true }); }
  for (const [jx, jz] of [[-168, -109], [-180, -91], [-131, -148], [-127, -151]]) if (lejosDeTodas(jx, jz, 3.5)) semillas.push({ x: jx, z: jz, r: 7, liso: false, verde: false, muro: true });      // 10-dic: huecos que dejaba la rejilla
  for (const [jx, jz] of puntos) if (!enMuro(jx, jz) && dMuro(jx, jz) < 9 && lejosDeTodas(jx, jz, 8) && !(jx > -142 && jz > -135)) semillas.push({ x: jx, z: jz, r: 7, liso: false, verde: false, fantasma: true });
}
function celda(s, vecinas) {      // polígono de Voronoi: un cuadrado recortado por la mediatriz con cada vecina
  let p = [[s.x - 15, s.z - 15], [s.x + 15, s.z - 15], [s.x + 15, s.z + 15], [s.x - 15, s.z + 15]];
  for (const o of vecinas(s.x, s.z, 24)) {
    if (o === s) continue;
    const nx = o.x - s.x, nz = o.z - s.z, c = (nx * (s.x + o.x) + nz * (s.z + o.z)) / 2, q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
      if (da <= 0) q.push(a);
      if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    p = q; if (p.length < 3) break;
  }
  return p;
}
const hecho = () => false;      // (10-dic) el autor: fuera el camino de piedras pequeñas      // trozos de la sencilla con sendero colocado «por alguien»
// qué es cada roca: suelo de una ruta, separación, o monte
function clasificar(s) {
  const lista = caminoCerca(s.x, s.z, 14);
  let m1 = null, d1 = 1e9;
  for (const m of lista) { const d = Math.hypot(m.x - s.x, m.z - s.z); if (d < d1) { d1 = d; m1 = m; } }
  // entrada y salida mandan: si el pasillo está cerca, la roca es suyo aunque pase otra vuelta más cerca
  for (const m of lista) { if (!(m.s < 60 || m.s > m.L - 90)) continue; const d = Math.hypot(m.x - s.x, m.z - s.z); if (d < 5.5 && (!(m1.s < 60 || m1.s > m1.L - 90) || d < d1)) { d1 = d; m1 = m; } }
  let m2 = null, d2 = 1e9;
  if (m1) for (const m of lista) { if (m.ruta === m1.ruta && Math.abs(m.s - m1.s) < 26) continue; const d = Math.hypot(m.x - s.x, m.z - s.z); if (d < d2) { d2 = d; m2 = m; } }
  const R = !m1 ? 0 : m1.canon ? 3.4 : m1.ruta === 'C' ? 5.4 : 5.8;
  return { m1, d1, m2, d2, R, suelo: !!m1 && d1 < R && (d2 - d1 > 1.6 || d1 < 2) };
}
// plano de una roca de suelo: sigue la cuesta del camino que la cruza
function plano(s, poly, m1) {
  const dentro = caminoCerca(s.x, s.z, 14).filter((m) => dPoligono(poly, m.x, m.z) < 0.15);
  const propios = dentro.filter((m) => m.ruta === m1.ruta && Math.abs(m.s - m1.s) < 26);
  let a, b;
  if (propios.length > 3) {
    let su = 0, sh = 0, suu = 0, suh = 0; for (const m of propios) { const u = (m.x - s.x) * m1.dx + (m.z - s.z) * m1.dz; su += u; sh += m.h; suu += u * u; suh += u * m.h; }
    const n = propios.length, den = n * suu - su * su; b = den > 0.5 ? (n * suh - su * sh) / den : m1.pend; b = Math.max(-0.6, Math.min(0.6, b)); a = (sh - b * su) / n;
  } else { b = Math.max(-0.6, Math.min(0.6, m1.pend)); a = m1.h + b * ((s.x - m1.x) * m1.dx + (s.z - m1.z) * m1.dz); }
  let error = 0; for (const m of dentro) if (dPoligono(poly, m.x, m.z) < 0.15) error = Math.max(error, Math.abs(a + b * ((m.x - s.x) * m1.dx + (m.z - s.z) * m1.dz) - m.h));
  const cz = cauceEn(s.x, s.z); if (cz.p && cz.dentro < 1) a = Math.min(a, cz.p.h - 0.14);      // el vado queda por debajo del agua (excavado)
  return { a, dentro: dentro.length, gx: b * m1.dx, gz: b * m1.dz, error, pisada: propios.some((m) => Math.hypot(m.x - s.x, m.z - s.z) < 2) };
}
// donde una roca grande no puede seguir la cuesta (o pisa dos vueltas), se parte
const pisa = (poly, x, z) => caminoCerca(x, z, 14).some((m) => dPoligono(poly, m.x, m.z) < -0.25);
for (let pase = 0; pase < 5; pase++) {
  const vecinas = rejilla(semillas, 24), nuevas = [];
  for (const s of semillas) {
    const c = clasificar(s), poly = c.m1 && s.r >= 2.2 ? celda(s, vecinas) : [];
    if (poly.length > 2 && (c.suelo || pisa(poly, s.x, s.z)) && plano(s, poly, c.m1).error > (Math.abs(c.m1.pend) > 0.25 ? 0.36 : s.liso ? 0.85 : 0.6)) {
      const hacia = c.m2 && Math.abs(c.m2.h - c.m1.h) > 0.8 ? [c.m2.x - c.m1.x, c.m2.z - c.m1.z] : [c.m1.dx, c.m1.dz], l = Math.hypot(...hacia) || 1, paso = s.r * 0.27 / l;
      nuevas.push({ x: s.x - hacia[0] * paso, z: s.z - hacia[1] * paso, r: s.r * 0.66, liso: s.liso, verde: s.verde }, { x: s.x + hacia[0] * paso, z: s.z + hacia[1] * paso, r: s.r * 0.66, liso: s.liso, verde: s.verde });
    } else nuevas.push(s);
  }
  semillas = nuevas;
}
semillas.forEach((s, i) => { s.n = i; });
const vecinas = rejilla(semillas, 24);
const matRoca = new THREE.MeshLambertMaterial({ vertexColors: true });
const QUITAR_ED = [];      // las del editor se aplican AL FINAL (las demás reglas, p. ej. la pared exterior, las volvían a subir)
const QUITAR_PUNTOS = [[-106.4, -130.4], [-72, -109.2], [-89.2, -108], [-89.4, -101.1], [-92.7, -93.3], [-54.2, -83], [-105.2, -133.3], [-103.6, -129.5], [-112, -98.6], [-57.9, -81.2], [-104.4, -131.4], [-106, -134], [-102.5, -130.5]];
// 10-dic (editor de el autor, modo Quitar): rocas marcadas a mano; salen del localStorage del editor o, si no hay, del archivo editor_quitar.json
try { let q = {}; try { q = await (await fetch(new URL('./editor_quitar.json', import.meta.url), { cache: 'no-store' })).json(); } catch (_) { /* */ } if (!((q.rocas || []).length + (q.objetos || []).length + (q.fijas || []).length)) { const l = localStorage.getItem('rc_editor_quitar'); if (l) q = JSON.parse(l); } QUITAR_ED.push(...(q.rocas || [])); } catch (_) { /* sin lista */ }
const PUENTE_ENTRADA_H = 11.28, NIVELAR_PUNTOS = [[-101.5, -126]];      // 10-dic: roca del este, cima plana a 11,28 (el tablero queda 2 cm por encima)
const SIN_MARCAS = [[-71, -111.9], [-48.9, -89.3]];      // círculos de el autor (10-dic): piedras que puse yo y no quiere      // rocas marcadas por el autor con X (10-dic): se quita la celda que contiene cada punto
const lotes = new Map();
let nColumnas = 0;
let frente = Math.hypot(...RIO.at(-2));      // hasta dónde sale la roca bajo la cascada
const HIERBA = [0.3, 0.29, 0.06], HIERBA2 = [0.25, 0.23, 0.05];
const TECHO = [0.4, 0.46, 0.67], LABIO = [0.32, 0.36, 0.58], LADO = [0.2, 0.22, 0.42], PIE = [0.12, 0.13, 0.25], TIERRA = [0.13, 0.07, 0.04], SENDA = [0.42, 0.3, 0.22];
// SENDA (11-dic, el autor): el camino se insinúa en el color de la piedra, con un degradado por vértice según la distancia al EJE de su ruta: más marcado en el centro y difuminado en los bordes,
// con un moteado suave de desgaste. S = más terrosa y marcada; C = más sutil y pedregosa.
const SENDA_S = [0.66, 0.46, 0.27], SENDA_C = [0.54, 0.54, 0.56];      // S: tierra clara; C: gris gravilla      // arena ocre cálida (#c99e67 aprox., en lineal)
const senda = (base, ruta, fuerza) => (x, z) => {
  let d = 99, cerca = null; for (const m of caminoCerca(x, z, 7)) if (m.ruta === ruta) { const q = Math.hypot(m.x - x, m.z - z); if (q < d) { d = q; cerca = m; } }
  const w = ruta === 'C' ? 2.4 : 3, dest = ruta === 'C' ? SENDA_C : SENDA_S, k = Math.min(1, (ruta === 'C' ? 0.9 : 1) * fuerza * 1.25 * (cerca && cerca.k !== undefined ? cerca.k : 1)) * (1 - suave(0.4 * w, 0.95 * w + 0.3, d)), grano = 0.82 + 0.36 * (0.5 + 0.25 * Math.sin(x * 4.3 + Math.sin(z * 3.1) * 2) + 0.25 * Math.sin(z * 5.7 + Math.sin(x * 2.3) * 3));      // grano de tierra por vértice
  if (false) void grano;
  return base.map((v, j) => v + (dest[j] * grano - v) * k);
};
// una pieza de roca: anillos de arriba abajo (cada uno, lista de puntos); choca como casco convexo
// (11-dic) ENTINTADO sutil: cada roca elige un tinte de una paleta corta (azul acero, lila, malva, gris azulado, violeta); las altas y lejanas tiran a azul. Solo color por vértice.
const TINTES = [[0.78, 0.96, 1.2], [1.0, 0.88, 1.22], [0.9, 1.0, 1.12], [0.86, 0.92, 1.28], [1.06, 0.92, 1.16]];      // azul acero, lila-violeta, gris azulado, nomeolvides, malva grisáceo (sin tonos rosados ni naranjas)
let TINTE = [1, 1, 1], MARCAS = 0; const LISTA_MARCAS = [];
const LISO_MAX = 0.4; const DIFS = []; let UNIDAS = 0, ARISTAS = 0;      // aristas entre rocas de suelo con diferencia de altura < 7 cm: sin bisel
const tinteDe = (n, alto, fuerza) => { const t = TINTES[Math.floor(azar(n * 37 + 3) * TINTES.length)], az = Math.max(0, Math.min(1, (alto - 12) / 24)) * 0.5; return [0, 1, 2].map((j) => 1 + (t[j] - 1) * fuerza * (1 + az * (j === 2 ? 0.6 : j === 0 ? -0.6 : 0))); };
function pieza(anillos, colores, centro, tono, x, z) {
  if (Math.hypot(x + 104.5, z + 131.5) < 6) { const xs = anillos[0].map((p) => p[0]), zs = anillos[0].map((p) => p[2]); if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 3.5) return; }      // 10-dic (el autor, X de la izquierda): la pieza estriada = rodajas finas de una roca partida
  const pos = [], col = [], n = anillos[0].length;
  const tri = (pa, ca, pb, cb, pc, cc) => { pos.push(...pa, ...pb, ...pc); for (const [c0, pp] of [[ca, pa], [cb, pb], [cc, pc]]) { const c = typeof c0 === 'function' ? c0(pp[0], pp[2]) : c0; col.push(c[0] * tono * TINTE[0], c[1] * tono * TINTE[1], c[2] * tono * TINTE[2]); } };      // el color de un anillo puede ser una función (x, z) → degradado por vértice
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(centro, colores[0], anillos[0][j], colores[0], anillos[0][i], colores[0]);
    for (let k = 0; k < anillos.length - 1; k++) { tri(anillos[k][i], colores[k], anillos[k][j], colores[k], anillos[k + 1][i], colores[k + 1]); tri(anillos[k][j], colores[k], anillos[k + 1][j], colores[k + 1], anillos[k + 1][i], colores[k + 1]); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g = toCreasedNormals(g, 36 * Math.PI / 180);      // facetas limpias: cada cara capta la luz por separado
  const clave = Math.floor(x / 32) + ',' + Math.floor(z / 32);
  (lotes.get(clave) || lotes.set(clave, []).get(clave)).push(g);
  const forma = RAPIER.ColliderDesc.convexHull(new Float32Array(pos));
  if (forma) tierraCols.add(world.createCollider(forma.setFriction(1.2)).handle);      // es piedra: las ruedas levantan polvo
}
// (11-dic) JUNTAS MÍNIMAS: en cada vértice se miran las rocas que lo comparten. Solo es canto redondo (f = 1) si esta roca es MÁS ALTA que alguna vecina y ninguna es más alta;
// si hay una más alta (pared) o están a la misma altura, el bisel baja al mínimo (0,12) y la junta en V casi desaparece.
const vecinasVertice = (s, vx, vz, propia) => {
  const hs = [propia]; let todasSuelo = s.suelo, hi = 0, lo = 0, n = 0;
  for (const o of vecinas(vx, vz, 30)) {
    if (o === s || !o.poly || !o.poly.some(([ox, oz]) => Math.abs(ox - vx) < 0.08 && Math.abs(oz - vz) < 0.08)) continue;
    if (o.alto === undefined) continue;
    const h = o.alto + o.gx * (vx - o.x) + o.gz * (vz - o.z); hs.push(h); n++; if (!o.suelo) todasSuelo = false;
    if (h - propia >= 0.3) hi++; else if (propia - h >= 0.3) lo++;
  }
  return { hi, lo, n, todasSuelo, mx: Math.max(...hs), mn: Math.min(...hs), media: hs.reduce((a, b) => a + b, 0) / hs.length, propia };
};
const factorJunta = (q) => q.hi === 0 && q.lo > 0 ? 1 : 0.05;
for (const pasada of [0, 1]) for (const s of semillas) {
  const a = angulo(s.x, s.z), r = Math.hypot(s.x, s.z), rim = T.hondo(a), poly = celda(s, vecinas);
  if (poly.length < 3) continue;
  const c = clasificar(s), az = azar(s.n * 3 + 1), az2 = azar(s.n * 7 + 2);
  const n = poly.length, radio = poly.reduce((t, [x, z]) => t + Math.hypot(x - s.x, z - s.z), 0) / n;
  const suelos = poly.map(([x, z]) => hMalla(x, z)), pie = Math.min(...suelos) - 1.5;
  let alto, gx = 0, gz = 0, esSuelo = c.suelo || (!!c.m1 && pisa(poly, s.x, s.z)), barro = false;
  const emb = embocadura(s.x, s.z, 7 + radio);
  const monte = () => {
    if (r < rim - 2) return -4 + (T.alturaAnillo(a) + 4) * suave(rim - 11, rim - 1, r) * (0.45 + 0.7 * az);
    const anillo = T.alturaAnillo(a), borde = suave(225, 232, a) * (1 - suave(311, 318, a)), dentro = suave(rim - 2, rim + 24, r), fuera = 1 - suave(176, T.borde(a) - 6, r);
    return Math.round((anillo + Math.max(0, enTramos(PICO, a) - anillo) * borde * (0.3 + 0.7 * Math.min(dentro, fuera)) + (az - 0.45) * 6) / 1.3) * 1.3 + az2 * 0.5;
  };
  if (esSuelo) {
    const p = plano(s, poly, c.m1), m = c.m1; ({ a: alto, gx, gz } = p);
    barro = m.barro && c.d1 < 3;
    const salto = 0.02;      // (11-dic, el autor) suelo liso: sin escalones al azar entre rocas vecinas
    alto += (az - 0.5) * salto * (p.pisada ? 0.7 : 1);
    if (!p.dentro && !s.liso && !emb && az2 < (m.ruta === 'C' ? 0.5 : 0.28) && !m.vado) alto += m.ruta === 'C' ? 0.3 + az * 0.4 : 0.16 + az * 0.22;      // roca que sobresale a un lado: se sube o se rodea
    if (barro) alto -= 0.12;
    const lat = 0;
  } else if (c.m1 && c.d1 < c.R + 3.5) {
    if (c.m2 && c.d2 < c.R + 3.5) { const hi = Math.max(c.m1.h, c.m2.h), lo = Math.min(c.m1.h, c.m2.h); alto = hi - lo > 1.6 ? hi + 0.1 + az * 0.6 : hi + 1.2 + az * 1.4; }
    else if (r < rim - 1) alto = c.m1.h - 1.2 - az * 3;      // lado del valle: abierto, se puede caer
    else alto = Math.max(c.m1.h + 0.8 + az * 1.6, Math.min(monte(), c.m1.h + 3.5));
    if (c.m1.canon) alto = c.m1.h + 5 + az * 2.5;
  } else {
    alto = monte();
    if (c.m1) alto = Math.min(alto, c.m1.h + 3.5 + (c.d1 - c.R) * 1.1);
  }
  if (!esSuelo && emb) alto = -20;      // entrada y salida: hierba, ninguna roca delante
  if (QUITAR_PUNTOS.some(([qx, qz]) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > qz) !== (zj > qz) && qx < (xj - xi) * (qz - zi) / (zj - zi) + xi) d = !d; } return d; })) { alto = -20; gx = gz = 0; esSuelo = false; }      // (el autor: quitar lo marcado y nada más; la ruta ya la arreglará él)      // 10-dic (el autor, rocas marcadas con X en el mapa)
  if (!esSuelo && alto - hMalla(s.x, s.z) < 2.5 && caminoCerca(s.x, s.z, 45).some((m) => m.s < 75 && Math.hypot(m.x - s.x, m.z - s.z) < 45)) alto = -20;      // 10-dic (el autor: «quita las rocas que hay en el suelo» y «esta piedra que flota»): sin losas sueltas bajas en la entrada (primeros ~75 m de cada ruta)
  if (!esSuelo && r > T.borde(a) - 28 && !emb && !(c.m1 && c.d1 < c.R + 3.5)) alto = Math.max(alto, T.alturaAnillo(a) + 12 * suave(226, 240, a) * (1 - suave(300, 316, a)) + 3.5 + az * 2.5);      // pared exterior: tapa el borde del mundo
  // el río: cauce hundido entre paredes
  const rio = cauceEn(s.x, s.z);
  if (!esSuelo && rio.p) { const lim = rio.p.ancho + 0.6 + radio * 0.35; if (rio.d < lim) alto = rio.p.h - 0.75 - az * 0.35; else if (rio.d < lim + 4.5) alto = Math.max(alto, rio.p.h + 1.1 + az * 2); }      // cauce excavado y orillas altas que lo encajonan
  // la caída al valle, despejada: nada delante de la cortina de agua
  const boca = RIO.at(-2), pie2 = RIO.at(-1);
  if (HAY_RIO && !pisa(poly, s.x, s.z) && Math.hypot(s.x, s.z) < Math.hypot(...boca) - 0.5 && alSegmento(boca, [pie2[0] * 2 - boca[0], pie2[1] * 2 - boca[1]], s.x, s.z).d < 3 + radio * 0.6) { alto = Math.min(alto, -5.5 + az * 1.2); esSuelo = false; gx = gz = 0; }
  // nada tapa un camino ni una pasarela
  if (!esSuelo) for (const m of caminoCerca(s.x, s.z, radio + 4)) if (dPoligono(poly, m.x, m.z) < 0.5) alto = Math.min(alto, m.h - 0.3);
  for (const m of maderaCerca(s.x, s.z, radio + 3)) {      // bajo un puente, la roca nunca asoma por encima del tablero
    if (dPoligono(poly, m.x, m.z) >= 1.7) continue;
    const h = m.h - (!esSuelo && m.medio ? 1.4 : 0.22), aqui = alto + gx * (m.x - s.x) + gz * (m.z - s.z);
    if (aqui > h && aqui < h + 4) { alto = h; gx = gz = 0; }
  }
  if (NIVELAR_PUNTOS.some(([qx, qz]) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > qz) !== (zj > qz) && qx < (xj - xi) * (qz - zi) / (zj - zi) + xi) d = !d; } return d; })) { alto = PUENTE_ENTRADA_H; gx = gz = 0; }      // 10-dic (el autor): cima plana donde se apoya la entrada del puente
  if (s.fantasma) { alto = -20; gx = gz = 0; esSuelo = false; }
  if (s.muro) { const techo = Math.max(Math.max(...suelos) + 1.2 + 2.5 * azar(s.n * 53), Math.min(...suelos) + 3.5); alto = techo; gx = gz = 0; esSuelo = false; }      // 10-dic (el autor): el muro es para que el coche NO suba: rocas por encima del borde de la meseta, a distintas alturas
  if (QUITAR_ED.some(([qx, qz]) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > qz) !== (zj > qz) && qx < (xj - xi) * (qz - zi) / (zj - zi) + xi) d = !d; } return d; })) { alto = -20; gx = gz = 0; esSuelo = false; }      // 10-dic: rocas quitadas con el editor
  const plana = (x, z) => alto + gx * (x - s.x) + gz * (z - s.z);
  s.alto = alto; s.gx = gx; s.gz = gz; s.suelo = esSuelo;
  s.poly = poly;
  if (pasada === 0) continue;
  if (Math.max(...poly.map(([x, z], i) => plana(x, z) - suelos[i])) < 0.18) continue;
  const tono = 0.9 + 0.2 * azar(s.n * 29);
  TINTE = barro ? [1, 1, 1] : tinteDe(s.n, alto, esSuelo ? 0.7 : 1);
  for (const [x, z] of poly) { const q = Math.hypot(x, z); if (Math.abs(angulo(x, z) - AB) * T.G * q < 4 && plana(x, z) > -2) frente = Math.min(frente, q - 0.4); }
  if (esSuelo) {      // cima casi plana con el canto en bisel: dos rocas juntas dejan una junta, no una grieta
    const k = Math.max(0.55, 1 - 0.42 / radio), BIS_D = 0.6;      // (11-dic) suelo con bisel corto: con BIS_D 0,5 / k 1−0,9/radio el autopiloto C se atasca en C3 i≈348 y C4 i≈534-564      // (11-dic) bisel redondo: cuarto de círculo de ~0,9 m de ancho y 0,5 m de caída
    // (11-dic) SUELO LISO: cada vértice compartido por rocas de suelo cuyas alturas difieren menos de LISO_MAX toma la altura MEDIA de todas ellas → superficie continua, sin bisel ni junta.
    // Donde alguna vecina está a otro nivel (otra vuelta del zigzag) o no es suelo, el vértice conserva su plano y su bisel.
    const vec = poly.map(([vx, vz]) => vecinasVertice(s, vx, vz, plana(vx, vz)));
    const liso = vec.map((q) => q.todasSuelo && q.n > 0 && q.mx - q.mn < LISO_MAX ? q.media - q.propia : null);
    ARISTAS += poly.length; UNIDAS += liso.filter((d) => d !== null).length;
    const kv = liso.map((d) => d !== null ? 1 : k), dl = liso.map((d) => d !== null ? d : 0);
    const bis = poly.map(([vx, vz], i) => { if (liso[i] !== null) return 0; let dr = 99; for (const m of caminoCerca(vx, vz, 5)) dr = Math.min(dr, Math.hypot(m.x - vx, m.z - vz)); return factorJunta(vec[i]) * (0.28 + 0.72 * suave(1.2, 3.8, dr)); });
    const TS = [0, 18, 36, 54, 72, 90].map((d) => d * Math.PI / 180);
    const redondo = TS.map((t) => poly.map(([x, z], i) => { const kk = kv[i] + (1 - kv[i]) * Math.sin(t), qx = s.x + (x - s.x) * kk, qz = s.z + (z - s.z) * kk; return [qx, plana(qx, qz) + dl[i] - BIS_D * bis[i] * (1 - Math.cos(t)), qz]; }));
    const base = poly.map(([x, z]) => [s.x + (x - s.x) * 1.02, Math.min(pie, plana(x, z) - 0.9), s.z + (z - s.z) * 1.02]);
    pieza([...redondo, base], barro ? [TIERRA, TIERRA, TIERRA, TIERRA, TIERRA, TIERRA, LADO] : [senda(TECHO, c.m1.ruta, 1), senda(TECHO, c.m1.ruta, 0.95), senda(TECHO, c.m1.ruta, 0.85), senda(LABIO, c.m1.ruta, 0.75), senda(LABIO, c.m1.ruta, 0.65), senda(LABIO, c.m1.ruta, 0.55), PIE], [s.x, alto + 0.07 + dl.reduce((x0, y0) => x0 + y0, 0) / dl.length, s.z], tono, s.x, s.z);
  } else {
    const fMonte = poly.map(([vx, vz]) => factorJunta(vecinasVertice(s, vx, vz, alto)));
    const anilloP = (k, y, jit) => poly.map(([x, z], i) => [s.x + (x - s.x) * k + (azar(s.n * 11 + i + jit) - 0.5) * (jit ? 0.7 : 0), y + (jit === 7 ? (azar(s.n * 17 + i) - 0.5) * 2 : 0), s.z + (z - s.z) * k + (azar(s.n * 23 + i + jit) - 0.5) * (jit ? 0.7 : 0)]);
    const labio = Math.min(0.85, (alto - pie) * 0.4);
    const hombro = Math.min(3.6, (alto - pie) * 0.85), TH = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((d) => d * Math.PI / 180), K0 = 0.2;      // hombro redondo: cuarto de elipse de 1,7 m como mucho
    pieza([...TH.map((t) => anilloP(K0 + (1 - K0) * Math.sin(t) * 0.97, alto - hombro * (1 - Math.cos(t)), 0).map((p, i) => [p[0], alto - hombro * fMonte[i] * (1 - Math.cos(t)), p[2]])), anilloP(1.0, pie + (alto - pie) * 0.42, 7), anilloP(1.07, pie, 3)], [TECHO, TECHO, TECHO, TECHO, LABIO, LABIO, LABIO, LABIO, LADO, LADO, LADO, PIE], [s.x, alto + 0.16, s.z], tono, s.x, s.z);
  }
  nColumnas++;
}
// PARCHES DE TIERRA con plantas (lo que el autor pintó en verde): bajos, tumbados sobre la junta entre una roca grande y otra pequeña
for (const [zx, zz, zr] of VERDES) {
  const pares = [];
  for (const q of semillas) {
    if (q.alto === undefined || q.suelo || Math.hypot(q.x - zx, q.z - zz) > zr + 9) continue;
    for (const o of vecinas(q.x, q.z, (q.r + 12) * 0.9)) {
      if (o === q || o.alto === undefined || o.suelo || q.r < o.r * 1.35 || Math.abs(o.alto - q.alto) > 1.4) continue;
      const x = (q.x + o.x) / 2, z = (q.z + o.z) / 2;
      if (caminoCerca(x, z, 12).some((m) => Math.hypot(m.x - x, m.z - z) < 7) || maderaCerca(x, z, 10).length || embocadura(x, z, 12) || MUROS.some((P) => dentroPol(P, x, z) || Math.abs(dPoligono(P, x, z)) < 9)) continue;      // 10-dic: ni dentro ni junto al muro (quedaba la tierra y la hierba medio enterradas en la roca)
      pares.push({ x, z, y: Math.max(q.alto, o.alto), n: q.n });
    }
  }
  pares.sort((p, q) => Math.hypot(p.x - zx, p.z - zz) - Math.hypot(q.x - zx, q.z - zz));
  const puestos = [];
  for (const q of pares) {
    if (puestos.length >= 3) break; if (puestos.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 7)) continue; puestos.push(q);
    const R = 2.6 + azar(q.n + 5) * 1.2, anilloM = (k, y) => Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2, r = R * k * (0.8 + 0.4 * azar(q.n * 9 + i)); return [q.x + Math.cos(t) * r, q.y + y, q.z + Math.sin(t) * r * 0.8]; });
    pieza([anilloM(0.62, 0.3), anilloM(0.92, 0.17), anilloM(1.04, -0.1), anilloM(1.06, -1.8)], [HIERBA, HIERBA2, TIERRA, TIERRA], [q.x, q.y + 0.32, q.z], 1, q.x, q.z);
  }
}
// altura de la roca bajo un punto (el plano de la celda en la que cae)
const planoRoca = (x, z) => { let mejor = null, d = 1e9; for (const s of vecinas(x, z, 16)) { const q = (s.x - x) ** 2 + (s.z - z) ** 2; if (q < d && s.alto !== undefined) { d = q; mejor = s; } } return mejor ? (px, pz) => mejor.alto + mejor.gx * (px - mejor.x) + mejor.gz * (pz - mejor.z) : () => hMalla(x, z); };
const alturaRoca = (x, z) => planoRoca(x, z)(x, z);

// ningún hueco bajo el paso: donde las rocas vecinas dejan un agujero, otra roca lo tapa
for (const v of []) {      // 10-dic (el autor, X sobre las piezas estriadas): QUITADAS las rocas tapa-huecos (rodajas de 1,4 m a lo largo del camino); antes: RUTAS
  let ultimo = -9;
  for (let i = 8; i < v.length - 8; i++) {
    const m = v[i];
    if (m.s - ultimo < 1.4 || m.h - hMalla(m.x, m.z) < 0.8) continue;
    if (![-1.1, 0, 1.1].some((l) => alturaRoca(m.x + m.nx * l, m.z + m.nz * l) < m.h - 0.48)) continue;
    if (caminoCerca(m.x, m.z, 3).some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 1.6 && o.h < m.h - 1.8)) continue;      // debajo pasa otro camino
    ultimo = m.s;
    const anilloP = (k, y) => Array.from({ length: 7 }, (_, q) => { const t = q / 7 * Math.PI * 2, r = 1.55 * k * (0.85 + 0.3 * azar(i + q * 5)), x = m.x + Math.cos(t) * r, z = m.z + Math.sin(t) * r; return [x, y + m.pend * ((x - m.x) * m.dx + (z - m.z) * m.dz), z]; });
    pieza([anilloP(0.8, m.h - 0.16), anilloP(1, m.h - 0.42), anilloP(1.05, m.h - 2.6)], [TECHO, LABIO, PIE], [m.x, m.h - 0.12, m.z], 0.9 + 0.2 * azar(i), m.x, m.z);
  }
}

// a la entrada y salida de cada puente, una roca a la altura justa del tablero
for (const p of pasarelas) {
  const L = 7 * p.rampas + 4 * p.llanos;
  for (const [a, tablero, sentido] of [[0, p.y0, -1], [L, p.y0 + p.rampas * 1.6, 1]]) {
    const cx = p.x0 + p.dx * (a + sentido * 1.5), cz = p.z0 + p.dz * (a + sentido * 1.5);
    // en rampa suave: a la altura del tablero por el lado del puente y a la del camino por el otro
    const cota = (x, z) => { let h = null, d = 1e9; for (const m of caminoCerca(x, z, 5)) { const q = Math.hypot(m.x - x, m.z - z) + Math.abs(m.h - tablero) * 0.3; if (q < d) { d = q; h = m.h; } } return h === null ? tablero : Math.min(tablero, h + 0.15); };
    const marco = (u, v, h) => [cx + p.dx * u - p.dz * v, h, cz + p.dz * u + p.dx * v];
    const anilloP = (k, baja) => [[-1.6, -1.5], [0, -1.9], [1.6, -1.5], [1.6, 1.5], [0, 1.9], [-1.6, 1.5]].map(([u, v]) => { const [x, , z] = marco(u * k, v * k, 0); return marco(u * k, v * k, (u * sentido < 0 ? tablero : cota(x, z)) - baja); });
    pieza([anilloP(0.92, 0.08), anilloP(1.02, 0.34), anilloP(1.08, 2.8)], [TECHO, LABIO, PIE], [cx, cota(cx, cz) - 0.06, cz], 1, cx, cz);
  }
}

// ---------------------------------------- piedras sueltas: sendero colocado (sencilla), rastro de piedrecitas (complicada) y bolos
function piedra(x, y, z, rx, rz, alto, giro, color, semilla) {
  const lados = 7, apoyo = planoRoca(x, z), anilloP = (k, h) => Array.from({ length: lados }, (_, i) => { const t = i / lados * Math.PI * 2, j = k * (0.82 + 0.36 * azar(semilla * 7 + i)), lx = Math.cos(t) * rx * j, lz = Math.sin(t) * rz * j, qx = x + lx * Math.cos(giro) + lz * Math.sin(giro), qz = z - lx * Math.sin(giro) + lz * Math.cos(giro); return [qx, apoyo(qx, qz) + h, qz]; });
  pieza([anilloP(0.72, y), anilloP(1, y * 0.45), anilloP(1.08, -alto)], [color, color, LADO], [x, apoyo(x, z) + y + 0.03, z], 0.94 + 0.14 * azar(semilla * 3), x, z);
}
const junto = (m) => pasarelas.some((p) => Math.hypot(p.bajo.x - m.x, p.bajo.z - m.z) < 5 || Math.hypot(p.alto.x - m.x, p.alto.z - m.z) < 5);
let k = 0;
for (const v of []) {      // (11-dic, el autor) FUERA las piedras sueltas desperdigadas (sencilla y complicada); las colocaremos a propósito marcando la ruta
  const L = v.at(-1).s;
  let s = 8;
  while (s < L - 8) {
    const m = v[Math.min(v.length - 1, Math.round(s / L * (v.length - 1)))]; k++;
    const j = (n) => azar(k * 13 + n) - 0.5, nada = m.s < 56 || m.s > m.L - 62 || m.barro || m.vado || m.h - hMalla(m.x, m.z) < 0.3 || enRio(m.x, m.z).d < 4;
    if (hecho(m)) {      // dos piedras planas por fila, bastante regulares
      s += 2.7;
      if (nada) continue;
      for (const lado of [-1, 1]) piedra(m.x + m.nx * (lado * 1.1 + j(lado + 3) * 0.2), 0.14 + j(lado + 5) * 0.04, m.z + m.nz * (lado * 1.1 + j(lado + 3) * 0.2), 1.25, 1.05, 0.3, Math.atan2(m.dx, m.dz) + j(lado + 7) * 0.4, SENDA, k * 3 + lado);
      continue;
    }
    if (m.ruta === 'C') {
      s += 2.3;
      if (nada || junto(m)) continue;
      if ((m.s % 83) < 7) piedra(m.x + m.nx * j(1) * 1.4, 0.13, m.z + m.nz * j(1) * 1.4, 0.7 + azar(k + 4) * 0.4, 0.6 + azar(k + 8) * 0.3, 0.28, azar(k + 2) * 6, SENDA, k + 100);      // rastro corto de piedrecitas
      else if (azar(k * 13 + 4) < 0.3) { const l = (j(2) < 0 ? -1 : 1) * (1.5 + Math.abs(j(2)) * 3.4); piedra(m.x + m.nx * l, 0.3 + azar(k + 6) * 0.22, m.z + m.nz * l, 0.7 + azar(k + 1) * 0.6, 0.6 + azar(k + 5) * 0.5, 0.3, azar(k + 2) * 6, TECHO, k + 200); }
    } else {
      s += 4.2;
      if (nada || junto(m)) continue;
      if (azar(k * 13 + 4) < 0.3) { const l = j(2) * 6; piedra(m.x + m.nx * l, 0.24 + azar(k + 6) * 0.16, m.z + m.nz * l, 0.65 + azar(k + 1) * 0.5, 0.55 + azar(k + 5) * 0.4, 0.3, azar(k + 2) * 6, TECHO, k + 300); }
    }
  }
}
// (11-dic) ROCAS QUE MARCAN LA RUTA SENCILLA: medianas y grandes, a los lados del carril, a rachas (tramos con y tramos sin); en los tramos de roca, solo alguna; junto a puentes, ninguna.
{
  const v = SENCILLA, L = v.at(-1).s, cerca10 = (m) => pasarelas.some((p) => Math.hypot(p.bajo.x - m.x, p.bajo.z - m.z) < 10 || Math.hypot(p.alto.x - m.x, p.alto.z - m.z) < 10);
  let s = 62, q = 0; MARCAS = 0;
  while (s < L - 66) {
    const m = v[Math.min(v.length - 1, Math.round(s / L * (v.length - 1)))]; q++;
    const tierra = m.tipo === 'tierra';
    s += tierra ? 3.5 + azar(q * 3 + 1) * 9 : 16 + azar(q * 3 + 2) * 24;
    if (cerca10(m) || m.barro || m.canon || m.s < 110) continue;      // 10-dic (el autor: «quita las rocas que hay en el suelo»): ninguna en el arranque (primeros 110 m)
    if (tierra && Math.sin(m.s * 0.05 + azar(77) * 6.28) < -0.2) continue;      // racha sin rocas
    for (let b = 0; b < (tierra && azar(q * 5 + 9) > 0.8 ? 2 : 1); b++) {
      const rx = 0.8 + azar(q * 7 + b * 31) * 1.0, rz = rx * (0.7 + 0.3 * azar(q * 11 + b)), lado = b ? -(azar(q * 5 + 3) > 0.5 ? 1 : -1) : (azar(q * 5 + 3) > 0.5 ? 1 : -1), l = lado * (2.5 + rx + 0.1 + azar(q * 13 + b) * 0.9);
      const x = m.x + m.nx * l, z = m.z + m.nz * l;
      const dh = alturaRoca(x, z) - m.h; if (dh > 0.5 || dh < -0.35 || maderaCerca(x, z, 4).length) continue;      // 10-dic (el autor: «esta piedra que flota»): antes aceptaba hasta 1,6 m por debajo del carril = colgando en el aire      // ni enterrada en una pared más alta ni colgando lejos
      if (caminoCerca(x, z, 2.5 + rx).some((o) => !(o.ruta === 'S' && Math.abs(o.s - m.s) < 30) && Math.hypot(o.x - x, o.z - z) < 2.5 + rx * 0.9)) continue;      // sin invadir el carril de otra vuelta
      if (SIN_MARCAS.some(([qx, qz]) => Math.hypot(qx - x, qz - z) < 7)) continue;
      TINTE = [1, 1, 1]; MARCAS++; LISTA_MARCAS.push({ x: +x.toFixed(1), z: +z.toFixed(1), h: +m.h.toFixed(1), rx: +rx.toFixed(2), tipo: m.tipo, s: Math.round(m.s) });
      piedra(x, 0.4 + rx * 0.5, z, rx, rz, 0.3, azar(q + b * 3) * 6.28, [0.55, 0.5, 0.66], q * 17 + b);      // lila más claro que el suelo para que se lea
    }
  }
}
// piedras grandes dentro del agua, que la parten en hilos
POZAS.forEach((p, i) => {
  const ex = p.b[0] - p.a[0], ez = p.b[1] - p.a[1], L = Math.hypot(ex, ez);
  for (let u = 2.5, q = 0; u < L - 1; u += 3.4, q++) {
    const lado = (azar(i * 31 + q) - 0.5) * 5, x = p.a[0] + ex * u / L - ez / L * lado, z = p.a[1] + ez * u / L + ex / L * lado;
    if (caminoCerca(x, z, 5).some((m) => Math.hypot(m.x - x, m.z - z) < 2.8)) continue;
    const base = alturaRoca(x, z);
    piedra(x, Math.max(0.3, p.w + 0.35 + azar(q + i) * 0.4 - base), z, 0.8 + azar(q * 3 + i) * 0.8, 0.7 + azar(q * 5 + i) * 0.6, 0.4, azar(q + 9) * 6, TECHO, q + i * 50 + 400);
  }
});
// cima: plataforma amplia
const cima = SENCILLA.reduce((m, p) => (p.h > m.h ? p : m), SENCILLA[0]);
const mallasRoca = [];      // (10-dic) un trozo por cada 32 m: el juego los apaga por distancia (trozosVista)
for (const geos of lotes.values()) { const m = new THREE.Mesh(mergeGeometries(geos), matRoca); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); mallasRoca.push(m); }

// ---------------------------------------- pasarelas de madera
const loader = new GLTFLoader(), cols = {}, mallas = {};
await Promise.all(['KIT_rampa', 'KIT_recto_entero', 'KIT_recto_huecos', 'KIT_poste', 'KIT_escalera', 'KIT_vigas', 'KIT_troncos', 'KIT_curva_izq', 'KIT_curva_der', 'KIT_rampa_curva_izq', 'KIT_rampa_curva_der', 'KIT_balancin', 'KIT_balancin_tabla', 'KIT_descansillo'].map(async (n) => {
  const buf = await fetch(KIT + kit.piezas[n].archivo).then((r) => r.arrayBuffer());
  cols[n] = leerCOL(buf);
  const gltf = await loader.parseAsync(buf, ''), quitar = [];
  gltf.scene.traverse((o) => { if (o.name.startsWith('COL_')) quitar.push(o); else if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  quitar.forEach((o) => o.removeFromParent());
  mallas[n] = gltf.scene;
}));
const arriba = new THREE.Vector3(0, 1, 0);
for (const p of pasarelas) {
  const local = montar(kit, orden(p)), giro = Math.atan2(-p.dz, p.dx);
  const piezas = local.piezas.map((q) => { const v = rot(giro, ...q.pos); return { ...q, pos: [v[0] + p.x0, v[1] + p.y0, v[2] + p.z0], rumbo: q.rumbo + giro }; });
  for (const q of piezas) { const m = mallas[q.nombre].clone(); m.position.set(...q.pos); m.rotation.y = q.rumbo; scene.add(m); }
  crearColliders(RAPIER, world, kit, { piezas, patas: [] }, cols, false);
  for (const q of piezas) for (const s of [-1.25, 1.25]) {
    const x = q.pos[0] + Math.sin(q.rumbo) * s, z = q.pos[2] + Math.cos(q.rumbo) * s, a = new THREE.Vector3(x, q.pos[1] - 0.3, z), b = new THREE.Vector3(x, Math.max(hMalla(x, z) - 0.3, q.pos[1] - 6), z), m = mallas.KIT_poste.clone();
    m.position.copy(b); m.quaternion.setFromUnitVectors(arriba, a.clone().sub(b).normalize()); m.scale.set(0.8, a.distanceTo(b) / kit.nivel, 0.8); scene.add(m);
  }
}

// ---------------------------------------- PEQUEÑAS RUTAS DE MADERA (11-dic, el autor): donde el piloto se atascaba en una subida de roca,
// una extensión de la zona 1: escalera de tablones, vigas, curva, balancín, troncos... sin barandillas (caerse es parte del juego).
// 'curva_?' se resuelve sola: se prueba a izquierda y derecha y se queda la que más se pega al camino.
const SITIOS = [
  { ruta: 1, t: 0.2669, dy: 0.1, listas: [['escalera', 'rampa_curva_?', 'vigas', 'recto_huecos'], ['rampa_curva_?', 'escalera', 'vigas', 'recto_huecos']] },
];
for (const s of SITIOS) s.i = enT(RUTAS[s.ruta], s.t);
const balancinesM = [], tablasM = [], infoSitios = [];
for (const s of SITIOS) {
  const v = RUTAS[s.ruta], a = v[s.i], b = v[Math.min(v.length - 1, s.i + 8)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, giro = Math.atan2(-dz, dx);
  const variantes = s.listas.flatMap((lst) => lst.reduce((acc, n) => n.endsWith('?') ? acc.flatMap((q) => [[...q, n.slice(0, -1) + (n.includes(':') ? '1' : 'izq')], [...q, n.slice(0, -1) + (n.includes(':') ? '2' : 'der')]]) : acc.map((q) => [...q, n]), [[]]));
  let mejor = null;
  for (const lista of variantes) {
    const local = montar(kit, lista.map((n) => (n.includes(':') ? [n.split(':')[0], +n.split(':')[1]] : [n, 0]))), eje = local.eje.map((q) => { const w = rot(giro, ...q); return [w[0] + a.x, w[1] + a.h + s.dy, w[2] + a.z]; });
    let err = 0, maxe = 0; for (const e of eje) { let d = 1e9; for (let k = s.i; k < Math.min(v.length, s.i + 260); k++) d = Math.min(d, Math.hypot(v[k].x - e[0], v[k].z - e[2])); err += d; maxe = Math.max(maxe, d); }
    err /= eje.length; if (!mejor || err < mejor.err) mejor = { lista, local, err, maxe, eje };
  }
  const piezas = mejor.local.piezas.map((q) => { const w = rot(giro, ...q.pos); return { ...q, pos: [w[0] + a.x, w[1] + a.h + s.dy, w[2] + a.z], rumbo: q.rumbo + giro }; });
  infoSitios.push({ i: s.i, lista: mejor.lista.join(','), err: +mejor.err.toFixed(2), maxe: +mejor.maxe.toFixed(2), fin: mejor.eje.at(-1).map((n) => +n.toFixed(1)) });
  for (const q of piezas) { const m = mallas[q.nombre].clone(); m.position.set(...q.pos); m.rotation.y = q.rumbo; scene.add(m); }
  for (const bl of crearColliders(RAPIER, world, kit, { piezas, patas: [] }, cols, false)) {
    const t = mallas[bl.vaiven ? 'KIT_colgante' : bl.nombre].clone(); t.position.set(...bl.centro); t.rotation.order = 'YZX'; t.rotation.set(0, bl.rumbo, bl.ang); scene.add(t); balancinesM.push(bl); tablasM.push(t);
  }
  for (const q of piezas) for (const sd of [-1.25, 1.25]) {
    const x = q.pos[0] + Math.sin(q.rumbo) * sd, z = q.pos[2] + Math.cos(q.rumbo) * sd; const suelo = alturaRoca(x, z); if (suelo >= q.pos[1] - 0.35) continue; const a2 = new THREE.Vector3(x, q.pos[1] - 0.3, z), b2 = new THREE.Vector3(x, Math.max(suelo - 0.1, q.pos[1] - 6), z), m = mallas.KIT_poste.clone();
    m.position.copy(b2); m.quaternion.setFromUnitVectors(arriba, a2.clone().sub(b2).normalize()); m.scale.set(0.8, a2.distanceTo(b2) / kit.nivel, 0.8); scene.add(m);
  }
}

// ---------------------------------------- PUENTE FIJO DE ROCA A ROCA (10-dic, el autor; opción A): 5 rectos del kit (20 m) de la roca del este (x -103) a la del oeste (x -123), z -126,
// tablero a PUENTE_H, con postes a los lados como las pasarelas de la zona 1. Debajo pasa el coche si se cae.
const PUENTE_H = 11.3;
{
  const giro = Math.PI, o = [-101.5, PUENTE_H, -126], local = montar(kit, [['recto_entero', 0], ['recto_entero', 0], ['recto_entero', 0], ['recto_entero', 0], ['recto_entero', 0], ['recto_entero', 0]]);
  const piezas = local.piezas.map((q) => { const w = rot(giro, ...q.pos); return { ...q, pos: [w[0] + o[0], w[1] + o[1], w[2] + o[2]], rumbo: q.rumbo + giro }; });
  for (const q of piezas) { const m = mallas[q.nombre].clone(); m.position.set(...q.pos); m.rotation.y = q.rumbo; scene.add(m); }
  crearColliders(RAPIER, world, kit, { piezas, patas: [] }, cols, false);
  for (const q of piezas) for (const sd of [-1.25, 1.25]) {
    const x = q.pos[0] + Math.sin(q.rumbo) * sd, z = q.pos[2] + Math.cos(q.rumbo) * sd, suelo = alturaRoca(x, z);
    const a2 = new THREE.Vector3(x, q.pos[1] - 0.3, z), b2 = new THREE.Vector3(x, Math.max(suelo - 0.1, q.pos[1] - 6), z), m = mallas.KIT_poste.clone();
    m.position.copy(b2); m.quaternion.setFromUnitVectors(arriba, a2.clone().sub(b2).normalize()); m.scale.set(0.8, a2.distanceTo(b2) / kit.nivel, 0.8); scene.add(m);
  }
}

// ---------------------------------------- RELLENOS DE TIERRA (11-dic, el autor): en los puntos conflictivos una rampa ancha de tierra con hierba en los bordes,
// que sigue el camino con una altura suavizada (sin escalones ni giros estrechos). Encima, plantas del juego: hierba, helechos y alguna bellota (escala).
const RELLENOS = [/* 10-dic (el autor, 2.ª vez): quitado el 1.º relleno (rampa gris en C1 k160-192) { ruta: 1, t0: 0.0706, t1: 0.0847, h0: 12.4, h1: 15.5, ancho: 5.2 }, */ { ruta: 1, t0: 0.1491, t1: 0.1694, h0: 17.5, h1: 20.45, ancho: 5.6 }];
for (const r of RELLENOS) { r.i0 = enT(RUTAS[r.ruta], r.t0); r.i1 = enT(RUTAS[r.ruta], r.t1); }
const TIERRA2 = TECHO, BORDE = LABIO, FALDA = LADO;      // (11-dic) el relleno ya no es una losa marrón con borde verde: gravilla de la ruta C y laterales de roca      // 10-dic (el autor: «quita esa pieza gris», C1 k=144): quitar el relleno deja la ruta C ATASCADA en k~181 (probado), así que se queda pero del color de la roca (antes gris gravilla)
const alturaRelleno = (r, k) => { const t = Math.max(0, Math.min(1, (k - r.i0) / (r.i1 - r.i0))); return r.h0 + (r.h1 - r.h0) * t * t * (3 - 2 * t); };
const rellenoGeos = [];
for (const r of RELLENOS) {
  const v = RUTAS[r.ruta], PASO = 3, w = r.ancho;
  for (let k = r.i0; k + PASO <= r.i1; k += PASO) {
    const a = v[k], b = v[k + PASO], ha = alturaRelleno(r, k) + 0.03, hb = alturaRelleno(r, k + PASO) + 0.03;
    const P = (m, l, h) => [m.x + m.nx * l, h, m.z + m.nz * l], lats = [-w, -w + 1, w - 1, w], pos = [], col = [], todos = [];
    const tri = (p, q, s, c) => { pos.push(...p, ...q, ...s); for (let n = 0; n < 3; n++) col.push(...c); };
    for (let j = 0; j < 3; j++) { const c = j === 1 ? TIERRA2 : BORDE, A0 = P(a, lats[j], ha), A1 = P(a, lats[j + 1], ha), B0 = P(b, lats[j], hb), B1 = P(b, lats[j + 1], hb); tri(A0, A1, B0, c); tri(A1, B1, B0, c); }      // (11-dic) orientación corregida: la cara de arriba miraba hacia abajo y con la luz nueva salía casi negra
    for (const [l, lado] of [[-w, 0], [w, 1]]) { const A0 = P(a, l, ha), B0 = P(b, l, hb), A1 = P(a, l * 1.0, ha - 1.8), B1 = P(b, l * 1.0, hb - 1.8); lado ? (tri(A0, A1, B0, FALDA), tri(B0, A1, B1, FALDA)) : (tri(A0, B0, A1, FALDA), tri(B0, B1, A1, FALDA)); }
    for (const l of lats) { todos.push(...P(a, l, ha), ...P(b, l, hb), ...P(a, l, ha - 1.8), ...P(b, l, hb - 1.8)); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    rellenoGeos.push(toCreasedNormals(g, 50 * Math.PI / 180));
    const forma = RAPIER.ColliderDesc.convexHull(new Float32Array(todos)); if (forma) tierraCols.add(world.createCollider(forma.setFriction(1.2)).handle);      // es piedra: las ruedas levantan polvo
  }
}
if (rellenoGeos.length) { const m = new THREE.Mesh(mergeGeometries(rellenoGeos), matRoca); m.castShadow = m.receiveShadow = true; scene.add(m); }

// plantas del juego (ASSETS/escala/piezas.js y ASSETS/hierba-y-flores): sin colisión, repartidas por los bordes de la tierra y, de vez en cuando, una bellota
const sueloEn = (x, z) => { const h = world.castRay(new RAPIER.Ray({ x, y: 90, z }, { x: 0, y: -1, z: 0 }), 150, true); return h ? 90 - h.timeOfImpact : hMalla(x, z); };
const matas = [];
await Promise.all(['MATA_HIERBA_A', 'MATA_HIERBA_SECA'].map(async (n) => { const g = await loader.loadAsync('../ASSETS/hierba-y-flores/' + n + '.glb'); g.scene.traverse((o) => { if (o.isMesh) o.castShadow = false; }); const c = new THREE.Box3().setFromObject(g.scene), alto = c.max.y - c.min.y || 1; matas.push({ obj: g.scene, alto, n }); }));
PZ.reinicia(11);
// CAMPO de tierra con plantas (como la zona 1): hierba por todo el relleno, helechos MUY grandes (los de la zona 1: ×1,9 de 2,4-3 m) a los lados del carril y alguna bellota.
// Las plantas solo se ponen donde la tierra es la superficie (no donde la roca asoma por encima).
const HELECHO_K = 1.9, PLANTAS_EN_RELLENO = false;      // 11-dic: apagadas por ahora (tapaban el camino)
for (const r of PLANTAS_EN_RELLENO ? RELLENOS : []) {
  const v = RUTAS[r.ruta];
  const sobreTierra = (x, z, y) => alturaRoca(x, z) <= y - 0.08;
  for (let k = r.i0 + 1, n = 0; k < r.i1; k += 2, n++) {
    const m = v[k], y = alturaRelleno(r, k) + 0.03;
    for (let j = 0; j < 4; j++) {
      const q = azar(k * 3.1 + j * 7.7), l = (azar(k * 1.7 + j * 2.3) * 2 - 1) * (r.ancho - 1.2), x = m.x + m.nx * l + (azar(k + j) - 0.5), z = m.z + m.nz * l + (azar(k * 2 + j) - 0.5);
      if (!sobreTierra(x, z, y)) continue;
      let o;
      if (q < 0.7) { const t = matas[q < 0.45 ? 0 : 1], h = 1.1 + azar(k * 4.1 + j) * 1.1; o = t.obj.clone(); o.scale.setScalar(h / t.alto); }
      else if (q < 0.9 && Math.abs(l) > 2.3 && n % 3 === j % 3) { o = helechoOficial((azar(k * 5.7 + j) < 0.35 ? 1.6 : 2.4) * (0.85 + azar(k + j * 3) * 0.3)); o.scale.setScalar(HELECHO_K); }
      else if (q >= 0.96) o = bellotaOficial(0.45);
      else continue;
      o.position.set(x, y, z); o.rotation.y = azar(k * 6.1 + j) * 6.28; scene.add(o);
    }
  }
}
// (11-dic) ROCAS BAJAS ESCALABLES dentro de la ruta C: redondeadas, de 0,14-0,26 m de alto, con faldón suave (~17°) (< 0,35: la marcha 1 las sube). Una cada ~25 m, a un lado o al otro del eje, lejos de vados, rellenos y pasarela.
const piedrasC = [], PIEDRAS_C = [];
{
  const v = RUTAS[1], evitar = [...RELLENOS.map((r) => [r.i0 - 25, r.i1 + 25]), ...SITIOS.map((s) => [s.i - 30, s.i + 260])];
  for (let i = 60, n = 0; i < v.length - 60; i += 60 + Math.floor(azar(n * 5.3) * 40), n++) {
    const m = v[i]; if (m.vado || evitar.some(([a, b]) => i > a && i < b) || enRio(m.x, m.z).d < 6) continue;
    const lado = azar(n * 3.1) < 0.5 ? -1 : 1, off = lado * (0.45 + azar(n * 7.7) * 0.9), x = m.x + m.nx * off, z = m.z + m.nz * off, y = m.h - 0.02;      // (el suelo aún no se puede consultar con rayos: aún no ha dado ningún paso la física)
    if (SIN_MARCAS.some(([qx, qz]) => Math.hypot(qx - x, qz - z) < 12)) continue;      // círculo de el autor: piedrecita de la ruta C que no quiere
    const R = 0.55 + azar(n * 9.1) * 0.35, H = 0.14 + azar(n * 11.3) * 0.12, lados = 9, rot = azar(n) * 6.28;
    const anillo = (k, dy, jit) => Array.from({ length: lados }, (_, q) => { const a = rot + q / lados * 6.283, rr = R * k * (1 + (azar(n * 13 + q * 3 + jit) - 0.5) * 0.3); return [x + Math.cos(a) * rr, y + dy, z + Math.sin(a) * rr]; });
    const anillos = [anillo(0.3, H, 0), anillo(0.75, H * 0.72, 1), anillo(1.2, H * 0.3, 2), anillo(1.6, -0.3, 3)], cols = [[0.5, 0.46, 0.55], [0.46, 0.42, 0.52], [0.4, 0.37, 0.46], [0.27, 0.25, 0.4]];
    const pos = [], col = []; const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); col.push(...ca, ...cb, ...cc); };
    const centro = [x, y + H + 0.01, z];
    for (let q = 0; q < lados; q++) { const w = (q + 1) % lados; tri(centro, anillos[0][w], anillos[0][q], cols[0], cols[0], cols[0]); for (let k = 0; k < 3; k++) { tri(anillos[k][q], anillos[k][w], anillos[k + 1][q], cols[k], cols[k], cols[k + 1]); tri(anillos[k][w], anillos[k + 1][w], anillos[k + 1][q], cols[k], cols[k + 1], cols[k + 1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    piedrasC.push(toCreasedNormals(g, 60 * Math.PI / 180)); PIEDRAS_C.push({ i, x: +x.toFixed(1), z: +z.toFixed(1), alto: +H.toFixed(2) });
    const f = RAPIER.ColliderDesc.convexHull(new Float32Array(anillos.flat().flat())); if (f) tierraCols.add(world.createCollider(f.setFriction(1.2)).handle);      // es piedra: las ruedas levantan polvo
  }
  if (piedrasC.length) { const mm = new THREE.Mesh(mergeGeometries(piedrasC), matRoca); mm.castShadow = mm.receiveShadow = true; scene.add(mm); }
}
// bellotas sueltas por la ruta (aunque no haya hierba), para no perder la escala de vista
for (const [ru, tt] of [[1, 0.0397], [1, 0.1323], [1, 0.2294], [1, 0.397], [1, 0.6176], [1, 0.8161], [0, 0.1476], [0, 0.4797], [0, 0.8118]]) {
  const k = enT(RUTAS[ru], tt);
  const m = RUTAS[ru][k]; if (!m) continue; const l = (k % 2 ? 1 : -1) * 3.1, x = m.x + m.nx * l, z = m.z + m.nz * l, o = bellotaOficial(0.42);
  const sitio = new THREE.Group(); sitio.position.set(x, sueloEn(x, z) - 0.02, z); sitio.rotation.y = azar(k) * 6.28;
  if (k % 2) sitio.position.y += tumbar(o);
  sitio.add(o); scene.add(sitio);
}

// ---------------------------------------- lo que el juego principal necesita de la zona 2
const alCamino = (v, i) => { const m = v[Math.max(0, Math.min(v.length - 8, i))]; return { x: m.x, y: m.h + 1.1, z: m.z, yaw: Math.atan2(m.dx, m.dz) }; };
const CRUCE = alCamino(SENCILLA, 2);
const FIRME = { tipo: 'roca', grip: 1.1, rod: 0.6, lat: 1.05, vel: 1 }, BARRO = { tipo: 'barro', grip: 0.55, rod: 6, lat: 0.5, vel: 0.65 };
const LARGA = { tipo: 'roca', grip: 1.0, rod: 0.9, lat: 0.95, vel: 0.4 };      // sobre la roca la larga no deja correr
// agarre: solo dentro de la montaña (a ≤ 16 m de una ruta); fuera, el que ya tuviera el juego
const agarre = (x, z, base, car) => {
  const y = car.body.translation().y - 0.8, m = masCerca(x, z, y + 0.8);
  if (!m || (m.x - x) ** 2 + (m.z - z) ** 2 > 256) return base;
  if (m.barro && (m.x - x) ** 2 + (m.z - z) ** 2 < 5) return BARRO;
  return car.gear === 1 && y - hMalla(x, z) > 0.6 ? LARGA : FIRME;
};
const paso = (car, DT) => balancinesM.forEach((b) => b.paso(car, DT));
const dibujar = () => balancinesM.forEach((b, i) => { tablasM[i].rotation.z = b.ang; });
return { mallasRoca, RUTAS, SENCILLA, DIFICIL, masCerca, cercanos, alCamino, CRUCE, agarre, paso, dibujar, balancinesM, tablasM, infoSitios, pasarelas, PIEDRAS_C, nColumnas, angulo };
}

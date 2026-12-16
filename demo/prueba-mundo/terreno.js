// MUNDO EN BRUTO (4-dic): forma del terreno y sitios del mapa aprobado (mapa_anillo_v2). Sin Three.js: lo usan la página y node.
// Coordenadas: centro del anillo en (0,0); x = este, z = sur (norte = -z). Ángulo del anillo: 0 = este, 90 = sur. 1 unidad ≈ 14 cm reales.
import { montar, rot, CIRCUITOS } from '../prueba-puentes/circuito.js';

export const G = Math.PI / 180;
export const polar = (a, r) => [r * Math.cos(a * G), r * Math.sin(a * G)];
// en el ángulo 133 el borde se abre para dejar sitio al mirador
export const borde = (a) => 206 + 7 * Math.sin(a * G * 3) + 4 * Math.sin(a * G * 7 + 1) + 15 * Math.exp(-(((a - 133) / 17) ** 2));
export const hondo = (a) => 80 + 7 * Math.sin(a * G * 4 + 2) + 4 * Math.sin(a * G * 9);
export const FONDO = -7, AGUA_CHARCA = -8.2, AGUA_HONDA = -6.8, MEDIO = 222;
export const CHARCA = { x: 2, z: 14, rx: 30, rz: 23 };
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => a + (b - a) * t;

// altura del anillo según el ángulo (de la salida, dando la vuelta, hasta el final de la noche)
const PERFIL = [[92, 0], [105, 0], [130, 1], [145, 3], [170, 3.5], [188, 5], [210, 5.5], [222, 6.5], [262, 18], [278, 18], [300, 15], [318, 11], [345, 7], [380, 5], [405, 2], [430, 0.5], [452, 0]];
export const enAnillo = (a) => ((a - 92) % 360 + 360) % 360 + 92;
export function alturaAnillo(a) {
  const v = enAnillo(a);
  let i = 1; while (i < PERFIL.length - 1 && PERFIL[i][0] < v) i++;
  const [a0, h0] = PERFIL[i - 1], [a1, h1] = PERFIL[i];
  return mezcla(h0, h1, suave(a0, a1, v));
}

// ---------------- circuitos de puentes: dónde va cada uno, girado siguiendo el anillo ----------------
export const SITIOS = [{ a: 117, r: 142, base: 1 }, { a: 157, r: 140, base: 3.2 }, { a: 198, r: 144, base: 5.1 }];
// PASARELA 3 «LA COLINA» (4-dic, línea marrón de el autor): casi una vuelta entera subiendo, pasa por encima de su entrada y salta el río
const VUELTA = { x: -140, z: -8, R: 17, desde: -60 };      // círculo alrededor de la colina; 'desde' = ángulo donde se entra
export const PASARELA3 = (() => {
  const LARGO = { recto_entero: 4, recto_huecos: 4, rampa: 7, vigas: 6, colgante: 8, descansillo: 5, escalera: 5, cornisa: 6, cornisa_B: 6, troncos: 5, hundida: 7, arco: 8 };
  const vuelta = ['rampa', 'recto_entero', 'vigas', 'rampa', 'recto_huecos', 'colgante', 'descansillo', 'escalera', 'cornisa', 'cornisa_B', 'troncos', 'hundida', 'rampa', 'recto_entero', 'arco', 'recto_huecos', 'recto_entero'];
  const giro = (a, b) => (a + b) / 2 / VUELTA.R / G;      // grados entre dos piezas para seguir el círculo
  const piezas = [['recto_entero', 0]];
  vuelta.forEach((n, i) => piezas.push([n, 0, giro(i ? LARGO[vuelta[i - 1]] : 0, LARGO[n])]));
  // tramo final (4-dic, el autor: «muy sencillo»): eses peraltadas, puente largo sobre el río y bajada en quiebros con balancín
  piezas.push(['recto_entero', 0, giro(LARGO[vuelta.at(-1)], 0)], ['peralte_der', 0], ['recto_huecos', 0], ['peralte_izq', 0], ['vigas', 0], ['colgante_largo', 0],
    ['peralte_izq', 0], ['rampa', 'baja'], ['peralte_der', 0], ['balancin', 0], ['rampa', 'baja'], ['peralte_der', 0], ['rampa', 'baja'], ['peralte_izq', 0], ['rampa', 'baja']);
  const h = (90 - VUELTA.desde) * G, entra = [VUELTA.x + VUELTA.R * Math.cos(VUELTA.desde * G), VUELTA.z + VUELTA.R * Math.sin(VUELTA.desde * G)];
  return { nombre: 'La colina', piezas, control: 8, porEje: true, enRoca: [9, 10, 11, 12],
    ramal: { pieza: 7, salida: 1, piezas: [['rampa', 0], ['escalera', 0]] },      // subida a la cima desde el descansillo (pide neumáticos nuevos)
    en: { x: entra[0] - Math.cos(h) * 4, z: entra[1] + Math.sin(h) * 4, giro: h },      // dónde empieza la primera pieza y hacia dónde mira
    paredes: [[3, 0.5, 'conj_torres_A', 0.45, 3.8, 1.1], [9, 0.3, 'conj_torres_B', 0.5, 7.4, 0.3], [9, 0.8, 'conj_torres_C', 0.45, 6.6, 2.2], [10, 0.4, 'conj_torres_A', 0.5, 7.2, 1.9], [12, 0.5, 'conj_macizo_C', 0.35, 6.4, 0.8],
      [2, 0.5, 'conj_torres_B', 0.45, 3.4, 2.4], [4, 0.7, 'conj_torres_C', 0.45, 4.4, 0.9], [5, 0.5, 'conj_macizo_B', 0.35, 5, 2.0], [11, 0.5, 'conj_torres_B', 0.5, 6.6, 4.1], [13, 0.5, 'conj_macizo_A', 0.35, 7.2, 1.4], [14, 0.6, 'conj_torres_A', 0.5, 8, 5.2]] };      // asoman poco por encima de la madera
})();
export function colocarCircuitos(kit) {
  return [CIRCUITOS[0], CIRCUITOS[1], PASARELA3].map((datos, k) => {
    const local = montar(kit, datos.piezas, datos.ramal), xs = local.eje.map((e) => e[0]), zs = local.eje.map((e) => e[2]);
    const caja = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    local.paredes = datos.paredes;
    const s = SITIOS[k], en = datos.en, giro = en ? en.giro : -(s.a + 90) * G, o = polar(s.a, s.r);
    const c = rot(giro, (caja[0] + caja[1]) / 2, 0, (caja[2] + caja[3]) / 2), t = en ? [en.x, s.base, en.z] : [o[0] - c[0], s.base, o[1] - c[2]];
    const aMundo = (p) => { const q = rot(giro, p[0], p[1], p[2]); return [q[0] + t[0], q[1] + t[1], q[2] + t[2]]; };
    const aLocal = (x, y, z) => { const q = rot(-giro, x - t[0], y - t[1], z - t[2]); return { x: q[0], y: q[1], z: q[2] }; };
    const mundo = {                      // lo que necesitan las colisiones y las piezas que se mueven
      piezas: local.piezas.map((p) => ({ ...p, pos: aMundo(p.pos), rumbo: p.rumbo + giro })),
      patas: local.patas.map((p) => ({ ...p, pos: aMundo(p.pos), rumbo: p.rumbo + giro })),
    };
    const salida = datos.salida ?? -6, inicio = aMundo([salida, 0, 0]), fin = aMundo(local.fin);
    const dir = rot(giro, 1, 0, 0), sal = rot(giro + local.rumboFin, 1, 0, 0);
    const atras = [inicio[0] - dir[0] * 14, inicio[2] - dir[2] * 14], sale = [fin[0] + sal[0] * 8, fin[2] + sal[2] * 8];     // para llegar de frente y salir recto
    return { k, datos, local, mundo, atras, sale, giro, t, base: s.base, caja, aMundo, aLocal,
      inicio: { x: inicio[0], y: s.base + 1, z: inicio[2], yaw: Math.PI / 2 + giro }, fin: [fin[0], fin[2]],
      puntos: datos.porEje ? [[salida, 0, 0], [salida / 2, 0, 0], ...local.eje.filter((_, i) => i % 2 === 0), local.fin] : null };
  });
}
// distancia (en planta) de un punto al rectángulo que ocupa un circuito
export function distCircuito(c, x, z, margen = 8) {
  const p = c.aLocal(x, 0, z);
  if (c.puntos) { let m = 1e9; for (const e of c.puntos) m = Math.min(m, (e[0] - p.x) ** 2 + (e[2] - p.z) ** 2); return Math.max(0, Math.sqrt(m) - 1.6 - Math.min(margen, 4)); }      // circuito que rodea algo: cuenta la distancia a la madera, no a su rectángulo
  const [x0, x1, z0, z1] = c.caja, sal = (c.datos.salida ?? -6) - 3;
  return Math.hypot(Math.max(Math.min(x0, sal) - margen - p.x, 0, p.x - x1 - margen), Math.max(z0 - margen - p.z, 0, p.z - z1 - margen));
}

// distancia a las partes del circuito que van a ras de suelo (solo ahí se allana el terreno)
export function distRas(c, x, z) {
  const p = c.aLocal(x, 0, z); let m = 1e9;
  for (const e of c.puntos) if (e[1] < 0.8) m = Math.min(m, (e[0] - p.x) ** 2 + (e[2] - p.z) ** 2);
  return Math.sqrt(m);
}

// ---------------- caminos, rampas de tronco y paso de agua honda ----------------
const pp = (lista) => lista.map(([a, r]) => polar(a, r));
export const CASA = polar(97, 170);
export const BAJADA = { a: 48, r0: 122, r1: 60, ancho: 7 };          // el único paso al centro: agua honda
// 4-dic (el autor): fuera las rampas que bajaban al valle
export const TRONCOS = [].map((a) => {
  const p0 = polar(a, hondo(a) - 48), p1 = polar(a, hondo(a) + 3.5);
  return { a, p0, p1, y0: FONDO, y1: alturaAnillo(a), ancho: 8 };
});
export function caminos(circ) {
  const [c1, c2, c3] = circ, ini = (c) => [c.inicio.x, c.inicio.z];
  // la grava no se queda en el punto de salida del coche: sigue hasta meterse un poco bajo la primera tabla (y bajo la última)
  const enPlanta = (p) => [p[0], p[2]], tabla = (c) => enPlanta(c.aMundo([0.9, 0, 0]));
  const salidaDe = (c) => { const f = c.local.fin, h = c.local.rumboFin; return enPlanta(c.aMundo([f[0] - Math.cos(h) * 0.9, f[1], f[2] + Math.sin(h) * 0.9])); };
  return {
    paseo: [[CASA, c1.atras, ini(c1), tabla(c1)], [salidaDe(c1), c1.fin, c1.sale, c2.atras, ini(c2), tabla(c2)], [salidaDe(c2), c2.fin, [-141, 19], [-130, 20], [-117, 13], [-110, 2], [-110, -9], ini(c3), tabla(c3)], [salidaDe(c3), c3.fin, c3.sale, polar(214, 152), polar(222, 140)]],
    escalada: pp([[222, 140], [235, 165], [250, 150], [268, 170], [286, 145], [302, 160], [318, 140]]),
    atajo: pp([[235, 165], [240, 116], [261, 106], [286, 145]]),
    noche: pp([[318, 140], [335, 172], [350, 132], [368, 168], [382, 126], [400, 158], [410, 122], [408, BAJADA.r0]]),
  };
}

// ---------------- ZONA 1: ríos (los tres regatos de la zona) ----------------
export function regatos(circ) {
  const arroyoB = circ[1].datos.arroyo.map(([x, z]) => { const p = circ[1].aMundo([x, 0, z]); return [p[0], p[2]]; });
  if (Math.hypot(...arroyoB[0]) < Math.hypot(...arroyoB.at(-1))) arroyoB.reverse();       // de fuera hacia el centro
  const centro = (c) => { const p = c.aMundo([(c.caja[0] + c.caja[1]) / 2, 0, (c.caja[2] + c.caja[3]) / 2]); return [p[0], p[2]]; };
  const charca = (dx, dz) => [CHARCA.x + dx, CHARCA.z + dz];
  return [
    [polar(150, 204), ...arroyoB, polar(158, 78), charca(-27, 2)],
    [polar(112, 207), polar(116, 160), centro(circ[0]), polar(112, 100), charca(-14, 19)],
    [polar(204, 210), polar(197, 170), [-137.5, -44], polar(206, 96), charca(-25, -10)],
    [polar(256, 202), polar(268, 150), polar(262, 96), charca(-5, -22)],
  ];
}
const dSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const dLineas = (ls, x, z) => { let m = 999; for (const l of ls) for (let i = 1; i < l.length; i++) { const d = dSeg(x, z, l[i - 1], l[i]); if (d < m) m = d; } return m; };

// ---------------- ZONA 1: colinas ----------------
// tipo 'loma' = redondeada · 'meseta' = plana arriba. Varias juntas = superpuestas. El MIRADOR va aparte (se sube por tramos).
export const COLINAS = [
  // la colina que rodeará la pasarela 3
  { x: -140, z: -8, R: 14, H: 6.8, roca: true, premio: true, pelada: true, cima: 11.5 },      // sin hierba y con una losa arriba, donde llega el ramal
  // lomas superpuestas del oeste
  { x: -181, z: -8, R: 19, H: 9, roca: true, premio: true, tipo: 'loma' }, { x: -170, z: 8, R: 14, H: 6.5, tipo: 'loma' }, { x: -183, z: 11, R: 11, H: 4, tipo: 'loma' },
  // mesetas escalonadas junto a la salida (se suman: dos pisos)
  { x: -8, z: 118, R: 21, H: 3.2, tipo: 'meseta', suma: true }, { x: -11, z: 114, R: 11, H: 6.5, tipo: 'meseta', suma: true, premio: true },
  // meseta ancha y baja
  { x: -62, z: 82, R: 17, H: 6, roca: true, premio: true, tipo: 'meseta' },
  // loma alta del borde, con roca
  { x: -190, z: 44, R: 18, H: 10, roca: true, premio: true, tipo: 'loma' },
  // lomas del sur
  { x: -50, z: 182, R: 18, H: 5.5, tipo: 'loma' }, { x: -80, z: 183, R: 13, H: 3.8, tipo: 'loma' },
  // dos lomas hacia la escalada
  { x: -84, z: -64, R: 16, H: 5, tipo: 'loma' }, { x: -93, z: -74, R: 12, H: 3, tipo: 'loma' },
];
// MIRADOR PEQUEÑO junto a la catarata de la pasarela 1: asoma al valle; se sube por una rampa suave desde el lado de la salida
export const MIRADOR2 = { x: -22, z: 86, r: 5, H: 3, pie: [-13, 103] };
function mirador2(x, z) {
  const M = MIRADOR2, d = Math.hypot(x - M.x, z - M.z);
  if (d > 24) return 0;
  const alto = d < M.r ? M.H : Math.max(0, M.H - (d - M.r) * 0.9);
  const dx = M.x - M.pie[0], dz = M.z - M.pie[1], l = Math.hypot(dx, dz), u = ((x - M.pie[0]) * dx + (z - M.pie[1]) * dz) / (l * l), lat = Math.abs((x - M.pie[0]) * dz - (z - M.pie[1]) * dx) / l;
  const rampa = u > 0 && u < 1 ? M.H * Math.min(1, u * l / (l - M.r + 0.5)) * (1 - suave(2.6, 4.4, lat)) : 0;
  return Math.max(alto, rampa);
}
// MIRADOR: tramos rectos de subida que van cambiando de dirección, con descansillo en cada esquina
export const MIRADOR = { x: -128, z: 134, R: 31, giro: 40, paso: 65, radios: [27, 23, 20.5, 18, 15.5, 12.5, 8], alturas: [0, 2.3, 4.7, 7.1, 9.5, 11.8, 14], cima: 6.5, ancho: 2.7 };
export const rutaMirador = (() => { const M = MIRADOR, v = M.radios.map((r, k) => [M.x + r * Math.cos((M.giro + M.paso * k) * G), M.z + r * Math.sin((M.giro + M.paso * k) * G)]); v.push([M.x, M.z]); return v; })();
function tramoEn(k) {      // k = posición a lo largo de la subida (0..6): radio sobre la cuerda recta y altura con descansillos
  const M = MIRADOR, i = Math.min(M.radios.length - 2, Math.floor(k)), u = k - i, D = M.paso * G, a = M.radios[i], b = M.radios[i + 1];
  return { r: a * b * Math.sin(D) / (a * Math.sin(u * D) + b * Math.sin((1 - u) * D)), y: mezcla(M.alturas[i], M.alturas[i + 1], suave(0.1, 0.9, u)) };
}
function mirador(x, z) {
  const M = MIRADOR, dx = x - M.x, dz = z - M.z, d = Math.hypot(dx, dz);
  if (d > M.R + 8) return 0;
  const phi = ((Math.atan2(dz, dx) / G - M.giro) % 360 + 360) % 360, fin = M.radios.length - 1, H = M.alturas[fin];
  const vueltas = [phi / M.paso, (phi + 360) / M.paso].filter((k) => k <= fin).map(tramoEn);
  const corte = (lista) => {                           // altura a la distancia d, con las pistas de 'lista' (de fuera hacia dentro)
    const nodos = [[M.R + 5, 0]];                      // (radio, altura)
    for (const v of lista) nodos.push([v.r + M.ancho, v.y], [v.r - M.ancho, v.y]);
    nodos.push([M.cima, H], [0, H]);
    if (d >= nodos[0][0]) return 0;
    for (let i = 1; i < nodos.length; i++) {
      const [r1, y1] = nodos[i - 1], [r2, y2] = nodos[i];
      if (d >= r2) return r1 > r2 ? mezcla(y2, y1, Math.min(1, (d - r2) / (r1 - r2))) : y2;
    }
    return H;
  };
  const h = corte(vueltas);
  // justo antes de la salida de la subida se abre una explanada llana, para que no haya un escalón junto a la entrada
  const w = suave(285, 345, phi);
  return w > 0 ? mezcla(h, corte([{ r: M.radios[0], y: 0 }, ...vueltas.filter((v) => v.r < M.radios[0] - 3 * M.ancho)]), w) : h;
}
function loma(c, x, z) {
  const dx = x - c.x, dz = z - c.z, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) / (c.R * (1 + 0.1 * Math.sin(a * 3 + c.x) + 0.06 * Math.sin(a * 5 + c.z)));
  if (d >= 1) return 0;
  const w = Math.min(0.8, 1.67 * c.H / c.R);      // ancho de la pared: la pendiente máxima queda en unos 42° en todas
  return c.H * (1 - suave(1 - w, 1, d)) + (c.tipo === 'loma' ? 0.5 * Math.max(0, 1 - d / (1 - w + 0.01)) : 0);
}
export function relieve(x, z) {     // altura que añaden las colinas (sin las máscaras de puentes, ríos y caminos)
  let alta = 0, piso = 0;
  for (const c of COLINAS) { const h = loma(c, x, z); if (c.suma) piso += h; else alta = Math.max(alta, h); }
  return Math.max(alta, piso, mirador(x, z), mirador2(x, z));
}
// ---------------- ZONA 1: caminos alrededor de las colinas ('tierra' o 'roca') ----------------
const anillo = (x, z, r, desde, hasta) => Array.from({ length: 13 }, (_, i) => { const a = (desde + (hasta - desde) * i / 12) * G; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
// curva suave que pasa por los puntos (Catmull-Rom)
const redondear = (p) => {
  const out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    for (let k = 1; k <= n; k++) { const t = k / n; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  }
  return out;
};
export const SENDAS = [
  // al mirador grande (se llega tras la pasarela 1)
  [[-84, 108], [-89, 108], [-94, 115], [-94, 126], [-96, 134], [-105, 145], [-107, 151]],
  [[-100, 163], ...anillo(MIRADOR.x, MIRADOR.z, 36, 62, 215)],
  [[MIRADOR.x - 29.5, MIRADOR.z - 20.6], [-160, 100], [-164, 90]],
  // lado oeste, entre las pasarelas 2 y 3
  [[-134, 19], [-139, 13.8], [-148, 14], [-161, 23], [-169, 39], [-167, 24], [-164, 18], [-157, 11], [-156, 2], [-159, -3], [-156, -6]],
  [[-165, 21], [-172, 26], [-188, 26], [-196, 12], [-197, -8], [-190, -24], [-174, -28], [-156, -19]],
  [[-156, -19], [-164, -29], [-150, -33], [-137, -34.5], [-128, -38], [-119, -36], [-111, -25], [-104, -2], [-101, 18], [-98, 40]],
  // al norte, tras la pasarela 3
  [[-172, -92], [-160, -112], [-143, -131], [-122, -116], [-110, -92], [-104, -66]],
  // salida: vuelta por las mesetas y pista del sur
  [CASA, [-20, 151], ...anillo(-8, 118, 25, 128, 208)],
  [CASA, [-30, 150], [-50, 150], [-58, 162], [-50, 172], [-36, 176], [-28, 190], [-36, 193]],
  [[-30, 108], [-32, 122], [-35, 132], [-40, 139], [-41, 148], [-50, 152]],
  // alrededor de la meseta baja y travesía central
  [[-42, 84], [-62, 61], [-82, 74], [-80, 98], [-66, 102]],
  [[-82, 74], [-90, 66]],
  // 10-dic (el autor): el camino de gravilla sigue hasta el inicio de la prueba de la montaña (S, k=0)
  [[-111, -96], [-110, -92], [-107.9, -92.3], [-105.7, -91.8], [-103.6, -93.5]],
  [[-115.6, -89], [-111.2, -91.5], [-103.8, -96.1], [-94.9, -101.6], [-84.4, -108], [-74.5, -110.9], [-67.1, -112.8]],      // 10-dic (el autor, dibujado en gris): la gravilla sigue hasta el pie de la montaña
].map((p) => ({ tipo: 'tierra', p: redondear(p) }));
// rocas sueltas de las colinas: [x, z, modelo, altura en m, giro]
export const ROCAS_Z1 = [
  // loma junto a la salida (4-dic, el autor: «rocas amontonadas»): [x, z, modelo, altura, giro, cuánto se sube sobre las de abajo]
  [-51, 183, 'media', 4.6, 0.7], [-47, 184.5, 'pequena_A', 2.8, 2.1], [-54.5, 181.5, 'laja_C', 2.4, 4.2], [-49.5, 180, 'pequena_B', 2.1, 5.3],
  [-50.5, 183.5, 'pequena_A', 2.2, 3.6, 3.4], [-53, 186, 'grupo_A', 3.4, 1.2], [-45.5, 181, 'pequena_B', 1.4, 0.4], [-57, 184.5, 'laja_B', 2, 2.8], [-48.5, 187.5, 'laja_A', 1.9, 5.8], [-52.5, 179, 'pequena_A', 1.1, 1.9],
  [-50, 178.2, 'pequena_B', 2.6, 1.1], [-47, 177.8, 'pequena_A', 1.9, 4], [-53.5, 177.6, 'laja_B', 1.8, 0.9], [-44.5, 179.5, 'laja_A', 2, 2.5], [-56, 179.5, 'pequena_A', 2.3, 5], [-49, 180.5, 'laja_C', 2, 3.1, 2], [-58.5, 182, 'pequena_B', 1.7, 0.2],
  [-54.5, 176, 'pequena_A', 1.6, 0.8], [-57.5, 177.5, 'pequena_B', 2.2, 2.4], [-50.5, 176.4, 'pequena_B', 1.2, 4.6], [-46, 176.8, 'laja_B', 1.4, 1.5], [-42.5, 181, 'media', 2.4, 3.3], [-60, 180.5, 'laja_A', 1.8, 5.5], [-41.5, 178.5, 'pequena_A', 1.6, 0.9],
  [-188, -14, 'grupo_A', 4.2, 0.4], [-174, 3, 'laja_B', 2.4, 1.9], [-182, 14, 'pequena_A', 1.8, 3], [-193, 47, 'media', 4, 1.2], [-185, 52, 'pequena_B', 2, 4.4],
  [-18, 111, 'pequena_B', 2.2, 2.2], [1, 127, 'laja_A', 1.8, 0.7], [-67, 87, 'laja_C', 2, 5.1], [-127, 140, 'pequena_A', 1.6, 1.1],
  [-46, 187, 'media', 3, 2.7], [-87, -60, 'grupo_A', 3.2, 3.8], [-150, -113, 'laja_D', 2.2, 0.2], [-78, 186, 'laja_A', 1.6, 4],
];

// ---------------- altura del suelo ----------------
const ruido = (x, z) => Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.063 - 0.4) * 0.6 + Math.sin((x + z) * 0.137) * Math.sin((x - z) * 0.109 + 2) * 0.4;
export function crearAltura(circ, retoque, z1) {      // z1: el terreno nuevo de la zona 1 (zona1.js)      // retoque(x, z, h): cambios locales (la muestra de rocas)
  const ríos = regatos(circ), paseo = caminos(circ).paseo, planas = SENDAS.map((q) => q.p);
  // cuánto se deja actuar a colinas y cauce: 0 junto a los circuitos (su diseño no se toca)
  const lejosCircuito = (x, z, a, b) => { let m = 1; for (const c of circ) m = Math.min(m, c.puntos ? suave(0.5, 3.5, distCircuito(c, x, z, 0)) : suave(a, b, distCircuito(c, x, z, 0))); return m; };
  const bajoMadera = circ.filter((c) => c.porEje || c.datos?.porEje).flatMap((c) => [...c.local.eje, ...(c.local.ramal || [])].filter((e) => e[1] > 1.2).map(c.aMundo));
  const colinas = (x, z) => {
    if (zona(x, z) > 1 || x > 30 || (zona(x, z) === 1 && z < -150)) return 0;
    const h = relieve(x, z);
    if (h <= 0) return 0;
    const r = Math.hypot(x, z), a = Math.atan2(z, x) / G;
    let m = lejosCircuito(x, z, 3, 14) * suave(1, 9, r - hondo(a)) * suave(3.5, 11, dLineas(ríos, x, z)) * suave(2.5, 9, dLineas(paseo, x, z));
    if (m > 0 && Math.hypot(x - MIRADOR.x, z - MIRADOR.z) > MIRADOR.R + 4) m *= suave(1.5, 7, dLineas(planas, x, z));      // los caminos rodean las lomas
    return h * m;
  };
  // cauce: dónde se excava el río (solo zona 1 y lejos de los circuitos)
  const cauce = (x, z) => {
    const d = dLineas(ríos.slice(0, 3), x, z), r = Math.hypot(x, z), a = Math.atan2(z, x) / G;
    return { d, m: d < 8 && zona(x, z) === 0 ? lejosCircuito(x, z, 3, 9) * suave(4, 12, r - hondo(a)) : 0 };
  };
  const base = (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x) / G, v = enAnillo(a);
    const roca = suave(212, 228, v) * (1 - suave(310, 325, v));
    let h = alturaAnillo(a) + ruido(x, z) * (0.5 + roca * 0.9);
    for (const c of circ) {
      if (c.puntos) { const d = distCircuito(c, x, z, 4); if (d < 3) { const r = distRas(c, x, z); if (r < 9) h = mezcla(c.base, h, suave(3, 9, r)); } continue; }
      const d = distCircuito(c, x, z, 10); if (d < 13) h = mezcla(c.base, h, suave(0, 13, d));
    }
    // hondonada: talud cortado entre el anillo y el centro
    const d = r - hondo(a);
    if (d < 3) {
      let suelo = FONDO + ruido(x * 1.7, z * 1.7) * 0.3;
      const e = Math.hypot((x - CHARCA.x) / CHARCA.rx, (z - CHARCA.z) / CHARCA.rz);
      if (e < 1.15) suelo -= 2.2 * (1 - suave(0.25, 1.15, e));
      h = mezcla(suelo, h, suave(-3, 3, d));
    }
    h += 11 * suave(-6, 6, r - borde(a));                 // el borde del mundo sube
    h += colinas(x, z);
    // la colina nunca asoma por encima de la madera que la rodea o la sube
    if (Math.hypot(x - VUELTA.x, z - VUELTA.z) < 24) for (const [ex, ey, ez] of bajoMadera) { const d = Math.hypot(x - ex, z - ez); if (d < 3.2 && h > ey - 0.45) h = mezcla(ey - 0.45, h, suave(2, 3.2, d)); }
    return h;
  };
  const sinCauce = (x, z) => {
    let h = base(x, z);
    // bajada de agua honda: un canal en rampa desde el anillo hasta el fondo
    const [ux, uz] = polar(BAJADA.a, 1), s = x * ux + z * uz, lado = Math.abs(-x * uz + z * ux);
    if (s > BAJADA.r1 - 6 && s < BAJADA.r0 + 4 && lado < BAJADA.ancho + 6) {
      const alto = alturaAnillo(BAJADA.a), canal = s > 82 ? mezcla(-7.5, alto, suave(82, BAJADA.r0, s)) : mezcla(FONDO, -7.5, suave(BAJADA.r1, 82, s));
      h = mezcla(canal, h, suave(BAJADA.ancho, BAJADA.ancho + 6, lado));
    }
    return h;
  };
  const altura = (x, z) => { const h = sinCauce(x, z), c = cauce(x, z), y = c.m > 0 ? h - 0.9 * c.m * (1 - suave(2, 5, c.d)) : h; return retoque ? retoque(x, z, y) : y; };
  // altura del agua de los ríos en (x, z): sigue la pendiente del terreno; -100 = ahí no hay río
  altura.nivelRio = (x, z) => {
    const d = dLineas(ríos, x, z);
    if (d > 4.2 || Math.hypot(x, z) < hondo(Math.atan2(z, x) / G) - 3) return -100;
    const m = cauce(x, z).m;
    return d > 1.8 + 2.4 * m ? -100 : sinCauce(x, z) - 0.35 * m + 0.14 * (1 - m);
  };
  altura.cauce = (x, z) => cauce(x, z).m;
  if (!z1) return altura;
  const nueva = (x, z) => z1.altura(x, z, sinCauce(x, z));
  const enZona = (x, z) => zona(x, z) === 0;
  nueva.liso = sinCauce;
  nueva.nivelRio = (x, z) => (enZona(x, z) ? z1.nivelRio(x, z, sinCauce(x, z)) : altura.nivelRio(x, z));
  nueva.cauce = (x, z) => (enZona(x, z) ? z1.fondo(x, z) : cauce(x, z).m);
  return nueva;
}
export const nivelAgua = (x, z) => {
  const [ux, uz] = polar(BAJADA.a, 1), s = x * ux + z * uz, lado = Math.abs(-x * uz + z * ux);
  if (s > 60 && s < 104 && lado < BAJADA.ancho + 3) return AGUA_HONDA;
  return Math.hypot((x - CHARCA.x) / CHARCA.rx, (z - CHARCA.z) / CHARCA.rz) < 1.1 ? AGUA_CHARCA : -100;
};
export function zona(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x) / G, v = enAnillo(a);
  if (r < hondo(a)) return 3;
  return v < 218 ? 0 : v < 318 ? 1 : 2;
}
export const ZONAS = ['1 · Puentes', '2 · Escalada', '3 · Noche', '4 · Hondonada'];

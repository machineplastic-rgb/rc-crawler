// CONOS DE PLÁSTICO: cuatro modelos a la escala del coche 1:8 (8 unidades = 1 m real) y uno tumbado.
// Color por vértice, sin texturas; una sola malla por cono. El cuerpo va sombreado suave (plástico) y la base a facetas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOVIL } from './pintado.js';

// CONO DE OBRA PINTADO (texture paint en Blender, 14-dic; fuente en referencias/pintura-cono). 116 triangulos, una textura de 1024.
// Sustituye solo al de obra; con ?pintado=0 vuelve el de antes. Los otros tres modelos siguen sin pintar.
let pintado = null;
if (!/[?&]pintado=0/.test(location.search)) {
  try {
    const gltf = await new GLTFLoader().loadAsync(new URL('../modelos/cono_pintado.glb', import.meta.url).href);
    gltf.scene.traverse((o) => { if (o.isMesh && !pintado) pintado = { g: o.geometry.clone().scale(1.4, 1.4, 1.4), mapa: o.material.map }; });      // 4 -> 5,6 de alto, como el de antes
    if (MOVIL) {      // en movil, la de 512 (mismo criterio que las demas texturas; ?tex=baja o ?tex=alta lo fuerzan)
      const chica = await new THREE.TextureLoader().loadAsync(new URL('../tex/baja/cono.jpg', import.meta.url).href);
      chica.flipY = false; chica.colorSpace = THREE.SRGBColorSpace; chica.wrapS = pintado.mapa.wrapS; chica.wrapT = pintado.mapa.wrapT;
      pintado.mapa = chica;
    }
    pintado.mapa.anisotropy = 4;
  } catch (e) { console.warn('Cono pintado sin cargar:', e.message); }
}
function mallaPintada(g) {
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: pintado.mapa }));
  m.userData.mapa = pintado.mapa; m.castShadow = m.receiveShadow = true;
  return m;
}

const NARANJA = 0xf2620f, ROJO = 0xd8301f, AMARILLO = 0xf7c51e, VERDE = 0x8fd11f, BLANCO = 0xf1ede2, NEGRO = 0x2b2a2e, HUECO = 0x17161a;
const LADOS = 12, TIERRA = new THREE.Color(0x8a6440);
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0 });

// alto: en unidades; boca y pie: radios arriba y abajo (en fracción del alto); bandas: [desde, hasta] en fracción del cuerpo
function geometria({ alto, color, base = color, boca = 0.055, pie = 0.23, ancho = 0.66, bandas = [], colorBanda = BLANCO, semilla = 7 }) {
  const pos = [], nor = [], col = [];
  let s = semilla;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = alto * 0.065, R0 = alto * pie, R1 = alto * boca;      // grosor de la base y radios
  // suciedad: el plástico coge tierra por abajo
  const tinte = (hex, y) => new THREE.Color(hex).lerp(TIERRA, Math.max(0, 1 - y / (alto * 0.3)) * 0.38);
  const v = (p, n, c) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); };
  const plano = (puntos, color) => {      // cara plana (abanico), en sentido antihorario vista desde fuera
    const n = puntos[1].clone().sub(puntos[0]).cross(puntos[2].clone().sub(puntos[0])).normalize();
    for (let i = 1; i < puntos.length - 1; i++) for (const p of [puntos[0], puntos[i], puntos[i + 1]]) v(p, n, tinte(color, p.y));
  };
  const radio = (t) => R0 + (R1 - R0) * t, altura = (t) => G + (alto - G) * t;
  const P = (a, r, y) => new THREE.Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);
  const N = (a) => new THREE.Vector3(Math.cos(a) * (alto - G), R0 - R1, -Math.sin(a) * (alto - G)).normalize();
  // CUERPO por tramos de color
  const cortes = [0, ...bandas.flat(), 0.16, 1].sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 0.001);
  for (let k = 0; k < cortes.length - 1; k++) {
    const t0 = cortes[k], t1 = cortes[k + 1], medio = (t0 + t1) / 2, c = bandas.some(([a, b]) => medio > a && medio < b) ? colorBanda : color;
    for (let i = 0; i < LADOS; i++) {
      const a = i * 2 * Math.PI / LADOS, b = (i + 1) * 2 * Math.PI / LADOS;
      const q = [[a, t0], [b, t0], [b, t1], [a, t1]];
      for (const j of [0, 1, 2, 0, 2, 3]) { const [an, t] = q[j]; v(P(an, radio(t), altura(t)), N(an), tinte(c, altura(t))); }
    }
  }
  // LABIO y boca: el reborde de arriba y el agujero oscuro
  for (let i = 0; i < LADOS; i++) {
    const a = i * 2 * Math.PI / LADOS, b = (i + 1) * 2 * Math.PI / LADOS;
    plano([P(a, R1, alto), P(b, R1, alto), P(b, R1 * 0.6, alto), P(a, R1 * 0.6, alto)], color);
  }
  plano(Array.from({ length: LADOS }, (_, i) => P(i * 2 * Math.PI / LADOS, R1 * 0.6, alto - 0.01)), HUECO);
  // BASE cuadrada con las esquinas cortadas
  const m = alto * ancho / 2, e = m * 0.24;
  const contorno = [[m, m - e], [m - e, m], [-m + e, m], [-m, m - e], [-m, -m + e], [-m + e, -m], [m - e, -m], [m, -m + e]];
  const abajo = contorno.map(([x, z]) => new THREE.Vector3(x, 0, -z)), arriba = contorno.map(([x, z]) => new THREE.Vector3(x * 0.93, G, -z * 0.93));
  plano(arriba, base);
  plano([...abajo].reverse(), base);
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; plano([abajo[i], abajo[j], arriba[j], arriba[i]], base); }
  // REFUERZO redondo donde el cuerpo sale de la base
  for (let i = 0; i < LADOS; i++) {
    const a = i * 2 * Math.PI / LADOS, b = (i + 1) * 2 * Math.PI / LADOS;
    plano([P(a, R0 * 1.16, G), P(b, R0 * 1.16, G), P(b, radio(0.05) * 1.02, altura(0.05)), P(a, radio(0.05) * 1.02, altura(0.05))], color);
  }
  // ROCES: arañazos finos y claros de arrastrarlo por el suelo
  for (let k = 0; k < 7; k++) {
    const an = rnd() * 6.283, t = 0.05 + rnd() * 0.32, largo = 0.05 + rnd() * 0.08, sale = 1.012, c = new THREE.Color(color).lerp(new THREE.Color(0xfff2df), 0.38);
    for (const [a2, tt] of [[an, t], [an + 0.05, t + 0.006], [an + 0.2, t + largo]]) v(P(a2, radio(tt) * sale + 0.004, altura(tt)), N(a2), c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function malla(g) {
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true; m.userData.mapa = null;
  return m;
}

export const MODELOS = {
  obra: { alto: 5.6, color: NARANJA, base: NEGRO, bandas: [[0.38, 0.54], [0.68, 0.79]], semilla: 7 },                          // el de obra, ~70 cm
  franjas: { alto: 4, color: ROJO, base: ROJO, boca: 0.06, pie: 0.21, ancho: 0.6, bandas: [[0.22, 0.42], [0.62, 0.82]], semilla: 23 },   // a franjas, ~50 cm
  deporte: { alto: 2.4, color: AMARILLO, boca: 0.11, pie: 0.3, ancho: 0.78, semilla: 41 },                                      // de entrenamiento, ~30 cm
  mini: { alto: 1.4, color: VERDE, boca: 0.12, pie: 0.34, ancho: 0.86, semilla: 59 },                                           // marcador, ~18 cm
};
export const cono = (nombre) => (nombre === 'obra' && pintado ? mallaPintada(pintado.g) : malla(geometria(MODELOS[nombre])));
// TUMBADO: apoyado de lado en el suelo, con la base levantada
export function conoTumbado(nombre = 'obra') {
  const es = nombre === 'obra' && pintado;
  const g = es ? pintado.g.clone() : geometria(MODELOS[nombre]);
  const M = MODELOS[nombre], inclina = Math.PI / 2 + Math.atan(es ? (1.55 - 0.3) / 4 : (M.pie ?? 0.23) - (M.boca ?? 0.055));      // apoya en el canto de la base y la punta
  g.rotateZ(inclina); g.computeBoundingBox();
  const c = g.boundingBox; g.translate(-(c.min.x + c.max.x) / 2, -c.min.y, 0);
  return es ? mallaPintada(g) : malla(g);
}

// los cuatro en fila y uno tumbado
export function conosMuestra() {
  const g = new THREE.Group();
  [['obra', -6], ['franjas', -1.5], ['deporte', 2], ['mini', 4.6]].forEach(([n, x]) => { const c = cono(n); c.position.x = x; g.add(c); });
  const t = conoTumbado('franjas'); t.position.set(8.5, 0, 0.6); t.rotation.y = -0.5; g.add(t);
  g.userData = { sitio: { x: -1, z: -5, giro: 0.15 }, vista: { dist: 21, alto: 1.8 }, cocheEn: { x: 1, z: 1.5, giro: -2.3 } };
  return g;
}
// eslalon y puerta de meta, para ver cómo quedan en un circuito
export function conosEslalon() {
  const g = new THREE.Group();
  const pon = (n, x, z, giro = 0) => { const c = n === 'tumbado' ? conoTumbado('obra') : cono(n); c.position.set(x, 0, z); c.rotation.y = giro; g.add(c); };
  for (let k = 0; k < 6; k++) pon('franjas', -18 + k * 7, k % 2 ? -2.5 : 2.5, k);
  for (const z of [-6, 6]) { pon('obra', 24, z, z); pon('mini', -23, z * 0.6, 1); pon('deporte', -23, z, 2); }
  pon('tumbado', 14, 7.5, 2.2);
  g.userData = { sitio: { x: 0, z: -3, giro: 0 }, vista: { dist: 46, alto: 1 }, cocheEn: { x: -25, z: -3, giro: Math.PI / 2 } };
  return g;
}

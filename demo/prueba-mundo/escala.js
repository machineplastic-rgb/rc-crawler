// PIEZAS DE ESCALA EN LA ZONA 1 (4-dic, elegidas por el autor). Plantas repartidas junto a caminos y ríos, con color según la
// estación, y tesoros pequeños en sitios concretos. El cuervo no entra todavía.
// 5-dic (el autor): las hojas se mueven con el viento y al pasar; los tallos de zarza, fuki y setas son sólidos (las ruedas no
// los «pisan»: solo choca la carrocería); chapas y moneda se recogen al TOCARLAS, no desde lejos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from '../ASSETS/escala/piezas.js';
import { bellotaOficial, tumbar } from '../ASSETS/joyas/bellota-oficial/bellota.js';
import { helechoOficial } from '../ASSETS/joyas/helecho-oficial/helecho.js';
import { chapa, moneda } from '../ASSETS/escala/tesoros.js';
import * as T from './terreno.js';

// ---------------------------------------- color por estación: se repinta cada planta con un degradado según lo claro de cada punto
// null = los colores originales de la pieza. En verano nada verde (5-dic, el autor): amarillos y marrones; el verde, en primavera
const RAMPAS = {
  helecho: { primavera: null, verano: ['#45521c', '#75842e', '#a9ae48', '#d8d880'], otono: ['#5c3010', '#ae621a', '#dea034', '#f4d478'], invierno: ['#44392f', '#85705c', '#bcae94', '#e8e6dc'] },
  helechoSeco: { primavera: null, verano: ['#6a4416', '#b08426', '#e0bc48', '#f6e290'], otono: ['#5c3010', '#ae621a', '#dea034', '#f4d478'], invierno: ['#44392f', '#85705c', '#bcae94', '#e8e6dc'] },
  zarza: { primavera: ['#3e5426', '#5e9434', '#9ccc50', '#e2f2a0'], verano: ['#4a2c14', '#8a5c22', '#c09236', '#ecd078'], otono: ['#4a2018', '#8e3220', '#d0662a', '#f0bc60'], invierno: ['#362a2c', '#645252', '#968484', '#d8d0d0'] },
  hierba: { primavera: ['#1c5a44', '#3c9a52', '#8cd052', '#e4f68c'], verano: ['#7a3f12', '#b8741e', '#e8ac3c', '#ffd45c'], otono: ['#5a2c0e', '#a05a1a', '#cc8c30', '#ecc468'], invierno: ['#7a705c', '#aea286', '#d6ccae', '#f6f4ea'] },
  fuki: { primavera: ['#2e6630', '#5cae42', '#aede62', '#ecf8b0'], verano: ['#6e4812', '#aa7c22', '#d8ae3c', '#f4e284'], otono: ['#6a3c10', '#aa7c1c', '#d8b83a', '#f6e890'], invierno: ['#443828', '#7a6a4c', '#aea07e', '#e2dcc8'] },
  roble: { primavera: ['#33501a', '#6a9230', '#a8c64c', '#e0ee9a'], verano: ['#4a2a0c', '#8a5418', '#c08a2c', '#ecc866'], otono: ['#4e1608', '#a83a14', '#e0741e', '#f8c458'], invierno: ['#2a1c14', '#58402e', '#8a705a', '#ccc0ae'] },
};
const rampaDe = (lista) => { const c = lista.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); return (t) => { const f = Math.max(0, Math.min(0.999, t)) * (c.length - 1), i = f | 0, u = f - i; return [0, 1, 2].map((k) => c[i][k] + (c[i + 1][k] - c[i][k]) * u); }; };
const luma = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
function limites(valores) { valores.sort((a, b) => a - b); const lo = valores[Math.floor(valores.length * 0.02)] ?? 0, hi = valores[Math.floor(valores.length * 0.98)] ?? 1; return [lo, Math.max(hi - lo, 1e-3)]; }

function creadorDeTinte() {
  const lienzos = new Map(), colores = [];
  return {
    textura(cat, mapa) { if (!lienzos.has(mapa)) { const c = mapa.image, x = c.getContext('2d', { willReadFrequently: true }), orig = x.getImageData(0, 0, c.width, c.height), v = []; for (let i = 0; i < orig.data.length; i += 64) if (orig.data[i + 3] > 128) v.push(luma(orig.data[i], orig.data[i + 1], orig.data[i + 2])); lienzos.set(mapa, { cat, x, orig, lim: limites(v) }); } },
    vertices(cat, geo) { const a = geo.getAttribute('color'); if (!a) return; const orig = Float32Array.from(a.array), s = [], k = new THREE.Color(), v = []; for (let i = 0; i < a.count; i++) { k.fromArray(orig, i * 3).convertLinearToSRGB(); const l = 255 * luma(k.r, k.g, k.b); s.push(l); v.push(l); } colores.push({ cat, a, orig, s, lim: limites(v) }); },
    poner(est) {
      for (const [mapa, o] of lienzos) {
        const lista = RAMPAS[o.cat][est];
        if (!lista) o.x.putImageData(o.orig, 0, 0);
        else {
          const r = rampaDe(lista), tabla = Array.from({ length: 256 }, (_, i) => r((i - o.lim[0]) / o.lim[1]));
          const d = new ImageData(Uint8ClampedArray.from(o.orig.data), o.orig.width, o.orig.height), p = d.data;
          for (let i = 0; i < p.length; i += 4) { const t = tabla[luma(p[i], p[i + 1], p[i + 2]) | 0]; p[i] = t[0]; p[i + 1] = t[1]; p[i + 2] = t[2]; }
          o.x.putImageData(d, 0, 0);
        }
        mapa.needsUpdate = true;
      }
      const k = new THREE.Color();
      for (const o of colores) {
        const lista = RAMPAS[o.cat][est];
        if (!lista) o.a.array.set(o.orig);
        else { const r = rampaDe(lista); for (let i = 0; i < o.a.count; i++) { const c = r((o.s[i] - o.lim[0]) / o.lim[1]); k.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).toArray(o.a.array, i * 3); } }
        o.a.needsUpdate = true;
      }
    },
  };
}

// objetos pequeños: tamaño respecto a la galería (el autor, 4-dic: «todos los nuevos objetos más grandes»)
const GRANDE = 1.6;
const HELECHO = 1.9;      // 5-dic, el autor: «los helechos mucho más grandes, casi el doble» (se apartan más de los caminos para no taparlos)
const ZARZA = 1.7;        // 5-dic: «las zarzas más grandes»
// copia de una pieza con su propio material y textura: así los helechos secos se pueden pintar sin cambiar los verdes de la orilla
const copias = new Map();
function conOtraPintura(forma) {
  const f = forma.clone(true); f.userData = forma.userData;      // al clonar, los puntos de los tallos se volverían datos sueltos
  f.traverse((o) => {
    if (!o.isMesh) return;
    if (!copias.has(o.material)) {
      const m = o.material.clone();
      if (o.material.map) { const img = o.material.map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0); const t = o.material.map.clone(); t.source = new THREE.TextureSource(c); t.needsUpdate = true; m.map = t; if (m.emissiveMap) m.emissiveMap = t; }
      copias.set(o.material, m);
    }
    o.material = copias.get(o.material);
  });
  return f;
}

export function crearEscala({ scene, hMalla, zonaUno, z1, puntosCircuito, trozosVista, estacion, caminos = [], RAPIER, world, extra = null }) {
  // ---------------- lo sólido: cápsulas a lo largo de los tallos
  const duros = new Set(), tramos = [], arriba = new THREE.Vector3(0, 1, 0);
  const solido = (desc) => duros.add(world.createCollider(desc.setFriction(0.4)).handle);
  function palo(a, b, radio) {
    const d = b.clone().sub(a), largo = d.length();
    if (largo < 0.05 || Math.min(a.y, b.y) - hMalla(a.x, a.z) > 3.2) return;      // lo que queda por encima del coche no hace falta
    const m = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(arriba, d.divideScalar(largo));
    solido(RAPIER.ColliderDesc.capsule(largo / 2, radio).setTranslation(m.x, m.y, m.z).setRotation(q));
    tramos.push([a.x, a.z, b.x, b.z]);
  }
  function hacerSolida(forma, m, escala) {
    for (const t of forma.userData.tallos || []) {
      const p = t.pts, salto = 3, radio = t.grosor * escala * 2.2;      // el radio incluye los pinchos
      for (let i = 0; i < p.length - 1; i += salto) palo(p[i].clone().applyMatrix4(m), p[Math.min(p.length - 1, i + salto)].clone().applyMatrix4(m), radio * (1 - 0.5 * i / p.length));
    }
    const f = forma.userData.fuki;
    if (f) { const en = (t) => new THREE.Vector3(f.cx * t * t, f.altura * t, 0).applyMatrix4(m); palo(en(0), en(0.5), f.radio * 0.09 * escala); palo(en(0.5), en(0.97), f.radio * 0.07 * escala); }
  }
  // cuánto se mueve cada punto de una planta: [con el viento, al pasar el coche], en unidades del mundo
  const caja3 = new THREE.Box3();
  function flexion(cat, forma, malla, g, local) {
    const n = g.getAttribute('position').count, a = new Float32Array(n * 2), p = local.getAttribute('position'), uv = g.getAttribute('uv');
    if (cat === 'helecho' || cat === 'helechoSeco') {
      caja3.setFromObject(forma); const R = Math.max(caja3.max.x, -caja3.min.x, caja3.max.z, -caja3.min.z) || 1;
      for (let i = 0; i < n; i++) { const w = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / R) ** 1.4; a[i * 2] = 0.3 * w; a[i * 2 + 1] = 1.0 * w; }
    } else if (cat === 'fuki' && malla.material.map) {
      const f = forma.userData.fuki;
      for (let i = 0; i < n; i++) { const w = Math.min(1, Math.hypot(p.getX(i) - f.cx, p.getZ(i)) / f.radio); a[i * 2] = 0.26 * w; a[i * 2 + 1] = 0.6 * w; }
    } else if (cat === 'zarza' && malla.material.map && uv) {      // solo las hojas; los tallos son rígidos
      for (let i = 0; i < n; i++) { const w = uv.getY(i); a[i * 2] = 0.16 * w; a[i * 2 + 1] = 0.22 * w; }
    }
    return new THREE.BufferAttribute(a, 2);
  }
  const mecidos = new Set(), mece = { uMeceT: { value: 0 }, uMeceV: { value: 0.4 }, uMeceCoche: { value: new THREE.Vector3(1e6, 0, 1e6) } };
  function meter(mat) {      // se hace en el primer fotograma: antes se aplica la curva del mundo, que si no lo pisaría
    const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey();
    mat.onBeforeCompile = (s, r) => {
      antes.call(mat, s, r); Object.assign(s.uniforms, mece);
      s.vertexShader = 'attribute vec2 aMece; attribute vec3 aPie; uniform float uMeceT, uMeceV; uniform vec3 uMeceCoche;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        float fase = aPie.x * 0.37 + aPie.z * 0.23;
        float rafaga = 0.6 + 0.4 * sin( uMeceT * 0.7 + fase * 0.5 );
        float aire = ( sin( uMeceT * 1.9 + fase + position.x * 0.9 ) + 0.4 * sin( uMeceT * 4.3 + position.z * 2.1 ) ) * rafaga * ( 0.55 + uMeceV );
        transformed.x += aMece.x * aire * 0.8; transformed.z += aMece.x * aire * 0.45; transformed.y += aMece.x * aire * 0.25;
        vec2 lejos = transformed.xz - uMeceCoche.xz;
        float cerca = ( 1.0 - smoothstep( 1.2, 3.1, length( lejos ) ) ) * step( abs( aPie.y - uMeceCoche.y ), 3.5 );
        transformed.xz += normalize( lejos + vec2( 0.001 ) ) * aMece.y * cerca;
        transformed.y -= aMece.y * cerca * 0.55;
      }`);
    };
    mat.customProgramCacheKey = () => clave + '|mece';
    mat.needsUpdate = true;
  }
  let semilla = 31;
  const rnd = () => { const s = Math.sin(semilla++ * 12.9898) * 43758.5453; return s - Math.floor(s); };
  // se crean antes de fijar la semilla, para no mover el resto de piezas; los secos, con su propia copia de la pintura
  const oficiales = { verdes: [helechoOficial(2.4), helechoOficial(2)], gigante: [helechoOficial(3)], medio: [helechoOficial(2.1)], bajo: [helechoOficial(1.8)] };
  for (const k of ['gigante', 'medio', 'bajo']) oficiales[k] = oficiales[k].map(conOtraPintura);
  P.reinicia(23);

  // ---------------- dónde se puede poner
  const tierra = T.SENDAS.filter((s) => s.tipo === 'tierra').map((s) => s.p), grava = T.caminos(z1.circ).paseo;
  const dCamino = (x, z) => Math.min(T.dLineas(tierra, x, z), T.dLineas(grava, x, z), T.dLineas([T.rutaMirador], x, z), caminos.length ? T.dLineas(caminos, x, z) : 99);      // todos los caminos del mundo
  const dRio = (x, z) => T.dLineas(z1.rios, x, z);
  const ocupado = new Set(puntosCircuito.map(([x, z]) => Math.round(x / 2) * 1000 + Math.round(z / 2)));
  const bajoMadera = (x, z, r) => { const k = Math.ceil(r / 2); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (ocupado.has((Math.round(x / 2) + i) * 1000 + Math.round(z / 2) + j)) return true; return false; };
  const llano = (x, z, r) => { const h = hMalla(x, z); return [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(hMalla(x + a, z + b) - h) < r * 0.45 + 0.15); };
  const puestas = [];
  const libre = (x, z, r) => puestas.every(([a, b, s]) => Math.hypot(a - x, b - z) > r + s);
  const crece = (x, z) => zonaUno.crece(x, z) && !zonaUno.sinHierba(x, z) && Math.abs(zonaUno.alto(x, z) - hMalla(x, z)) < 0.05;

  // ---------------- plantas: unas pocas formas de cada una, repetidas y fundidas por bloques
  const tinte = creadorDeTinte(), cubos = new Map(), plantas = [];
  const sombra = { helecho: true, helechoSeco: true, zarza: true, fuki: true, roble: true };
  const sembrar = (cat, forma, x, y, z, giro, escala, normal = null) => {
    forma.updateMatrixWorld(true);
    plantas.push({ cat, x, y, z });
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro);
    if (normal) q.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(escala, escala, escala));
    hacerSolida(forma, m, escala);
    forma.traverse((o) => {
      if (!o.isMesh) return;
      let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(o.matrixWorld);
      g.setAttribute('aMece', flexion(cat, forma, o, g, g));
      g.setAttribute('aPie', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).map((_, i) => [x, y, z][i % 3]), 3));
      g.applyMatrix4(m);
      const clave = [cat, o.material.uuid, Object.keys(g.attributes).sort(), Math.floor(x / 40), Math.floor(z / 40)].join('|');
      if (!cubos.has(clave)) cubos.set(clave, { cat, mat: o.material, geos: [] });
      cubos.get(clave).geos.push(g);
    });
  };
  // reparte: a cierta distancia de los caminos (dMin..dMax) y, si 'rio', solo en la franja húmeda junto al agua
  function repartir(cat, formas, cuantas, radio, { dMin, dMax = 999, rio = null, escala = [0.85, 1.15], hunde = 0.05 }) {
    let n = 0;
    for (let i = 0; i < cuantas * 2500 && n < cuantas; i++) {
      const x = -222 + rnd() * 222, z = -146 + rnd() * 350;
      if (rio) { const dr = dRio(x, z); if (dr < rio[0] || dr > rio[1]) continue; }
      if (T.zona(x, z) !== 0 || !crece(x, z)) continue;
      const d = dCamino(x, z);
      if (d < dMin || d > dMax) continue;
      if (!libre(x, z, radio) || bajoMadera(x, z, radio) || !llano(x, z, Math.min(radio, 1.5))) continue;
      puestas.push([x, z, radio]);
      const k = escala[0] + rnd() * (escala[1] - escala[0]);
      sembrar(cat, formas[n % formas.length], x, hMalla(x, z) - hunde, z, rnd() * 6.283, k);
      n++;
    }
    return n;
  }
  // macizos: varias plantas apretadas alrededor de un punto apartado de todo camino
  const matorrales = [];
  function macizos(cat, formas, cuantos, porMacizo, { separa, hunde }) {
    let n = 0, total = 0;
    for (let i = 0; i < 20000 && n < cuantos; i++) {
      const x = -222 + rnd() * 222, z = -146 + rnd() * 350;
      if (T.zona(x, z) !== 0 || !crece(x, z) || dCamino(x, z) < separa + 2 || dRio(x, z) < 10 || !libre(x, z, 6) || bajoMadera(x, z, 5) || !llano(x, z, 1.5)) continue;
      puestas.push([x, z, 6]); matorrales.push([x, z]);
      for (let j = 0, puestos = 0; j < 40 && puestos < porMacizo; j++) {
        const a = rnd() * 6.283, r = puestos ? 1.6 + rnd() * 3.2 : 0, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (dCamino(px, pz) < separa || bajoMadera(px, pz, 2) || !llano(px, pz, 1)) continue;
        sembrar(cat, formas[total % formas.length], px, hMalla(px, pz) - hunde, pz, rnd() * 6.283, (1.05 + rnd() * 0.5) * ZARZA);
        puestos++; total++;
      }
      n++;
    }
    return total;
  }
  const cuenta = {};
  // 5-dic, el autor: lo verde solo en la orilla de los ríos y poco; el resto, en tonos secos de verano
  cuenta.fuki = repartir('fuki', [P.hojaFuki(1.7, 3), P.hojaFuki(1.25, 2.1)], 6, 1.9, { dMin: 4.4, rio: [4.6, 8] });
  // 16-dic: un solo helecho, el oficial (ASSETS/joyas/helecho-oficial). Verde junto al agua; el resto, en tono seco
  cuenta.verdes = repartir('helecho', oficiales.verdes, 10, 2.4, { dMin: 5, rio: [4.8, 8.5], escala: [0.85 * HELECHO, 1.15 * HELECHO], hunde: 0.12 });
  cuenta.gigante = repartir('helechoSeco', oficiales.gigante, 8, 3.6, { dMin: 8, rio: [10, 26], escala: [0.85 * HELECHO, 1.15 * HELECHO], hunde: 0.12 });
  cuenta.medio = repartir('helechoSeco', oficiales.medio, 12, 2.2, { dMin: 5.8, rio: [10, 30], escala: [0.85 * HELECHO, 1.15 * HELECHO], hunde: 0.1 });
  cuenta.bajo = repartir('helechoSeco', oficiales.bajo, 12, 1.9, { dMin: 5.2, rio: [10, 30], escala: [0.85 * HELECHO, 1.15 * HELECHO], hunde: 0.1 });
  cuenta.zarza = macizos('zarza', [P.zarza(1.9, 3.2, 4, true), P.zarza(1.9, 3.2, 3, true)], 6, 8, { separa: 8.5, hunde: 0.2 });

  // hojas secas: solo en sitios planos y apoyadas sobre el suelo (4-dic, el autor: «están flotando»)
  const normalDe = (x, z, r = 1) => new THREE.Vector3((hMalla(x - r, z) - hMalla(x + r, z)) / (2 * r), 1, (hMalla(x, z - r) - hMalla(x, z + r)) / (2 * r)).normalize();
  const plano = (x, z, r, tol) => { const h = hMalla(x, z); let a = 0; for (let i = 0; i < 8; i++) a += hMalla(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r); return Math.abs(a / 8 - h) < tol && Math.abs(zonaUno.alto(x, z) - h) < 0.05; };
  {
    const formas = [P.hojaCaida('roble', 1.2, 0xb5813e), P.hojaCaida('roble', 0.85, 0xa86a34)];
    const echar = (x, z, n) => { const k = 0.75 + rnd() * 0.35; sembrar('roble', formas[n % 2], x, hMalla(x, z) - 0.02, z, rnd() * 6.283, k, normalDe(x, z)); };
    let n = 0;
    for (let i = 0; i < 60000 && n < 36; i++) {
      const linea = tierra[Math.floor(rnd() * tierra.length)], k = Math.floor(rnd() * (linea.length - 1)), a = linea[k], b = linea[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = rnd(), lado = (rnd() < 0.5 ? -1 : 1) * (1.3 + rnd() * 1.2);
      const x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / l * lado, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / l * lado;
      if (T.zona(x, z) !== 0 || T.dLineas(grava, x, z) < 4 || dRio(x, z) < 4.6 || bajoMadera(x, z, 1) || !libre(x, z, 0.9) || normalDe(x, z).y < 0.985 || !plano(x, z, 1.1, 0.06)) continue;
      puestas.push([x, z, 0.9]); echar(x, z, n++);
    }
    // alguna hoja al pie del montón de rocas de la salida
    for (let i = 0, m = 0; i < 4000 && m < 14; i++) {
      const a = rnd() * 6.283, r = 5 + rnd() * 9, x = -51 + Math.cos(a) * r, z = 183 + Math.sin(a) * r;
      if (!libre(x, z, 0.7) || bajoMadera(x, z, 1) || normalDe(x, z).y < 0.93 || !plano(x, z, 0.9, 0.09) || dRio(x, z) < 4.6) continue;
      puestas.push([x, z, 0.7]); echar(x, z, m); m++; n++;
    }
    cuenta.roble = n;
  }

  // plantas puestas a mano (la escena de la parada)
  for (const p of extra ? extra(P) : []) sembrar(p.cat, p.forma, p.x, hMalla(p.x, p.z) - (p.cat === 'roble' ? 0.02 : 0.12), p.z, p.giro, p.escala);

  let triangulos = 0;
  for (const { cat, mat, geos } of cubos.values()) {
    const unida = mergeGeometries(geos);
    for (const g of unida ? [unida] : geos) {
      const m = new THREE.Mesh(g, mat); m.castShadow = sombra[cat]; m.receiveShadow = !['helecho', 'helechoSeco', 'fuki'].includes(cat); m.name = 'escala_' + cat;
      scene.add(m); trozosVista.push(m); mecidos.add(mat); triangulos += g.getAttribute('position').count / 3;
      if (mat.map) tinte.textura(cat, mat.map);
      if (mat.vertexColors) tinte.vertices(cat, g);
    }
  }
  function setEstacion(est) {
    tinte.poner(est);
    // en verano el reflejo azulado del material volvía verdosos los tallos: se calienta
    mecidos.forEach((m) => { if (!m.emissive) return; const antes = (m.userData.emisivo ??= m.emissive.getHex()); m.emissive.setHex(est === 'verano' ? 0x1c1204 : antes); });
  }
  setEstacion(estacion);

  // ---------------- tesoros: en el borde pelado de los caminos, para verlos al pasar
  const sitios = [];
  const despejado = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]].every(([a, b]) => !zonaUno.crece(x + a, z + b) || zonaUno.sinHierba(x + a, z + b));
  // un punto a lo largo de una línea (0..1), apartado 'lado' unidades; si cae en madera o agua avanza un poco
  function junto(linea, frac, lado, hueco = 0.7) {
    const largo = [0]; for (let i = 1; i < linea.length; i++) largo.push(largo[i - 1] + Math.hypot(linea[i][0] - linea[i - 1][0], linea[i][1] - linea[i - 1][1]));
    const total = largo.at(-1);
    for (let intento = 0; intento < 120; intento++) {
      const s = Math.max(0, Math.min(total, frac * total + (intento % 2 ? -1 : 1) * Math.ceil(intento / 2) * 1.5));
      let i = 1; while (i < linea.length - 1 && largo[i] < s) i++;
      const a = linea[i - 1], b = linea[i], l = largo[i] - largo[i - 1] || 1, u = (s - largo[i - 1]) / l;
      const x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / l * lado, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / l * lado;
      if (!bajoMadera(x, z, 1) && T.dLineas(z1.rios, x, z) > 4.6 && llano(x, z, 0.6) && despejado(x, z, hueco) && libre(x, z, hueco)) { puestas.push([x, z, hueco]); return [x, z]; }
    }
    return null;
  }
  function tesoro(nombre, obj, punto, giro = 0, sube = 0.06) {
    if (!punto) { console.warn('Sin sitio para', nombre); return; }
    const [x, z] = punto; obj.position.set(x, hMalla(x, z) + sube, z); obj.rotation.y = giro; obj.name = 'tesoro_' + nombre;
    obj.scale.multiplyScalar(GRANDE);
    scene.add(obj); sitios.push({ nombre, x, z, obj });
  }
  const S = T.SENDAS.map((s) => s.p);
  // premios escondidos (5-dic): detrás de rocas grandes, por el lado que no se ve desde el camino, y dentro de las zarzas
  const sirve = (x, z) => T.zona(x, z) === 0 && Math.hypot(x, z) < T.borde(Math.atan2(z, x) / T.G) - 7 && dCamino(x, z) > 6 && dRio(x, z) > 5.5 && !bajoMadera(x, z, 1.5) && llano(x, z, 1);
  const detras = (rx, rz, alto) => {      // un punto pegado a la roca, empezando por el lado contrario al camino más cercano
    let g0 = 0, mejor = -1;
    for (let i = 0; i < 16; i++) { const g = i / 16 * 6.283, d = dCamino(rx + Math.cos(g) * 6, rz + Math.sin(g) * 6); if (d > mejor) { mejor = d; g0 = g; } }
    for (let k = 0; k < 16; k++) for (const r of [alto * 0.9 + 1, alto * 0.9 + 2.5]) { const g = g0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, x = rx + Math.cos(g) * r, z = rz + Math.sin(g) * r; if (sirve(x, z) && T.ROCAS_Z1.every(([a, b, , h]) => Math.hypot(a - x, b - z) > h * 0.7 + 0.8)) return [x, z]; }
    return null;
  };
  const escondites = [], vale = (p) => p && escondites.every(([a, b]) => Math.hypot(a - p[0], b - p[1]) > 35);
  // junto a un zarzal: el punto más metido al que se puede llegar sin chocar con ningún tallo
  const aTramo = (x, z, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u); };
  const alBorde = ([cx, cz]) => {
    for (let r = 0; r <= 11; r += 0.5) for (let i = 0; i < 24; i++) { const g = i / 24 * 6.283, x = cx + Math.cos(g) * r, z = cz + Math.sin(g) * r; if (llano(x, z, 1) && !bajoMadera(x, z, 1.5) && tramos.every((t) => aTramo(x, z, t) > 1.7)) return [x, z]; }
    return null;
  };
  const candidatos = [() => detras(-51, 183, 4.6), () => { for (const m of matorrales) { const p = vale(m) && alBorde(m); if (p) return p; } return null; }, ...T.ROCAS_Z1.filter(([x, z, , h]) => h >= 2 && Math.hypot(x + 51, z - 183) > 20).map(([x, z, , h]) => () => detras(x, z, h)), ...matorrales.map((p) => () => alBorde(p))];
  for (const c of candidatos) { if (escondites.length >= 4) break; const p = c(); if (vale(p)) { escondites.push(p); puestas.push([p[0], p[1], 1]); } }
  [['moneda', () => moneda('antigua'), 'moneda antigua'], ['chapa1', () => chapa(3, 1), 'chapa'], ['chapa2', () => chapa(3, 2), 'chapa'], ['chapa3', () => chapa(3, 3), 'chapa']].forEach(([n, hacer, texto], i) => { tesoro(n, hacer(), escondites[i], i * 1.7); const s = sitios.find((o) => o.nombre === n); if (s) s.premio = texto; });
  const tornillo = new THREE.Group(), cuerpo = P.tornillo('hex', 0.8, 'viejo'); cuerpo.rotation.z = Math.PI / 2 - 0.16; cuerpo.position.set(0.42, 0.14, 0); tornillo.add(cuerpo);
  tesoro('tornillo', tornillo, junto(grava[1], 0.55, 1.9, 1), 0.3, 0.12);      // caído de las pasarelas
  // un pequeño claro sin hierba en cada escondite: al llegar se ve el premio (la hierba se siembra después, leyendo estas funciones)
  {
    const enClaro = (x, z) => escondites.some(([a, b]) => Math.hypot(a - x, b - z) < 3.2), sin = zonaUno.sinHierba, nace = zonaUno.crece;
    zonaUno.sinHierba = (x, z) => enClaro(x, z) || sin(x, z);
    zonaUno.crece = (x, z) => enClaro(x, z) || nace(x, z);
  }
  // setas en lo húmedo, junto a los regatos
  for (let i = 0, n = 0; i < 60000 && n < 6; i++) {
    const x = -222 + rnd() * 222, z = -146 + rnd() * 350, dr = dRio(x, z);
    if (dr < 4.6 || dr > 7.5 || T.zona(x, z) !== 0 || dCamino(x, z) < 3.2 || dCamino(x, z) > 14 || !libre(x, z, 1.6) || bajoMadera(x, z, 1.5) || !llano(x, z, 1) || sitios.some((o) => o.nombre.startsWith('setas') && Math.hypot(o.x - x, o.z - z) < 12)) continue;
    puestas.push([x, z, 1.6]); tesoro('setas' + n, P.setas('parda', 1.3, 5), [x, z], n * 1.7, -0.05); n++;
    const c = new THREE.Box3().setFromObject(sitios.at(-1).obj), t = c.getSize(new THREE.Vector3()), o = c.getCenter(new THREE.Vector3());
    solido(RAPIER.ColliderDesc.cylinder(t.y / 2, Math.min(t.x, t.z) * 0.22).setTranslation(o.x, o.y, o.z));
  }
  // bellotas sueltas (4-dic, el autor: «no en grupos y tumbadas»); 5-dic: se pueden golpear
  const sueltas = [];
  { const s = sitios.find((k) => k.nombre === 'tornillo'); if (s) sueltas.push({ obj: s.obj, pesado: true, sube: 0.12, r: 0.3 * GRANDE, vx: 0, vz: 0, casa: [s.x, s.z, s.obj.rotation.y] }); }
  {
    const lineas = [...tierra, ...grava], hechas = [];
    for (let i = 0; i < 60000 && hechas.length < 12; i++) {
      const linea = lineas[Math.floor(rnd() * lineas.length)];
      if (linea.length < 2) continue;
      const k = Math.floor(rnd() * (linea.length - 1)), a = linea[k], b = linea[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = rnd(), lado = (rnd() < 0.5 ? -1 : 1) * (1.3 + rnd() * 1.4);
      const x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / l * lado, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / l * lado;
      if (T.zona(x, z) !== 0 || dRio(x, z) < 4.6 || bajoMadera(x, z, 1) || !libre(x, z, 1) || !despejado(x, z, 0.9) || !plano(x, z, 0.8, 0.06) || hechas.some(([p, q]) => Math.hypot(p - x, q - z) < 18)) continue;
      puestas.push([x, z, 1]); hechas.push([x, z]);
      const n = hechas.length - 1, tam = 0.66, bellota = new THREE.Group(), rodillo = new THREE.Group(), fruto = bellotaOficial(tam);
      // el fruto tumbado dentro de un rodillo centrado, para que pueda girar sobre sí mismo cuando rueda
      rodillo.position.y = tumbar(fruto); rodillo.add(fruto); bellota.add(rodillo);
      tesoro('bellota' + n, bellota, [x, z], rnd() * 6.283, 0);
      sueltas.push({ obj: bellota, rodillo, r: tam * 0.4 * GRANDE, vx: 0, vz: 0, casa: [x, z, bellota.rotation.y] });
    }
  }

  // movimiento propio (sin físicas del motor): el coche las empuja pero ellas no le molestan
  const q = new THREE.Quaternion(), local = new THREE.Vector3();
  let premios = 0, listo = false;
  // las ruedas no «ven» los tallos: si no, trepan por ellos como si fueran suelo
  let vcPuesto = null;
  const sinTallos = (col) => !duros.has(col.handle);
  const api = { setEstacion, viento: (v) => { mece.uMeceV.value = v; }, duros, tramos, sitios, plantas, cuenta, matorrales, sueltas, triangulos: Math.round(triangulos), alPremio: null,
    // llevar una bellota suelta a otro sitio (la escena de la parada), cambiando su tamaño
    moverBellota(nombre, x, z, giro, crece = 1) { const b = sueltas.find((s) => s.obj.name === 'tesoro_' + nombre); if (!b) return; b.casa = [x, z, giro]; b.r *= crece; b.obj.scale.multiplyScalar(crece); b.obj.position.set(x, hMalla(x, z), z); b.obj.rotation.y = giro; const s = sitios.find((k) => k.obj === b.obj); if (s) { s.x = x; s.z = z; } },
    reiniciar() { premios = 0; for (const s of sitios) { s.obj.visible = true; if (s.vuela !== undefined) { s.obj.position.y = s.y0; s.vuela = undefined; } } for (const b of sueltas) { const [x, z, giro] = b.casa; b.obj.position.set(x, hMalla(x, z) + (b.sube || 0), z); b.obj.rotation.y = giro; if (b.rodillo) b.rodillo.rotation.x = 0; b.vx = b.vz = 0; } },
    actualizar(dt, car) {
      if (!car) return;
      if (vcPuesto !== car.vc) { vcPuesto = car.vc; const normal = car.vc.updateVehicle.bind(car.vc); car.vc.updateVehicle = (h) => normal(h, undefined, undefined, sinTallos); }
      const paso = Math.min(dt, 0.05), t = car.body.translation(), r = car.body.rotation(), v = car.body.linvel();
      q.set(r.x, r.y, r.z, r.w).invert();
      if (!listo) { listo = true; mecidos.forEach(meter); }
      mece.uMeceT.value += dt; mece.uMeceCoche.value.set(t.x, t.y, t.z);
      for (const s of sitios) {      // premios: al tocarlos saltan girando y se recogen
        if (!s.premio || !s.obj.visible) continue;
        if (s.vuela !== undefined) {
          s.vuela += paso; s.obj.position.y = s.y0 + Math.sin(Math.min(1, s.vuela / 0.8) * 2.4) * 2.6; s.obj.rotation.y += paso * 14;
          if (s.vuela > 0.8) s.obj.visible = false;
          continue;
        }
        local.set(s.x - t.x, 0, s.z - t.z).applyQuaternion(q);
        if (Math.abs(local.x) > 1.6 || Math.abs(local.z) > 2.2 || Math.abs(t.y - s.obj.position.y) > 2.5) continue;
        s.vuela = 0; s.y0 = s.obj.position.y; premios++; api.alPremio?.(premios, sitios.filter((o) => o.premio).length, s.premio);
      }
      for (const b of sueltas) {
        const p = b.obj.position, sube = b.sube || 0;
        if (Math.abs(p.x - t.x) < 4 && Math.abs(p.z - t.z) < 4 && Math.abs(p.y - t.y) < 2.5) {
          local.set(p.x - t.x, 0, p.z - t.z).applyQuaternion(q);
          const ax = 1.15 + b.r, az = 1.75 + b.r;
          if (Math.abs(local.x) < ax && Math.abs(local.z) < az) {      // dentro de la huella del coche: sale despedida por el lado más cercano
            const ex = ax - Math.abs(local.x), ez = az - Math.abs(local.z);
            local.set(ex < ez ? Math.sign(local.x || 1) : 0, 0, ex < ez ? 0 : Math.sign(local.z || 1)).applyQuaternion(q.clone().invert()); local.y = 0; local.normalize();
            const empuje = Math.min(ex, ez); p.x += local.x * empuje; p.z += local.z * empuje;
            const va = Math.max(0, v.x * local.x + v.z * local.z);
            if (b.pesado) {      // hierro: se arrastra un poco y gira, no sale despedido; y el coche nota que empuja algo
              b.vx = local.x * va * 0.45; b.vz = local.z * va * 0.45;
              b.obj.rotation.y += ((p.x - t.x) * local.z - (p.z - t.z) * local.x > 0 ? 1 : -1) * Math.min(va, 3) * 0.5 * paso;
              const f = car.body.mass() * va * 2.5 * paso; car.body.applyImpulse({ x: -local.x * f, y: 0, z: -local.z * f }, true);
            } else { b.vx = local.x * (va * 1.25 + 1.2) + v.x * 0.25; b.vz = local.z * (va * 1.25 + 1.2) + v.z * 0.25; }
          }
        }
        let rapida = Math.hypot(b.vx, b.vz);
        const bajaX = (hMalla(p.x - 0.5, p.z) - hMalla(p.x + 0.5, p.z)), bajaZ = (hMalla(p.x, p.z - 0.5) - hMalla(p.x, p.z + 0.5));
        if (b.pesado ? rapida < 0.08 : rapida < 0.25 && Math.hypot(bajaX, bajaZ) < 0.25) { b.vx = b.vz = 0; continue; }
        const freno = Math.exp(-(b.pesado ? 7 : 1.1) * paso), cae = b.pesado ? 0 : 9;      // el tornillo no rueda cuesta abajo
        b.vx = (b.vx + bajaX * cae * paso) * freno; b.vz = (b.vz + bajaZ * cae * paso) * freno;
        const nx = p.x + b.vx * paso, nz = p.z + b.vz * paso;
        if (hMalla(nx, nz) - hMalla(p.x, p.z) > Math.hypot(nx - p.x, nz - p.z) * 1.4 + 0.02) { b.vx *= -0.4; b.vz *= -0.4; continue; }      // rebota en los cortados
        p.set(nx, hMalla(nx, nz) + sube, nz); rapida = Math.hypot(b.vx, b.vz);
        if (rapida > 0.3 && !b.pesado) {      // se cruza respecto a la marcha y rueda sobre su eje largo
          const quiero = Math.atan2(b.vx, b.vz), d0 = quiero - b.obj.rotation.y, d = Math.atan2(Math.sin(2 * d0), Math.cos(2 * d0)) / 2;
          b.obj.rotation.y += d * Math.min(1, paso * 4);
          b.rodillo.rotation.x += (b.vx * Math.sin(b.obj.rotation.y) + b.vz * Math.cos(b.obj.rotation.y)) / b.r * paso;
        }
      }
    },
  };
  return api;
}

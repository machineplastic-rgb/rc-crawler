// HELECHO OFICIAL de RC CRAWLER (aprobado por el autor el 16-dic). Una sola malla: hojas pintadas «Tiza y óxido» + líneas negras bajo las hojas.
// Se usa: helechoOficial(tam) -> Mesh, con userData.tallos (para hacer sólido el arranque de las hojas).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from '../../escala/piezas.js';
import { texturaBase } from './textura.js';

const POR_FRONDA = 120, BASE = 2.5;      // vertices por hoja; tamaño con el que se dibujó
// líneas negras bajo las hojas: [hoja, lado, desde, hasta]
const LINEAS = [[0, 1, .34, .78], [1, -1, .4, .76], [3, -1, .36, .82], [5, -1, .42, .8]];
let molde = null;

// cada hoja toma una de las 4 pinturas del atlas
function pintar(g) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * .996 + .002 + (Math.floor(i / POR_FRONDA) * 3 % 4)) / 4); return g; }
// se queda con las primeras n hojas
function primeras(g, n) { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, n * POR_FRONDA * a.itemSize), a.itemSize)); } return g; }

// cintas cruzadas (se ven desde cualquier lado) que acompañan la hoja por debajo
function lineas(geo) {
  const p = geo.attributes.position, v = (i) => new THREE.Vector3().fromBufferAttribute(p, i), arriba = new THREE.Vector3(0, 1, 0);
  const pos = [], uv = [], N = 10;
  for (const [f, l, a, b] of LINEAS) {
    const base = f * POR_FRONDA, eje = [], canto = [];
    for (let i = 0; i <= 10; i++) { const k = base + Math.min(i, 9) * 12, fin = i === 10; eje.push(v(k + (fin ? 2 : 1))); canto.push(v(l < 0 ? k + (fin ? 5 : 0) : k + (fin ? 8 : 7))); }
    const en = (t) => { const x = Math.min(9.999, t * 10), i = Math.floor(x), u = x - i;
      return eje[i].clone().lerp(eje[i + 1], u).lerp(canto[i].clone().lerp(canto[i + 1], u), .08).add(new THREE.Vector3(0, -.07, 0)); };
    const pts = Array.from({ length: N + 1 }, (_, i) => en(a + (b - a) * i / N));
    for (let i = 0; i < N; i++) for (let cruz = 0; cruz < 2; cruz++) {
      const esq = [i, i + 1].flatMap((j) => {
        const t = pts[Math.min(N, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize(), lado = new THREE.Vector3().crossVectors(t, arriba).normalize();
        const d = cruz ? new THREE.Vector3().crossVectors(t, lado).normalize() : lado, g = .0075 * (.25 + .75 * Math.sin(Math.PI * (.06 + .88 * j / N)));
        return [1, -1].map((s) => ({ p: pts[j].clone().addScaledVector(d, s * g), u: (252 + 8 * j / N) / 2048, v: 1 - (s > 0 ? 993 : 1011) / 1024 }));
      });
      for (const k of [0, 1, 2, 1, 3, 2]) { pos.push(...esq[k].p.toArray()); uv.push(esq[k].u, esq[k].v); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

function crearMolde() {
  P.reinicia(23);
  const piezas = [[2.5, 6], [1.15, 5], [1.4, 4]].map(([tam, n]) => P.helecho('clasico', tam, n));
  const limpia = (m) => { const g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };
  const grande = pintar(limpia(piezas[0])), trazos = lineas(grande), media = pintar(limpia(piezas[1])), baja = primeras(pintar(limpia(piezas[2])), 4);
  // el arranque de las seis hojas grandes, para el choque
  const p = grande.attributes.position, tallos = [];
  for (let f = 0; f < 6; f++) tallos.push(Array.from({ length: 5 }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, f * POR_FRONDA + i * 12 + 1).multiply(new THREE.Vector3(.8, 1, .8))));
  grande.scale(.8, 1, .8); trazos.scale(.8, 1, .8); media.rotateY(.45); baja.rotateY(.75); baja.translate(0, -.05, 0);
  const geo = mergeGeometries([grande, media, baja, trazos]);
  const mapa = texturaBase(), mat = piezas[0].material.clone();
  mat.map = mapa; mat.emissiveMap = mapa; mat.emissiveIntensity = .17;
  return { geo, mat, tallos };
}

export function helechoOficial(tam = BASE) {
  molde ||= crearMolde();
  const k = tam / BASE, g = molde.geo.clone(); g.scale(k, k, k);
  const m = new THREE.Mesh(g, molde.mat); m.castShadow = m.receiveShadow = true;
  // el tallo: un núcleo vertical que no se atraviesa, y el arranque de las hojas alrededor
  const nucleo = { pts: [0, .5, 1, 1.5].map((y) => new THREE.Vector3(0, y * k, 0)), grosor: .2 * k };
  m.userData.tallos = [nucleo, ...molde.tallos.map((pts) => ({ pts: pts.map((q) => q.clone().multiplyScalar(k)), grosor: .022 * k }))];
  return m;
}

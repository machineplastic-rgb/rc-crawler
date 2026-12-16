// PASARELAS (14-dic): cuatro modelos distintos con la carpintería de la torre. Largo a lo largo de X, centradas; subida corta en cada punta.
// Los tablones son dibujo; la COLISIÓN es una superficie lisa (así las ruedas no se enganchan en los huecos).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { taller, acabar } from './torre.js';
import { pintar, textura, MOVIL, SIN_PINTAR } from './pintado.js';

// LOS 4 TABLONES PINTADOS EN BLENDER (referencias/pintura-tablones): miel, oscuro, claro y musgo, con sus tornillos.
// Miden 8 x 0,38 x 1,5; aquí se ajustan al tamaño de cada tabla y van todos en una sola malla (un dibujo).
const kit = await new GLTFLoader().loadAsync('../visor-assets/modelos/tablones_pintados.glb');
const PINTADOS = {};
kit.scene.updateMatrixWorld(true);
kit.scene.traverse((o) => { if (o.isMesh) PINTADOS[o.name.replace('tablon_', '')] = { g: o.geometry.clone().applyMatrix4(o.matrixWorld), mapa: o.material.map }; });
function mapaTablones() {
  if (!MOVIL) return PINTADOS.miel.mapa;
  const t = textura('tablones'); t.flipY = false; return t;
}
function cubiertaPintada(t, orden, { paso = 0.52, hueco = 0.07, tuerce = 0.03 } = {}) {
  const geos = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let x = -L / 2 - R + paso / 2, i = 0; x < L / 2 + R; x += paso, i++) {
    const ancho = paso - hueco - t.rnd(0, 0.05), largo = W + t.rnd(-0.1, 0.25), alto = 0.17, giro = t.rnd(-tuerce, tuerce);
    const y = altura(x) - 0.04 + t.rnd(-0.02, 0.02) - 0.19 * (alto / 0.38);
    q.setFromAxisAngle(V(0, 1, 0), Math.PI / 2 + giro + (i % 2 ? Math.PI : 0));
    m.compose(V(x, y, t.rnd(-0.06, 0.06)), q, V(largo / 8.1, alto / 0.38, ancho / 1.5));
    geos.push(PINTADOS[orden[i % orden.length]].g.clone().applyMatrix4(m));
  }
  const malla = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ map: mapaTablones() }));
  malla.castShadow = malla.receiveShadow = true; malla.userData.pintado = true; malla.userData.mapa = null;
  return malla;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L = 7, W = 3.6, H = 0.55, R = 1.1;      // largo, ancho, alto, largo de la subida
const MADERAS = [0xc8894a, 0xa9603a, 0xdca96a, 0xa07e60, 0x9a8570];
const altura = (x) => (Math.abs(x) <= L / 2 ? H : Math.max(0, H * (1 - (Math.abs(x) - L / 2) / R)));
const liso = () => {
  const xs = [-L / 2 - R, -L / 2, L / 2, L / 2 + R], pos = [], idx = [];
  for (const x of xs) for (const z of [-W / 2, W / 2]) pos.push(x, altura(x), z);
  for (let i = 0; i < 3; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
};
function montar(t, extra, clavos, semilla, mezcla) {
  const malla = acabar(t.pos, t.col, t.pos.length / 3, t.redondeo);
  const g = new THREE.Group(); g.add(malla);
  pintar(malla, 'tablas', { clavos, tamClavo: 0.075, semilla, mezcla });
  if (extra) g.add(extra);
  g.userData = { duro: liso(), sitio: { x: 0, z: -5, giro: 0.5 }, vista: { dist: 15, alto: 0.5 } };
  return g;
}
// vigas largas de los lados, siguiendo la subida, y sus postes
function lados(t, color, postes = true) {
  for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) {
    t.viga(V(-L / 2, H - 0.26, z), V(L / 2, H - 0.26, z), 0.3, color);
    for (const s of [-1, 1]) t.viga(V(s * L / 2, H - 0.26, z), V(s * (L / 2 + R), -0.15, z), 0.28, color);
  }
  if (postes) for (const x of [-L / 2 + 0.2, 0, L / 2 - 0.2]) for (const s of [-1, 1]) {
    const z = s * (W / 2 + 0.02), a = V(x, -0.3, z), b = V(x + t.rnd(-0.07, 0.07), H + t.rnd(0.35, 0.65), z);
    t.viga(a, b, 0.34, color, 0.3);
    if (x === 0 || s > 0) t.atado(a, b, 0.34, 0.3, H + 0.14, [-0.06, 0.06]);
  }
}
// tablones de través siguiendo el perfil
function cubierta(t, { paso = 0.52, hueco = 0.07, falta = 0, tuerce = 0.03 } = {}) {
  for (let x = -L / 2 - R + paso / 2, i = 0; x < L / 2 + R; x += paso, i++) {
    if (falta && i % falta === falta - 2 && Math.abs(x) < L / 2 - 0.6) continue;
    const y = altura(x) - 0.04 + t.rnd(-0.02, 0.02), g = t.rnd(-tuerce, tuerce), medio = W / 2 + t.rnd(-0.08, 0.16);
    t.tabla(V(x + g, y, -medio), V(x - g, y + t.rnd(-0.02, 0.02), medio), paso - hueco - t.rnd(0, 0.05));
  }
}
// 1 · TABLONES gastados
export function pasarelaTablones() {
  const t = taller();
  let tablas = null;
  if (SIN_PINTAR) cubierta(t); else tablas = cubiertaPintada(t, ['miel', 'claro', 'oscuro', 'miel', 'claro', 'musgo', 'oscuro', 'miel', 'claro', 'oscuro']);
  lados(t, 0x8f5432);
  return montar(t, tablas, 12, 3);
}
// 2 · ROTA: faltan tablas, otras torcidas
export function pasarelaRota() { const t = taller(); cubierta(t, { paso: 0.56, falta: 5, tuerce: 0.11, hueco: 0.09 }); lados(t, 0x7b5233, false); return montar(t, null, 14, 9, { cuanto: 0.65, franjas: [3, 4, 5] }); }
// 3 · CARRILES: tablas a lo largo para cada rueda, sobre travesaños
export function pasarelaCarriles() {
  const t = taller();
  lados(t, 0xa07e60, false);
  for (let x = -L / 2 + 0.3, i = 0; x <= L / 2; x += 1.25, i++) t.viga(V(x, H - 0.17, -W / 2 - 0.1), V(x, H - 0.17, W / 2 + 0.1), 0.2, MADERAS[i % 5]);
  for (const s of [-1, 1]) for (const [dz, k] of [[0.55, 0], [1.02, 1], [1.49, 2]]) {
    const z = s * dz, corte = t.rnd(-1.4, 1.4);
    t.tabla(V(-L / 2, H - 0.02, z), V(corte - 0.03, H - 0.02, z), 0.43);
    t.tabla(V(corte + 0.03, H - 0.02, z), V(L / 2, H - 0.02, z), 0.43);
    for (const d of [-1, 1]) t.tabla(V(d * L / 2, H - 0.02, z), V(d * (L / 2 + R), 0.02, z), 0.43);
  }
  return montar(t, null, 10, 17, { cuanto: 0.4, franjas: [2, 3, 0] });
}
// 4 · TRONCOS atravesados, atados con cuerda (la corteza es otra malla)
export function pasarelaTroncos() {
  const t = taller(); lados(t, 0x6b4a30);
  for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) t.soga([V(-L / 2, H + 0.02, z), V(-L / 4, H + 0.05, z), V(0, H + 0.01, z), V(L / 4, H + 0.05, z), V(L / 2, H + 0.02, z)], 0.055, new THREE.Color(0xd2b47a));
  const pos = [], col = [], cor = new THREE.Color(0x8a5c3a), cara = new THREE.Color(0xe0b478);
  for (let x = -L / 2 - R + 0.2, i = 0; x < L / 2 + R; x += 0.42, i++) {
    const r = 0.19 + 0.035 * Math.sin(i * 7.3), g = new THREE.CylinderGeometry(r * 0.94, r, W + 0.2 + 0.25 * Math.sin(i * 3.1), 8).toNonIndexed();
    g.rotateX(Math.PI / 2).rotateY(0.04 * Math.sin(i * 5.7)).translate(x, altura(x) - r * 0.9, 0.07 * Math.sin(i * 2.2));
    const p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); const c = Math.abs(n.getZ(k)) > 0.85 ? cara : cor, f = 0.85 + 0.3 * Math.abs(Math.sin(i * 4.1)); col.push(c.r * f, c.g * f, c.b * f); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const troncos = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); troncos.castShadow = troncos.receiveShadow = true; troncos.userData.mapa = null;
  pintar(troncos, 'corteza');
  return montar(t, troncos, 6, 23);
}

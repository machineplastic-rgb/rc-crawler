// ÁRBOL DE COPA EN NUBES: tronco con raíces, ramas abiertas a la vista y nubes de hojas en punta (triángulos macizos, sin transparencias).
// Las hojas no llevan color pintado: lo pone la estación (ponerEstacion) y cambia en todos los árboles a la vez.
import * as THREE from 'three';
import { materialCorteza } from './pino.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const ESTACIONES = {
  Primavera: { luz: 0xc4ea5a, medio: 0x74c440, sombra: 0x2f7c48, nieve: 0 },
  Verano: { luz: 0x8ed64a, medio: 0x319e46, sombra: 0x11594c, nieve: 0 },
  'Otoño': { luz: 0xffd83f, medio: 0xf59a1f, sombra: 0xa8481c, nieve: 0 },
  Invierno: { luz: 0x5f8f7a, medio: 0x3c6a60, sombra: 0x1f3f42, nieve: 1 },
};
export const coloresCopa = { uLuz: { value: new THREE.Color() }, uMedio: { value: new THREE.Color() }, uSombra: { value: new THREE.Color() }, uNieve: { value: 0 } };
export function ponerEstacion(nombre) {
  const U = coloresCopa;
  const e = ESTACIONES[nombre];
  U.uLuz.value.set(e.luz); U.uMedio.value.set(e.medio); U.uSombra.value.set(e.sombra); U.uNieve.value = e.nieve;
}
ponerEstacion('Verano');

const hojas = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
hojas.shadowSide = THREE.DoubleSide;
hojas.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, coloresCopa);
  sh.vertexShader = 'attribute vec2 aHoja;\nvarying vec2 vH; varying float vArriba;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aHoja; vArriba = normal.y;');
  sh.fragmentShader = 'uniform vec3 uLuz, uMedio, uSombra; uniform float uNieve;\nvarying vec2 vH; varying float vArriba;\n' + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  float t = clamp(vH.x, 0.0, 1.0);
  diffuseColor.rgb = t < 0.5 ? mix(uSombra, uMedio, t * 2.0) : mix(uMedio, uLuz, t * 2.0 - 1.0);
  diffuseColor.rgb *= vH.y;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), uNieve * smoothstep(0.45, 0.7, vArriba + (vH.y - 1.0) * 0.8));`)
    // la normal es la de la NUBE (una bola), no la de cada hoja: así cada nube tiene su lado claro y su lado oscuro
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
};
hojas.customProgramCacheKey = () => 'hojas_nube';

export function arbolNubes({ semilla = 5 } = {}) {
  let s = semilla;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647);

  // ---------- madera
  const pos = [], col = [], tipo = [], idx = [];
  const gris = new THREE.Color(0x5e4838), claro = new THREE.Color(0x9c6e4a);
  const corteza = (y) => gris.clone().lerp(claro, THREE.MathUtils.smoothstep(y, 2, 20)).multiplyScalar(1 + rnd(-0.06, 0.06));
  const vert = (p, c) => { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); tipo.push(1); return pos.length / 3 - 1; };
  const cose = (a, b) => { const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a[i], a[j], b[j], a[i], b[j], b[i]); } };
  function tubo(puntos, radios, lados) {
    let antes = null;
    puntos.forEach((p, i) => {
      const u = puntos[Math.min(i + 1, puntos.length - 1)].clone().sub(puntos[Math.max(i - 1, 0)]).normalize();
      const x = u.clone().cross(Math.abs(u.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), z = u.clone().cross(x);
      const anillo = Array.from({ length: lados }, (_, k) => { const a = k * 2 * Math.PI / lados; return vert(p.clone().addScaledVector(x, Math.cos(a) * radios[i]).addScaledVector(z, Math.sin(a) * radios[i]), corteza(p.y)); });
      if (antes) cose(antes, anillo);
      antes = anillo;
    });
  }
  // tronco, ensanchado abajo hacia donde salen las raíces
  const RAICES = 6, angulos = Array.from({ length: RAICES }, (_, k) => k * 2 * Math.PI / RAICES + rnd(-0.3, 0.3));
  const EJE = [V(0, -0.3, 0), V(0, 0.5, 0), V(0.05, 1.4, 0), V(0.15, 2.8, 0.05), V(0.4, 5.5, 0.15), V(0.9, 10, 0.2), V(0.7, 15, -0.1), V(0.1, 19, -0.2)];
  const RADIOS = [2.8, 2.35, 1.95, 1.7, 1.55, 1.4, 1.2, 1.05];
  let antes = null;
  EJE.forEach((c, i) => {
    const pie = Math.max(0, 1 - c.y / 3.5);
    const anillo = Array.from({ length: 10 }, (_, k) => {
      const a = k * 2 * Math.PI / 10;
      let lobulo = 0;
      for (const r of angulos) { const d = Math.atan2(Math.sin(a - r), Math.cos(a - r)); lobulo = Math.max(lobulo, Math.exp(-d * d * 9)); }
      const R = RADIOS[i] * (1 + 0.34 * pie * lobulo + rnd(-0.06, 0.06));
      return vert(V(c.x + Math.cos(a) * R, c.y, c.z - Math.sin(a) * R), corteza(c.y));
    });
    if (antes) cose(antes, anillo);
    antes = anillo;
  });
  for (const a of angulos) {
    const largo = rnd(5.4, 8), torcido = rnd(-0.3, 0.3);
    const P = (d, y, g) => V(Math.cos(a + g) * d, y, -Math.sin(a + g) * d);
    tubo([P(0.9, 2.6, 0), P(2.3, 1.2, torcido * 0.2), P(largo * 0.62, 0.45, torcido * 0.7), P(largo * 0.86, 0.1, torcido * 0.4), P(largo, -0.35, torcido)], [0.9, 0.78, 0.48, 0.28, 0.1], 5);
  }

  // ---------- ramas: [de dónde sale, codo, punta, grosor]
  const cruz = EJE[EJE.length - 1];
  const R1 = [cruz, V(-4.5, 23.5, 1), V(-9, 27, 2), 0.75], R2 = [cruz, V(4.5, 24, -0.5), V(8.5, 28.5, -2), 0.75], R3 = [cruz, V(0.6, 26, -0.8), V(-0.6, 33, -0.5), 0.85];
  const RAMAS = [R1, R2, R3,
    [EJE[6], V(5, 18, 2.5), V(10, 19.5, 5), 0.55],
    [R1[1], V(-7, 24, -3), V(-8, 29.5, -6.5), 0.45],
    [R2[1], V(5.5, 27, 3.5), V(5, 32, 6), 0.45],
    [R3[1], V(-3.5, 30, 3), V(-5, 34.5, 3.5), 0.42],
    [R3[1], V(3.5, 31, -2.5), V(5, 36, -3), 0.42]];
  for (const [a, b, c, g] of RAMAS) tubo([a, b, c], [g, g * 0.62, g * 0.25], 5);

  // ---------- nubes de hojas: [centro, radio]
  const NUBES = [[R1[2], 5.6], [R2[2], 5.4], [R3[2], 4.6], [RAMAS[3][2], 4.2], [RAMAS[4][2], 4.6], [RAMAS[5][2], 4.4], [RAMAS[6][2], 4.2], [RAMAS[7][2], 4.2], [V(0, 38.5, 0.5), 5]];
  const hp = [], hn = [], ha = [];
  const punto = (p, centro, altura, tono) => {
    const n = p.clone().sub(centro); n.y *= 1.6; n.normalize();
    hp.push(p.x, p.y, p.z); hn.push(n.x, n.y, n.z); ha.push(altura, tono);
  };
  for (const [punta, radio] of NUBES) {
    const R = radio * 1.1, H = R * 0.66, c = punta.clone().add(V(0, R * 0.16, 0));
    // corazón macizo y oscuro, pequeño y revuelto: tapa los huecos sin que se le vean las caras
    const nucleo = new THREE.IcosahedronGeometry(1, 0).attributes.position;
    for (let i = 0; i < nucleo.count; i++) {
      const d = V(nucleo.getX(i), nucleo.getY(i), nucleo.getZ(i));
      punto(c.clone().add(V(d.x * R * 0.52, d.y * H * 0.48, d.z * R * 0.52)), c, 0.2 + d.y * 0.2, 0.9);
    }
    // PUNTAS: cada hoja es un solo triángulo ancho en la base; salen de la bola hacia fuera y algo hacia abajo, como tejas
    const N = Math.round(R * R * 6.4);
    for (let k = 0; k < N; k++) {
      const y = 1 - (k + 0.5) / N * 1.82, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996 + rnd(-0.35, 0.35);
      const d = V(Math.cos(a) * r, y, Math.sin(a) * r), hondo = rnd(0.48, 0.82);
      const base = c.clone().add(V(d.x * R * hondo, d.y * H * hondo, d.z * R * hondo));
      const eje = d.clone().add(V(rnd(-0.35, 0.35), -0.5 + rnd(-0.25, 0.3), rnd(-0.35, 0.35))).normalize();
      const lado = eje.clone().cross(d.clone().add(V(0, 0.4, 0))).normalize();
      const largo = R * rnd(0.36, 0.56), ancho = largo * rnd(0.42, 0.58);
      const h = 0.5 + y * 0.48 + (hondo - 0.65) * 0.5, tono = rnd(0.86, 1.15);
      punto(base.clone().addScaledVector(lado, ancho / 2), c, h - 0.08, tono);
      punto(base.clone().addScaledVector(lado, -ancho / 2), c, h - 0.08, tono);
      punto(base.clone().addScaledVector(eje, largo), c, h + 0.12, tono * 1.04);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1)); g.setIndex(idx); g.computeVertexNormals();
  const madera = new THREE.Mesh(g, materialCorteza);
  madera.castShadow = madera.receiveShadow = true; madera.userData.mapa = null;
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(hn, 3)); h.setAttribute('aHoja', new THREE.Float32BufferAttribute(ha, 2));
  const copa = new THREE.Mesh(h, hojas);
  copa.castShadow = true; copa.userData.mapa = null;
  const arbol = new THREE.Group(); arbol.add(madera, copa);
  arbol.userData = { sitio: { x: -1, z: -12, giro: 0 }, vista: { dist: 84, alto: 20 }, cocheEn: { x: 4.5, z: -4, giro: -2.3 } };
  return arbol;
}

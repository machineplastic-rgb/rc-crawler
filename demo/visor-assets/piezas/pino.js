// PINO ROJO JAPONÉS (akamatsu): tronco grueso con raíces (lo que ve el coche), sube torcido y arriba lleva la copa en "nubes" planas.
// Todo macizo (sin hojas transparentes). La corteza en placas y el moteado de las agujas los calcula la tarjeta gráfica: sin texturas.
import * as THREE from 'three';

export const ALTO = 46;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const materialCorteza = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
materialCorteza.onBeforeCompile = (sh) => {
  sh.vertexShader = 'attribute float aTipo;\nvarying float vT; varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aTipo; vP = position;');
  sh.fragmentShader = `varying float vT; varying vec3 vP;
float azarP(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruidoP(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(azarP(i), azarP(i + vec3(1,0,0)), f.x), mix(azarP(i + vec3(0,1,0)), azarP(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(azarP(i + vec3(0,0,1)), azarP(i + vec3(1,0,1)), f.x), mix(azarP(i + vec3(0,1,1)), azarP(i + vec3(1,1,1)), f.x), f.y), f.z); }
const mat3 GIRO_P = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
if (vT < 1.5) {      // CORTEZA: placas alargadas (celdas) separadas por grietas, cada una de un tono
  vec3 q = vP * vec3(1.55, 0.55, 1.55) + (ruidoP(vP * 1.7) - 0.5) * 0.55;
  vec3 base = floor(q - 0.5); float d1 = 9.0, d2 = 9.0, tono = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 c = base + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
    vec3 p = c + 0.2 + 0.6 * vec3(azarP(c), azarP(c + 17.0), azarP(c + 31.0));
    float d = distance(q, p);
    if (d < d1) { d2 = d1; d1 = d; tono = azarP(c + 5.0); } else if (d < d2) d2 = d;
  }
  float grieta = 1.0 - smoothstep(0.03, 0.13, d2 - d1);
  diffuseColor.rgb *= 0.74 + 0.56 * tono;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.29, 0.27), grieta * 0.9);
} else {      // AGUJAS: moteado claro y oscuro
  float m = ruidoP(vP * 2.3), n = ruidoP(GIRO_P * vP * 5.1);
  diffuseColor.rgb *= 0.62 + 0.55 * m + 0.3 * n;
}`);
};
materialCorteza.customProgramCacheKey = () => 'pino';

export function pino({ semilla = 11 } = {}) {
  let s = semilla;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos = [], col = [], tipo = [], idx = [];
  const vert = (p, c, t) => { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); tipo.push(t); return pos.length / 3 - 1; };
  const cose = (a, b) => { const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a[i], a[j], b[j], a[i], b[j], b[i]); } };
  const gris = new THREE.Color(0x76574a), rojo = new THREE.Color(0xc2683c);
  const corteza = (y) => gris.clone().lerp(rojo, THREE.MathUtils.smoothstep(y, 3, 22)).multiplyScalar(1 + rnd(-0.06, 0.06));
  // el tronco se tuerce: centro a cada altura
  const eje = (y) => V(Math.sin(y * 0.085) * 1.5 + y * 0.015, y, Math.sin(y * 0.062 + 1) * 1.1 - 0.93);
  const RAICES = 6, angulos = Array.from({ length: RAICES }, (_, k) => k * 2 * Math.PI / RAICES + rnd(-0.3, 0.3));

  // tubo liso a lo largo de unos puntos, con su radio en cada uno
  function tubo(puntos, radios, lados, color) {
    let antes = null;
    puntos.forEach((p, i) => {
      const u = puntos[Math.min(i + 1, puntos.length - 1)].clone().sub(puntos[Math.max(i - 1, 0)]).normalize();
      const x = u.clone().cross(Math.abs(u.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), z = u.clone().cross(x);
      const anillo = Array.from({ length: lados }, (_, k) => { const a = k * 2 * Math.PI / lados; return vert(p.clone().addScaledVector(x, Math.cos(a) * radios[i]).addScaledVector(z, Math.sin(a) * radios[i]), color(p.y), 1); });
      if (antes) cose(antes, anillo);
      antes = anillo;
    });
  }
  // TRONCO: ensanchado abajo, hacia donde salen las raíces
  const ALTURAS = [-0.3, 0.5, 1.4, 2.8, 5.5, 10, 17, 25, 33, 39, 44], RADIOS = [2.9, 2.45, 2.05, 1.8, 1.65, 1.55, 1.4, 1.2, 0.95, 0.7, 0.35], LADOS = 11;
  let antes = null;
  ALTURAS.forEach((y, i) => {
    const c = eje(y), pie = Math.max(0, 1 - y / 3.5);
    const anillo = Array.from({ length: LADOS }, (_, k) => {
      const a = k * 2 * Math.PI / LADOS;
      let lobulo = 0;
      for (const r of angulos) { const d = Math.atan2(Math.sin(a - r), Math.cos(a - r)); lobulo = Math.max(lobulo, Math.exp(-d * d * 9)); }
      const R = RADIOS[i] * (1 + 0.34 * pie * lobulo + rnd(-0.07, 0.07));
      return vert(V(c.x + Math.cos(a) * R, y, c.z - Math.sin(a) * R), corteza(y), 1);
    });
    if (antes) cose(antes, anillo);
    antes = anillo;
  });
  // RAÍCES: salen del tronco, bajan al suelo y se hunden
  for (const a of angulos) {
    const largo = rnd(5.6, 8.4), torcido = rnd(-0.3, 0.3);
    const P = (d, y, giro) => { const c = eje(0); return V(c.x + Math.cos(a + giro) * d, y, c.z - Math.sin(a + giro) * d); };
    tubo([P(0.9, 2.7, 0), P(2.4, 1.25, torcido * 0.2), P(largo * 0.62, 0.45, torcido * 0.7), P(largo * 0.86, 0.1, torcido * 0.4), P(largo, -0.35, torcido)], [0.95, 0.82, 0.5, 0.3, 0.1], 6, corteza);
  }
  // muñón de una rama vieja, a media altura
  { const c = eje(13); tubo([c, c.clone().add(V(2.3, 0.5, 0.9)), c.clone().add(V(3.1, 1.2, 1.3))], [0.5, 0.33, 0.24], 5, corteza); }

  // NUBE de agujas: un cojín aplastado de borde irregular
  const arriba = new THREE.Color(0x6c9a3c), medio = new THREE.Color(0x3f7038), abajo = new THREE.Color(0x24452e);
  function nube(c, R, H) {
    const N = 10, borde = Array.from({ length: N }, () => rnd(0.72, 1.18)), giro = rnd(0, 6.283);
    const anillo = (f, y, color, ruido) => Array.from({ length: N }, (_, k) => { const a = giro + k * 2 * Math.PI / N, r = R * f * borde[k]; return vert(V(c.x + Math.cos(a) * r, c.y + y + rnd(-ruido, ruido), c.z - Math.sin(a) * r), color.clone().multiplyScalar(1 + rnd(-0.1, 0.1)), 2); });
    const a0 = anillo(0.5, -H * 0.22, abajo, 0.1), a1 = anillo(1, 0, medio, H * 0.13), a2 = anillo(0.62, H * 0.5, arriba, H * 0.12);
    const bajo = vert(V(c.x, c.y - H * 0.16, c.z), abajo, 2), cima = vert(V(c.x, c.y + H * 0.78, c.z), arriba, 2);
    cose(a0, a1); cose(a1, a2);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(bajo, a0[j], a0[i], cima, a2[i], a2[j]); }
  }
  // RAMAS con sus nubes: cada vez más cortas hacia la punta
  [[27, 0.3, 10, 6.4], [31, 3.5, 9, 6], [34.5, 1.8, 8, 5.4], [37.5, 5.1, 7, 5], [40.5, 2.7, 5.5, 4.4]].forEach(([y, a, largo, R]) => {
    const c = eje(y), fin = c.clone().add(V(Math.cos(a) * largo, rnd(1.5, 2.8), -Math.sin(a) * largo));
    const codo = c.clone().lerp(fin, 0.5).add(V(0, rnd(-0.4, 0.9), 0));
    tubo([c, codo, fin], [0.55, 0.34, 0.18], 5, corteza);
    nube(fin.clone().add(V(0, 0.5, 0)), R, R * 0.42);
    const lado = rnd() < 0.5 ? 1 : -1;      // un segundo racimo pegado, más pequeño y a otra altura: rompe la silueta de "plato"
    nube(fin.clone().add(V(Math.cos(a + lado * 1.7) * R * 0.75, rnd(0.9, 1.7), -Math.sin(a + lado * 1.7) * R * 0.75)), R * 0.62, R * 0.32);
  });
  nube(eje(45), 4.8, 2.6);
  nube(eje(45).add(V(2.2, 1.5, 1)), 3, 1.8);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1)); g.setIndex(idx); g.computeVertexNormals();
  const malla = new THREE.Mesh(g, materialCorteza);
  malla.castShadow = malla.receiveShadow = true;
  Object.assign(malla.userData, { mapa: null, sitio: { x: -3, z: -11, giro: 0 }, vista: { dist: 88, alto: 21 }, cocheEn: { x: 4.5, z: -3, giro: -2.3 } });
  return malla;
}

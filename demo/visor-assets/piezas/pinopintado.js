// PINO JOVEN PINTADO (bosque joven): tronco inclinado con raíces, muñones de ramas cortadas, ramas secas y matas planas arriba.
// Referencia de el autor (13-dic): corteza en placas verticales, lado en sombra malva y lado al sol naranja. Las pinceladas de las agujas son nuestras (lienzo).
import * as THREE from 'three';
import { coloresCopa } from './arbolnubes.js';
import { conViento, pesoViento } from './viento.js';

export const ALTO = 22;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const azar = (semilla) => { let s = semilla; return (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647); };

// ---------- corteza: provisional pintada en un lienzo; si existe tex/corteza.png, se usa esa
function cortezaProvisional() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), rnd = azar(5);
  x.fillStyle = '#3a2226'; x.fillRect(0, 0, 512, 512);
  const tonos = ['#b4603a', '#9a4f36', '#c5743f', '#85464a', '#a85a44', '#77424e'];
  const COLS = 5, ancho = 512 / COLS;
  for (let i = 0; i < COLS; i++) {
    let y = rnd(0, 180);
    const fin = y + 512;
    while (y < fin - 20) {
      const h = Math.min(fin - y, rnd(110, 230)), x0 = i * ancho + rnd(2, 9), x1 = (i + 1) * ancho - rnd(2, 9);
      const forma = [[x0 + rnd(4, 22), y + 7], [x1 - rnd(2, 18), y + rnd(8, 26)], [x1 + rnd(-6, 3), y + h * 0.55], [x1 - rnd(8, 30), y + h - 6], [x0 + rnd(6, 24), y + h - rnd(8, 24)], [x0 + rnd(-2, 8), y + h * 0.45]];
      const tono = tonos[Math.floor(rnd(0, tonos.length))], trazos = Array.from({ length: 16 }, () => [rnd(x0, x1 - 14), rnd(y, y + h - 40), rnd(6, 18), rnd(24, 70), rnd(0, 1)]);
      for (const dy of [0, -512]) {      // se repite arriba/abajo sin costura
        x.save(); x.beginPath(); forma.forEach(([px, py], k) => (k ? x.lineTo(px, py + dy) : x.moveTo(px, py + dy))); x.closePath();
        x.fillStyle = tono; x.fill(); x.clip();
        for (const [px, py, w, l, t] of trazos) { x.fillStyle = t > 0.55 ? 'rgba(255,190,130,0.20)' : 'rgba(60,30,60,0.20)'; x.fillRect(px, py + dy, w, l); }
        x.strokeStyle = 'rgba(255,200,150,0.55)'; x.lineWidth = 7; x.beginPath(); x.moveTo(forma[0][0], forma[0][1] + dy); x.lineTo(forma[5][0], forma[5][1] + dy); x.lineTo(forma[4][0], forma[4][1] + dy); x.stroke();
        x.restore();
      }
      y += h;
    }
  }
  return new THREE.CanvasTexture(c);
}
const ajustar = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const uCorteza = { value: ajustar(cortezaProvisional()) };
new THREE.TextureLoader().load('../visor-assets/tex/corteza.png', (t) => { uCorteza.value = ajustar(t); }, undefined, () => {});

// ---------- pinceladas de agujas: TRES abanicos distintos en una tira (se dibujan una vez)
function lienzoAgujas() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 128;
  const x = c.getContext('2d');
  x.lineCap = 'round';
  [[23, 1.0, 0], [57, 1.5, -0.25], [91, 0.7, 0.3]].forEach(([semilla, abre, caida], n) => {
    const rnd = azar(semilla), x0 = n * 256;
    x.save(); x.beginPath(); x.rect(x0, 0, 256, 128); x.clip();
    for (let i = 0; i < 120; i++) {
      const bx = 128 + rnd(-52, 52), by = rnd(74, 112), a = -Math.PI / 2 + caida + (bx - 128) / 62 * abre + rnd(-0.45, 0.45), l = rnd(30, 76);
      const v = Math.floor(rnd(130, 255));
      x.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; x.lineWidth = rnd(2.5, 7);
      x.beginPath(); x.moveTo(x0 + bx, by); x.lineTo(x0 + bx + Math.cos(a) * l * 1.2, by + Math.sin(a) * l); x.stroke();
    }
    x.fillStyle = 'rgb(140,140,140)'; x.beginPath(); x.ellipse(x0 + 128, 92, 52, 18, 0, 0, 7); x.fill();
    x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  return t;
}
const uAgujas = { value: lienzoAgujas() };

// ---------- materiales
// madera (como en el vídeo): placas naranjas y gris malva, grietas ciruela, oscuro abajo y bajo la copa, algo de musgo al pie;
// lado al sol naranja, lado en sombra azul violeta y un filo de luz pálido
export const madera = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
madera.onBeforeCompile = (sh) => {
  sh.uniforms.uCorteza = uCorteza;
  conViento(sh);
  sh.vertexShader = 'attribute vec2 aUv; attribute float aCorte;\nvarying vec2 vC; varying float vCorte, vAlto;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vC = aUv; vCorte = aCorte; vAlto = position.y;');
  sh.fragmentShader = `uniform sampler2D uCorteza;
varying vec2 vC; varying float vCorte, vAlto;
float azarC(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
float ruidoC(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azarC(i), azarC(i + vec2(1.0, 0.0)), f.x), mix(azarC(i + vec2(0.0, 1.0)), azarC(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  if (vCorte < 0.5) {      // corteza
    vec3 k = texture2D(uCorteza, vC).rgb;
    float luz = dot(k, vec3(0.3, 0.6, 0.1));
    vec3 placa = mix(vec3(luz), k, 0.8) * vec3(0.86, 0.95, 0.9);
    float n1 = ruidoC(vC * vec2(7.0, 3.0)), n2 = ruidoC(vC * vec2(5.0, 2.2) + 19.0);
    placa = mix(placa, luz * vec3(0.95, 0.80, 1.05), smoothstep(0.48, 0.70, n1) * 0.85);      // placas gris malva
    placa = mix(placa, placa * vec3(1.35, 1.35, 0.75), smoothstep(0.55, 0.78, n2) * 0.8);      // placas naranja claro
    placa = mix(placa, vec3(0.045, 0.016, 0.035), (1.0 - smoothstep(0.05, 0.17, luz)) * 0.75);      // grietas
    float musgo = smoothstep(0.55, 0.75, ruidoC(vC * vec2(11.0, 9.0) + 3.0)) * (1.0 - smoothstep(0.4, 2.2, vAlto));
    placa = mix(placa, vec3(0.075, 0.11, 0.028), musgo * 0.8);
    diffuseColor.rgb *= placa;
  } else if (vCorte < 1.5) {      // corte limpio: madera clara con anillos
    float anillo = step(0.5, fract(length(vC) * 3.2)); diffuseColor.rgb *= vec3(0.50, 0.27, 0.13) * (0.8 + 0.3 * anillo);
  } else if (vCorte < 2.5) {      // ramita fina: lisa, salmón anaranjado
    diffuseColor.rgb *= vec3(0.30, 0.105, 0.052) * (0.8 + 0.45 * ruidoC(vC * vec2(3.0, 6.0)));
  }
  // (3 = piedra, setas...: se queda con el color de sus vértices)
  diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.2, 1.8, vAlto)) * mix(1.0, 0.78, smoothstep(11.0, 17.0, vAlto));      // oscuro al pie y bajo la copa`)
    .replace('#include <lights_fragment_begin>', `
  float sol = 0.0;
  #if NUM_DIR_LIGHTS > 0
    sol = dot(normal, directionalLights[0].direction);
  #endif
  float alSol = smoothstep(-0.3, 0.65, sol), gris = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  vec3 enSombra = mix(vec3(gris), diffuseColor.rgb, 0.44) * vec3(0.84, 0.96, 1.36);
  diffuseColor.rgb = mix(enSombra, diffuseColor.rgb * vec3(1.38, 1.12, 0.80), alSol);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.18, 0.22, 0.42) * (1.0 - alSol);
  float filo = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6);
  totalEmissiveRadiance += filo * mix(vec3(0.015, 0.03, 0.09), vec3(0.48, 0.27, 0.10), smoothstep(-0.05, 0.55, sol));
  #include <lights_fragment_begin>`);
};
madera.customProgramCacheKey = () => 'pino_madera';
export const sombraMadera = new THREE.MeshDepthMaterial();
sombraMadera.onBeforeCompile = conViento;
sombraMadera.customProgramCacheKey = () => 'sombra_pino_madera';

// agujas: tres pinceles; puntas amarillas al sol y sombra azulada
const DENTRO = 'vUvH.x < 0.0 || vUvH.x > 1.0 || vUvH.y < 0.0 || vUvH.y > 1.0';
const PINCEL = 'texture2D(uAgujas, vec2((vUvH.x + vT.z) / 3.0, vUvH.y))';
const enCamara = (sh) => {
  sh.uniforms.uAgujas = uAgujas;
  conViento(sh);
  sh.vertexShader = 'attribute vec2 aEsq, aUv; attribute vec3 aTono;\nvarying vec2 vUvH; varying vec3 vT;\n' + sh.vertexShader
    .replace('#include <project_vertex>', '#include <project_vertex>\n  float temblor = 0.06 * uViento * sin(uT * 3.1 + position.x * 2.1 + position.z * 1.7);\n  mvPosition.xy += mat2(cos(temblor), sin(temblor), -sin(temblor), cos(temblor)) * aEsq * length(modelMatrix[0].xyz)\n  #ifdef USE_INSTANCING\n    * length(instanceMatrix[0].xyz)\n  #endif\n  ;\n  gl_Position = projectionMatrix * mvPosition;\n  vUvH = aUv; vT = aTono;');
};
export const agujas = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
agujas.shadowSide = THREE.DoubleSide;
agujas.onBeforeCompile = (sh) => {
  enCamara(sh);
  Object.assign(sh.uniforms, coloresCopa);
  sh.fragmentShader = 'uniform vec3 uLuz, uMedio, uSombra; uniform float uNieve; uniform sampler2D uAgujas;\nvarying vec2 vUvH; varying vec3 vT;\n' + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  vec4 trazo = ` + PINCEL + `;
  if (` + DENTRO + ` || trazo.a < 0.45) discard;
  float t = clamp(vT.x + (vUvH.y - 0.5) * 0.55, 0.0, 1.0);
  diffuseColor.rgb = t < 0.5 ? mix(uSombra, uMedio, t * 2.0) : mix(uMedio, uLuz, t * 2.0 - 1.0);
  diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.78) * vec3(1.45, 0.92, 1.0);
  diffuseColor.rgb *= vT.y * (0.6 + 0.55 * trazo.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), uNieve * smoothstep(0.55, 0.9, vUvH.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.03, uNieve);`)
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
    .replace('#include <lights_fragment_begin>', `
  float sol = 0.0;
  #if NUM_DIR_LIGHTS > 0
    sol = dot(normal, directionalLights[0].direction);
  #endif
  float alSol = smoothstep(-0.55, 0.6, sol + (vT.x - 0.55) * 0.9), puntas = smoothstep(0.12, 0.75, vUvH.y);
  vec3 calido = mix(diffuseColor.rgb * vec3(1.3, 1.1, 0.8), vec3(0.95, 0.52, 0.0) * (0.6 + 0.55 * trazo.r), puntas * smoothstep(0.2, 0.75, vT.x) * 0.95 * (1.0 - uNieve));
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.55, 0.68, 1.35), calido, alSol);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.14, 0.34) * (1.0 - alSol);
  totalEmissiveRadiance += vec3(0.20, 0.13, 0.0) * alSol * puntas * smoothstep(0.45, 0.95, vT.x) * (1.0 - uNieve);      // las puntas de arriba, amarillas de verdad
  #include <lights_fragment_begin>`);
};
agujas.customProgramCacheKey = () => 'pino_agujas';
export const sombra = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
sombra.onBeforeCompile = (sh) => {
  enCamara(sh);
  sh.fragmentShader = 'uniform sampler2D uAgujas;\nvarying vec2 vUvH; varying vec3 vT;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (' + DENTRO + ' || ' + PINCEL + '.a < 0.45) discard;');
};
sombra.customProgramCacheKey = () => 'sombra_pino_agujas';

export function pinoPintado({ semilla = 31 } = {}) {
  const rnd = azar(semilla);
  const pos = [], nor = [], col = [], uv = [], corte = [], idx = [];
  const vivo = new THREE.Color(1, 1, 1), seco = new THREE.Color(0.9, 0.86, 0.9), pie = new THREE.Color(0.7, 0.62, 0.66);
  const vert = (p, n, c, u, v, k) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); uv.push(u, v); corte.push(k); return pos.length / 3 - 1; };
  // tubo a lo largo de unos puntos; 'tapa' = acaba en corte limpio de madera clara
  function tubo(puntos, radios, lados, color, { tapa = false, ondas = 0, tipo = 0, union = false } = {}) {
    const vueltas = Math.max(1, Math.round(2 * Math.PI * radios[0] / 4.6));
    let antes = null, largo = rnd(0, 1) * 4.6, x = null, ultimo = null, eje = null;
    puntos.forEach((p, i) => {
      if (i) largo += p.distanceTo(puntos[i - 1]);
      const u = puntos[Math.min(i + 1, puntos.length - 1)].clone().sub(puntos[Math.max(i - 1, 0)]).normalize();
      x = x ? x.addScaledVector(u, -x.dot(u)).normalize() : u.clone().cross(Math.abs(u.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0)).normalize();
      const z = u.clone().cross(x), base = color === vivo ? pie.clone().lerp(vivo, THREE.MathUtils.smoothstep(p.y, 0, 3)) : color;
      const anillo = Array.from({ length: lados + 1 }, (_, k) => {      // el último repite el primero, para que la textura cierre
        const a = (k % lados) * 2 * Math.PI / lados;
        const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
        const R = radios[i] * (1 + ondas * Math.sin(a * 4 + i * 1.7));
        return vert(p.clone().addScaledVector(n, R), n, union && !i ? base.clone().multiplyScalar(0.55) : base, k / lados * vueltas, largo / 4.6, tipo);
      });
      if (antes) for (let k = 0; k < lados; k++) idx.push(antes[k], antes[k + 1], anillo[k + 1], antes[k], anillo[k + 1], anillo[k]);
      antes = anillo; ultimo = p; eje = u;
    });
    if (tapa) {
      const R = radios[radios.length - 1], z = eje.clone().cross(x);
      const borde = Array.from({ length: lados }, (_, k) => { const a = k * 2 * Math.PI / lados, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); return vert(ultimo.clone().addScaledVector(n, R), eje, vivo, Math.cos(a), Math.sin(a), 1); });
      const centro = vert(ultimo.clone().addScaledVector(eje, R * 0.25), eje, vivo, 0, 0, 1);
      for (let k = 0; k < lados; k++) idx.push(borde[k], borde[(k + 1) % lados], centro);
    }
  }
  // TRONCO: inclinado y con una curva suave
  const TRONCO = [[0.18, 2.2, 0.03], [0.62, 5, 0.1], [1.05, 8.5, 0.05], [1.2, 12, -0.15], [1.0, 15.5, -0.2], [1.05, 18.5, 0], [1.3, ALTO - 1.2, 0.1]].map((p) => V(...p));
  const RADIOS = [0.98, 0.86, 0.74, 0.6, 0.45, 0.28, 0.1];
  // TRONCO Y BASE en una sola piel: hacia el suelo se va abriendo en contrafuertes que son las raíces (nada pegado encima)
  {
    const LADOS = 20, VUELTAS = 2, RAICES = [0.25, 1.5, 2.7, 3.95, 5.15].map((a) => [a + rnd(-0.15, 0.15), rnd(0.8, 1.2)]);
    // [altura, radio del tronco, cuánto sobresale la raíz, apertura general]
    const perfil = [[-0.45, 1.05, 2.0, 0.22], [0.0, 1.05, 1.55, 0.2], [0.35, 1.04, 0.98, 0.16], [0.85, 1.03, 0.52, 0.11], [1.5, 1.01, 0.22, 0.05], ...TRONCO.map((p, i) => [p.y, RADIOS[i], i ? 0 : 0.05, 0])];
    const centro = (y) => { if (y <= TRONCO[0].y) { const f = THREE.MathUtils.clamp((y + 0.3) / (TRONCO[0].y + 0.3), 0, 1); return V(TRONCO[0].x * f * f, y, TRONCO[0].z * f); } return TRONCO.find((p) => Math.abs(p.y - y) < 1e-6).clone(); };
    const anillos = perfil.map(([y, r, raiz, abre]) => Array.from({ length: LADOS }, (_, k) => {
      const a = k * 2 * Math.PI / LADOS;
      let lob = 0;
      for (const [ang, fuerza] of RAICES) { const d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); lob = Math.max(lob, Math.exp(-d * d * 11) * fuerza); }
      const R = r * (1 + abre + 0.05 * Math.sin(a * 3 + y * 0.7)) + lob * raiz;
      return centro(y).add(V(Math.cos(a) * R, 0, Math.sin(a) * R));
    }));
    let largo = 0, antes = null;
    anillos.forEach((anillo, i) => {
      if (i) largo += perfil[i][0] - perfil[i - 1][0];
      const y = perfil[i][0], tinte = pie.clone().lerp(vivo, THREE.MathUtils.smoothstep(y, 0, 3.2));
      const fila = Array.from({ length: LADOS + 1 }, (_, k) => {
        const j = k % LADOS, p = anillo[j];
        const alrededor = anillo[(j + 1) % LADOS].clone().sub(anillo[(j + LADOS - 1) % LADOS]);
        const arriba = anillos[Math.min(i + 1, anillos.length - 1)][j].clone().sub(anillos[Math.max(i - 1, 0)][j]);
        const n = arriba.cross(alrededor).normalize();
        // el pliegue entre dos raíces queda en sombra
        const media = (anillo[(j + 1) % LADOS].distanceTo(centro(y)) + anillo[(j + LADOS - 1) % LADOS].distanceTo(centro(y))) / 2;
        const hondo = THREE.MathUtils.clamp((media - p.distanceTo(centro(y))) * 1.6, 0, 0.35);
        return vert(p, n, tinte.clone().multiplyScalar(1 - hondo), k / LADOS * VUELTAS, largo / 4.6, 0);
      });
      if (antes) for (let k = 0; k < LADOS; k++) idx.push(antes[k], fila[k + 1], antes[k + 1], antes[k], fila[k], fila[k + 1]);
      antes = fila;
    });
  }
  const solido = pos.length / 3;      // hasta aquí, tronco y base: es lo que choca (colision.js)
  const en = (y) => { let i = 1; while (i < TRONCO.length - 1 && TRONCO[i].y < y) i++; const a = TRONCO[i - 1], b = TRONCO[i], f = (y - a.y) / (b.y - a.y); return [a.clone().lerp(b, f), THREE.MathUtils.lerp(RADIOS[i - 1], RADIOS[i], f)]; };
  const fuera = (a) => V(Math.cos(a), 0, Math.sin(a));
  const hacia = (p, d, l) => p.clone().addScaledVector(d, l);
  // MUÑONES de ramas cortadas: con cuello donde salen y el corte claro
  [[2.4, 3.3, 0.55], [2.9, 0.6, 1.15], [4.4, 3.6, 1.35], [6.3, 5.3, 0.9], [8.2, 1.9, 0.9]].forEach(([y, a, l]) => {
    const [o, r] = en(y), d = fuera(a).add(V(0, rnd(0.25, 0.6), 0)).normalize(), p = hacia(o, d, r * 0.6);
    tubo([p, hacia(p, d, r * 0.55), hacia(p, d, l * 0.7), hacia(p, d, l)], [r * 0.62, r * 0.4, r * 0.3, r * 0.27], y > 4 ? 5 : 7, vivo, { tapa: true, union: true });
  });
  // una ramita fina: tres puntos quebrados (devuelve la punta)
  const ramita = (p, d, l, grosor, poco = false) => {
    const codo = hacia(p, d, l * 0.55).add(V(rnd(-0.25, 0.25), rnd(-0.1, 0.35), rnd(-0.25, 0.25)));
    const fin = hacia(p, d, l).add(V(rnd(-0.3, 0.3), rnd(0.2, 0.75), rnd(-0.3, 0.3)));
    tubo(poco ? [p, fin] : [p, codo, fin], poco ? [grosor, 0.025] : [grosor, grosor * 0.6, 0.025], 3, vivo, { tipo: 2 });
    return [poco ? p.clone().lerp(fin, 0.55) : codo, fin];
  };
  const matas = [];
  // RAMAS SECAS bajas: retorcidas, con horquillas y puntas
  [[3.7, 4.9, 2.4], [5.1, 2.2, 3.7], [6.0, 0.3, 2.6], [7.0, 4.3, 3.3], [8.6, 3.0, 2.2], [9.8, 0.1, 3.8], [10.7, 3.1, 4.0], [12.8, 5.4, 2.8]].forEach(([y, a, l], n) => {
    const [o, r] = en(y), d = fuera(a), lado = fuera(a + Math.PI / 2);
    const p0 = hacia(o, d, r * 0.55);
    const p1 = hacia(o, d, l * 0.34).add(hacia(V(0, 0, 0), lado, rnd(-0.55, 0.55))).add(V(0, rnd(-0.15, 0.2), 0));
    const p2 = hacia(o, d, l * 0.66).add(hacia(V(0, 0, 0), lado, rnd(-0.55, 0.55))).add(V(0, l * rnd(0.06, 0.22), 0));
    const p3 = hacia(o, d, l * 0.9).add(hacia(V(0, 0, 0), lado, rnd(-0.3, 0.3))).add(V(0, l * rnd(0.2, 0.34), 0));
    const arriba = y > 8;
    tubo([p0, p1, p2], [r * 0.42, r * 0.26, r * 0.16], arriba ? 4 : 5, seco, { union: true });
    tubo([p2, p3, p3.clone().add(V(-d.x * 0.25, 0.6, -d.z * 0.25))], [r * 0.16, r * 0.09, 0.025], 3, vivo, { tipo: 2 });
    const [codo] = ramita(p1, hacia(d, lado, n % 2 ? 1.1 : -1.1).normalize(), l * 0.42, r * 0.17, arriba);
    ramita(codo, hacia(d, lado, n % 2 ? -0.3 : 0.3).add(V(0, 0.8, 0)).normalize(), l * 0.2, r * 0.09, arriba);
    ramita(p2, hacia(d, lado, n % 2 ? -1.0 : 1.0).normalize(), l * 0.34, r * 0.13, arriba);
    if (n === 2 || n === 4) matas.push([p3.clone().add(V(0, 0.35, 0)), 0.85]);      // un par de matitas muy abajo
  });
  // RAMAS VIVAS: con brazos a los lados y matas sueltas, para que se vean las ramas entre ellas
  [[7.8, 1.0, 4.6], [9.4, 4.0, 4.9], [11.6, 1.2, 5.0], [13.4, 3.9, 4.6], [14.6, 6.0, 4.4], [15.8, 2.4, 4.0], [17.2, 0.3, 3.4], [18.4, 4.5, 3.0], [19.4, 1.7, 2.3]].forEach(([y, a, l]) => {
    const [o, r] = en(y), d = fuera(a), lado = fuera(a + Math.PI / 2);
    const codo = hacia(o, d, l * 0.55).add(V(0, l * -0.02, 0)), fin = hacia(o, d, l).add(V(0, l * 0.2, 0));
    tubo([hacia(o, d, r * 0.5), codo, fin], [r * 0.4, r * 0.22, 0.06], y > 11 ? 3 : 5, vivo, { union: true });
    matas.push([fin.clone().add(V(0, 0.25, 0)), 1.25 + l * 0.08]);
    for (const [desde, giro] of [[codo, 1], [codo.clone().lerp(fin, 0.45), -1]]) {
      const [, punta] = ramita(desde, hacia(d, lado, giro * rnd(0.8, 1.3)).normalize(), l * 0.34, r * 0.16, y > 11);
      if (y > 9 || giro > 0) matas.push([punta.clone().add(V(0, 0.2, 0)), 0.9 + l * 0.08]);
    }
  });
  matas.push([V(1.3, ALTO - 0.7, 0.1), 1.6], [V(0.7, ALTO - 2.4, 0.7), 1.3], [V(1.8, ALTO - 2.6, -0.6), 1.2]);

  // MATAS: pinceladas de agujas en un disco achatado, siempre de cara a la cámara
  const hp = [], hn = [], esq = [], huv = [], tono = [], hi = [];
  for (const [c, R] of matas) {
    const alta = c.y > 13, N = Math.round(R * (alta ? 4.4 : 6));
    const eje = V(c.y < ALTO - 1 ? en(Math.min(c.y, ALTO - 1.3))[0].x : 1.3, c.y, 0), radial = c.clone().sub(eje).setY(0).normalize();
    for (let k = 0; k < N; k++) {
      const a = k * 2.39996 + rnd(0, 0.8), q = Math.sqrt((k + 0.5) / N), alto = rnd(-0.28, 0.45);
      const p = c.clone().add(V(Math.cos(a) * q * R, alto * R * 0.55, Math.sin(a) * q * R));
      const n = V(Math.cos(a) * q * 0.5, 0.3 + alto, Math.sin(a) * q * 0.5).add(radial).normalize();      // la mata y su lado del árbol
      const ancho = rnd(1.0, 1.35) * R * (alta ? 0.63 : 0.54), giro = rnd(-0.35, 0.35) + Math.cos(a) * -0.18, cs = Math.cos(giro), sn = Math.sin(giro);
      const t = 0.48 + alto * 0.7 + (c.y - 15) / 30, brillo = rnd(0.85, 1.15), pincel = Math.floor(rnd(0, 2.999)), base = hp.length / 3;
      for (const [x, z] of [[-1.9, -0.55], [1.9, -0.55], [0, 1.25]]) {
        hp.push(p.x, p.y, p.z); hn.push(n.x, n.y, n.z); esq.push((x * cs - z * sn) * ancho, (x * sn + z * cs) * ancho); huv.push((x + 1) / 2, (z + 0.55) / 1.1); tono.push(t, brillo, pincel);
      }
      hi.push(base, base + 1, base + 2);
    }
  }

  const atr = (g, nombre, datos, k) => g.setAttribute(nombre, new THREE.Float32BufferAttribute(datos, k));
  const g = new THREE.BufferGeometry();
  atr(g, 'position', pos, 3); atr(g, 'normal', nor, 3); atr(g, 'color', col, 3); atr(g, 'aUv', uv, 2); atr(g, 'aCorte', corte, 1); g.setIndex(idx);
  pesoViento(g, (y) => en(y)[0], (y) => en(y)[1]);
  const tronco = new THREE.Mesh(g, madera);
  tronco.castShadow = tronco.receiveShadow = true; tronco.customDepthMaterial = sombraMadera; tronco.userData.mapa = null;
  const h = new THREE.BufferGeometry();
  atr(h, 'position', hp, 3); atr(h, 'normal', hn, 3); atr(h, 'aEsq', esq, 2); atr(h, 'aUv', huv, 2); atr(h, 'aTono', tono, 3);
  h.setIndex(hi); h.computeBoundingSphere(); h.boundingSphere.radius += 4;
  pesoViento(h, (y) => en(y)[0], (y) => en(y)[1]);
  const copa = new THREE.Mesh(h, agujas);
  copa.castShadow = true; copa.customDepthMaterial = sombra; copa.userData.mapa = null;
  const arbol = new THREE.Group(); arbol.add(tronco, copa);
  arbol.userData = { sitio: { x: -1, z: -10, giro: 0 }, vista: { dist: 46, alto: 10 }, cocheEn: { x: 4.5, z: -6, giro: -2.3 },
    perfil: { solido, alto: ALTO, matas, eje: (y) => en(y)[0], radio: (y) => en(y)[1] } };
  return arbol;
}

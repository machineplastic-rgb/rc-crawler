// ARCO DE SALIDA / LLEGADA (según la imagen de el autor): dos postes de madera teñida de rojo sobre tacos y un tablero a cuadros,
// envejecidos por la intemperie. El desgaste (desconchones, veta, mugre, musgo, óxido y cantos gastados) lo calcula la tarjeta
// gráfica con ruido y bordes difuminados: sin texturas y sin triángulos de más.
// ESCALA = tamaño general. Con 1,4: unos 9,9 m de alto y hueco de unos 8,5 x 6,4 m (el coche, a 1:8, mide 2,4 de alto).
import * as THREE from 'three';
import { taller, acabar } from './torre.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ESCALA = 1.4;
const ROJO = 0xb0503d, TESTA = 0x9d8470, TACO = 0xa9825a, BLANCO = 0xd6ccb6, NEGRO = 0x494340, OXIDO = 0x7d4a2c;
const MADERA = 0x9a8772, MUGRE = 0x5d4a38, MUSGO = 0x6f7346;
// medidas del diseño (antes de escalar), que también usa el desgaste
const X = 3.4, ALTO = 7.1, Y = 4.7, LADO = 0.5, COLUMNAS = 16, ANCHO = COLUMNAS * LADO, Z = 0.13, HUECO = 0.022;
const CLAVOS = [-X - 0.42, -X + 0.42, X - 0.42, X + 0.42];
const n = (v) => v.toFixed(4);
const color = (hex) => { const c = new THREE.Color(hex); return `vec3(${n(c.r)}, ${n(c.g)}, ${n(c.b)})`; };

const RUIDO = `
varying float vD; varying vec3 vP;
float azar(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruido(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z);
}
const mat3 GIRO = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);      // cada capa girada: sin cuadraditos
float grumos(vec3 p) { return ruido(p) * 0.62 + ruido(GIRO * p * 2.3 + 7.3) * 0.28 + ruido(GIRO * GIRO * p * 4.9 + 3.1) * 0.10; }
`;

// vD: 1 = poste pintado, 2 = tablero pintado, 3 = taco
const DESGASTE = `
if (vD > 0.5) {
  vec3 p = vP, madera = ${color(MADERA)}, mugre = ${color(MUGRE)};
  float grano = ruido(GIRO * p * 14.0);      // grano fino que deshace los bordes
  diffuseColor.rgb *= 0.82 + 0.36 * ruido(p * 0.85 + 11.0);      // pintura desteñida a corros
  if (vD < 1.5) {      // POSTE: la veta corre hacia arriba
    float salta = smoothstep(0.50, 0.76, grumos(p * vec3(4.2, 1.25, 4.2)) + (grano - 0.5) * 0.12);
    diffuseColor.rgb = mix(diffuseColor.rgb, madera * (0.8 + 0.4 * ruido(p * vec3(18.0, 1.5, 18.0))), salta * 0.92);
    float medio = p.y < 3.13 ? 0.405 : 0.3;
    float canto = smoothstep(medio - 0.15, medio - 0.01, min(abs(abs(p.x) - ${n(X)}), abs(p.z)));      // cantos gastados
    diffuseColor.rgb = mix(diffuseColor.rgb, madera * 1.12, canto * smoothstep(0.3, 0.75, grumos(p * vec3(3.0, 1.7, 3.0) + 5.0)) * 0.85);
    diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.56, 0.82, ruido(p * vec3(15.0, 0.9, 15.0)));      // rajas y veta oscura
  } else if (vD < 2.5) {      // TABLERO: la veta corre a lo largo
    float salta = smoothstep(0.50, 0.78, grumos(p * vec3(1.5, 3.4, 3.4)) + (grano - 0.5) * 0.12);
    diffuseColor.rgb = mix(diffuseColor.rgb, madera * (0.8 + 0.4 * ruido(p * vec3(1.5, 22.0, 22.0))), salta * 0.9);
    diffuseColor.rgb *= 1.0 - 0.26 * smoothstep(0.58, 0.84, ruido(p * vec3(1.1, 17.0, 17.0)));
    float v = mod(p.y - ${n(Y)}, ${n(LADO)});
    float orilla = 1.0 - smoothstep(0.0, 0.13, min(v, ${n(LADO)} - v) + (ruido(p * 6.0) - 0.5) * 0.1);      // suciedad en las juntas
    diffuseColor.rgb = mix(diffuseColor.rgb, mugre, orilla * 0.55);
    float cae = 0.0, torcido = (ruido(p * vec3(4.0, 9.0, 4.0)) - 0.5) * 0.09;
    ${CLAVOS.map((x) => `cae = max(cae, 1.0 - smoothstep(0.015, 0.085, abs(p.x - (${n(x)}) + torcido)));`).join('\n    ')}
    diffuseColor.rgb = mix(diffuseColor.rgb, ${color(OXIDO)}, cae * smoothstep(0.0, 0.26, v) * (1.0 - smoothstep(0.27, 0.31, v)) * 0.8);
  }
  // barro que sube desde el suelo y musgo en el pie
  float alto = p.y + (grumos(p * 2.6) - 0.5) * 1.7;
  diffuseColor.rgb = mix(diffuseColor.rgb, mugre, (1.0 - smoothstep(0.35, 1.75, alto)) * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${color(MUSGO)}, (1.0 - smoothstep(0.1, 0.75, alto)) * smoothstep(0.48, 0.68, ruido(p * 3.3 + 2.0)));
}
`;

export function arco() {
  const { pos, col, redondeo, rnd, cara, tono, viga } = taller();
  const tipos = [];      // [desde, hasta, tipo de desgaste] en vértices
  const marcado = (tipo, hacer) => { const desde = pos.length / 3; hacer(); tipos.push([desde, pos.length / 3, tipo]); };

  // --- postes: la parte baja más gruesa, con el hombro en chaflán, metidos en un taco ---
  for (const x of [-X, X]) {
    marcado(3, () => viga(V(x, -0.15, 0), V(x, 1.05, 0), 1.3, TACO, 1.1));
    marcado(1, () => {
      viga(V(x, 1.0, 0), V(x, 3.0, 0), 0.82, ROJO, 0.8, TESTA);
      viga(V(x, 3.0, 0), V(x, 3.26, 0), 0.8, ROJO, 0.62, TESTA);      // chaflán
      viga(V(x, 3.26, 0), V(x, ALTO, 0), 0.62, ROJO, 0.58, TESTA);
    });
  }

  // --- tablero: tres tablas con su hueco, cada una un poco movida, con los cuadros pintados ---
  for (let r = 0; r < 3; r++) {
    const izq = -ANCHO / 2 - rnd(-0.06, 0.12), der = ANCHO / 2 + rnd(-0.06, 0.12), ya = rnd(-0.025, 0.025), yb = rnd(-0.045, 0.02);
    const abajo = (x) => Y + r * LADO + HUECO / 2 + ya + (yb - ya) * (x - izq) / (der - izq), arriba = (x) => abajo(x) + LADO - HUECO;
    const cortes = [izq, ...Array.from({ length: COLUMNAS - 1 }, (_, k) => -ANCHO / 2 + (k + 1) * LADO), der];
    marcado(2, () => {
      for (const z of [Z, -Z]) for (let k = 0; k < COLUMNAS; k++) {
        const x0 = cortes[k], x1 = cortes[k + 1], vs = [V(x0, abajo(x0), z), V(x1, abajo(x1), z), V(x1, arriba(x1), z), V(x0, arriba(x0), z)];
        cara(z > 0 ? vs : vs.reverse(), tono((k + r) % 2 ? BLANCO : NEGRO, 0.1));
      }
      cara([V(izq, arriba(izq), Z), V(der, arriba(der), Z), V(der, arriba(der), -Z), V(izq, arriba(izq), -Z)], tono(0xa8957d, 0.1));
      cara([V(izq, abajo(izq), -Z), V(der, abajo(der), -Z), V(der, abajo(der), Z), V(izq, abajo(izq), Z)], tono(0x86715c, 0.1));
      for (const [x, l] of [[izq, -1], [der, 1]]) { const vs = [V(x, abajo(x), Z), V(x, abajo(x), -Z), V(x, arriba(x), -Z), V(x, arriba(x), Z)]; cara(l > 0 ? vs : vs.reverse(), tono(MADERA, 0.1)); }
    });
    // clavos oxidados (el chorretón lo pinta el desgaste)
    for (const s of [1, -1]) for (const x of CLAVOS) {
      const y = abajo(x) + LADO * 0.55;
      cara(Array.from({ length: 5 }, (_, i) => { const a = s * i * 2 * Math.PI / 5; return V(x + Math.cos(a) * 0.055, y + Math.sin(a) * 0.055, s * (Z + 0.022)); }), tono(OXIDO, 0.1));
    }
  }

  for (let i = 0; i < pos.length; i++) pos[i] *= ESCALA;
  const malla = acabar(pos, col, pos.length / 3, redondeo);
  const desgaste = new Float32Array(pos.length / 3);
  for (const [a, b, tipo] of tipos) desgaste.fill(tipo, a, b);
  malla.geometry.setAttribute('aDesgaste', new THREE.BufferAttribute(desgaste, 1));
  const material = malla.material, viento = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    viento(sh, r);
    sh.vertexShader = 'attribute float aDesgaste;\nvarying float vD; varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvD = aDesgaste; vP = position / ${n(ESCALA)};`);
    sh.fragmentShader = RUIDO + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + DESGASTE);
  };
  material.customProgramCacheKey = () => 'arco_desgaste';
  Object.assign(malla.userData, { sitio: { x: -3, z: -5, giro: 0.45 }, vista: { dist: 26, alto: 5 }, coche: { delante: 0.6 } });
  return malla;
}

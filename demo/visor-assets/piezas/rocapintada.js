// ROCA PINTADA (PRUEBA, 14-dic): pocas caras grandes (como tus imágenes), textura pintada de piedra y musgo arriba.
// Dos texturas repetibles para todas las rocas: tex/.../roca.jpg y musgo.jpg. Sin triángulos de colisión propios.
import * as THREE from 'three';
import { textura, SIN_PINTAR } from './pintado.js';

const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const TONOS_ROCA = { calida: [0.40, 0.33, 0.25], malva: [0.30, 0.26, 0.40] };

export function rocaPintada(R = 1.4, achatada = 0.72, semilla = 3, tono = 'calida', musgo = 1, detalle = 4) {
  const g = new THREE.IcosahedronGeometry(1, detalle), p = g.attributes.position;
  // caras grandes: cortar la bola con planos; luego un relieve suave
  const cortes = Array.from({ length: 13 }, (_, i) => {
    const y = azar(semilla + i * 3) * 1.6 - 0.6, a = azar(semilla + i * 3 + 1) * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y));
    return { n: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize(), d: 0.66 + 0.22 * azar(semilla + i * 3 + 2) };
  });
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cortes) { const s = v.dot(c.n) - c.d; if (s > 0) v.addScaledVector(c.n, -s); }
    const k = 1 + 0.12 * (Math.sin(v.x * 4.1 + semilla) * Math.sin(v.y * 3.3 + 1.7) * Math.sin(v.z * 3.7 + semilla * 2));
    v.multiplyScalar(k);
    p.setXYZ(i, v.x * R * 1.12, Math.max(v.y, -0.42) * R * achatada, v.z * R * 0.95);
  }
  g.computeVertexNormals();      // sin índice: cada cara con su normal, a facetas
  const n = g.attributes.normal, col = [], uv = [], base = TONOS_ROCA[tono] || TONOS_ROCA.calida;
  for (let i = 0; i < p.count; i++) {
    const ny = n.getY(i), ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)), cara = azar(Math.floor(i / 3) + semilla);
    const luz = 0.8 + 0.35 * Math.max(0, ny) + 0.12 * cara - 0.22 * Math.max(0, 1 - (p.getY(i) + R * 0.3) / (R * 0.6));      // arriba clara, pie oscuro
    col.push(base[0] * luz, base[1] * luz, base[2] * luz);
    if (Math.abs(ny) > 0.7) uv.push(p.getX(i) / 2.6, p.getZ(i) / 2.6); else if (ax > az) uv.push(p.getZ(i) / 2.6, p.getY(i) / 2.6); else uv.push(p.getX(i) / 2.6, p.getY(i) / 2.6);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (!SIN_PINTAR) {
    const uniforms = { uRoca: { value: textura('roca') }, uMusgo: { value: textura('musgo') }, uCuanto: { value: musgo } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = 'varying vec2 vPiedra; varying vec3 vSitio; varying float vArriba;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiedra = uv; vSitio = position; vArriba = normal.y;');
      sh.fragmentShader = 'uniform sampler2D uRoca, uMusgo; uniform float uCuanto;\nvarying vec2 vPiedra; varying vec3 vSitio; varying float vArriba;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= texture2D(uRoca, vPiedra).rgb * 2.0;
        {
          vec3 hoja = texture2D(uMusgo, vSitio.xz * 0.55).rgb;
          float borde = texture2D(uRoca, vSitio.xz * 0.23).r;      // el filo del musgo, roto
          float m = smoothstep(0.80, 0.88, vArriba + (borde - 0.7) * 0.55 + (hoja.g - 0.25) * 0.5) * uCuanto;
          diffuseColor.rgb = mix(diffuseColor.rgb, hoja, m);
        }`);
    };
    m.customProgramCacheKey = () => 'roca_pintada';
  }
  const malla = new THREE.Mesh(g, m); malla.castShadow = malla.receiveShadow = true; malla.userData.mapa = null;
  malla.position.y = R * achatada * 0.3;
  const o = new THREE.Group(); o.add(malla); return o;
}

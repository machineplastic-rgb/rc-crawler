// RAMPA PINTADA junto a la salida (16-dic, el autor): la joya «Tiza y óxido» con sus líneas de boceto y colisión lisa.
import * as THREE from 'three';
import * as ARTE from '../ASSETS/joyas/tiza-y-oxido-boceto/madera_tiza_y_oxido.js';
import { rampa } from '../ASSETS/joyas/tiza-y-oxido-boceto/rampa.js';
import { lineasBoceto } from '../ASSETS/joyas/tiza-y-oxido-boceto/boceto.js';
import { patchCurvature, curveUniforms } from '../public/js/curvedWorld.js';

const L = 7, W = 3.2, H = 1.5;

// el material pintado, curvado como el resto del mundo sin perder la pintura
function curvar(m) {
  const pinta = m.onBeforeCompile;
  patchCurvature(m);
  const curva = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { pinta.call(m, sh, r); curva(sh, r); };
  m.customProgramCacheKey = () => 'madera-final-curva';
  m.userData.sinCurva = true;
}
function curvarLineas(m) {
  Object.assign(m.uniforms, { uPlayerPos: curveUniforms.uPlayerPos, uCurvature: curveUniforms.uCurvature });
  m.vertexShader = 'uniform vec3 uPlayerPos; uniform float uCurvature;\n' + m.vertexShader.replace('gl_Position = projectionMatrix * mv;',
    'vec2 dd = (modelMatrix * vec4(position, 1.)).xz - uPlayerPos.xz; mv.xyz += (viewMatrix * vec4(0., -dot(dd, dd) * uCurvature, 0., 0.)).xyz; gl_Position = projectionMatrix * mv;');
  m.userData.sinCurva = true;
}

// (x, z) = centro del pie de la rampa; sube en la dirección (fx, fz)
export function crearRampaInicio({ scene, world, RAPIER, hMalla, x, z, fx, fz }) {
  const pieza = rampa(L, W, H, 383), mallas = [], originales = [];
  pieza.traverse((o) => { if (o.isMesh) mallas.push(o); });
  for (const o of mallas) {
    originales.push(o.geometry);
    const { geo, clavos } = ARTE.preparar(o.geometry);
    o.geometry = geo; o.material = ARTE.materialPintado(o.material, { acento: 1, veladura: 1, cal: 1 }); curvar(o.material); o.castShadow = o.receiveShadow = true;
    const c = ARTE.mallaClavos(clavos);
    if (c) { o.add(c); c.traverse((q) => { if (q.isMesh) { patchCurvature(q.material); q.material.userData.sinCurva = true; } }); }
  }
  const lineas = lineasBoceto(originales); curvarLineas(lineas.material); pieza.add(lineas);
  const d = Math.hypot(fx, fz); fx /= d; fz /= d;
  pieza.position.set(x, hMalla(x, z) + 0.07, z); pieza.rotation.y = Math.atan2(-fz, fx); pieza.updateMatrixWorld(true); scene.add(pieza);
  const v = new THREE.Vector3(), puntosHull = pieza.userData.hull.flatMap((p) => v.fromArray(p).applyMatrix4(pieza.matrixWorld).toArray());
  world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(puntosHull)).setFriction(1.2));
  // huella en el suelo (con un margen): ahí no crecen hierba ni plantas
  const pisa = (px, pz) => { const a = (px - x) * fx + (pz - z) * fz, b = -(px - x) * fz + (pz - z) * fx; return a > -1.2 && a < L + 1.2 && Math.abs(b) < W / 2 + 0.7; };
  const puntos = [];
  for (let a = 0; a <= L; a += 1) for (const b of [-W / 2, 0, W / 2]) puntos.push([x + fx * a - fz * b, z + fz * a + fx * b]);
  return { grupo: pieza, pisa, puntos };
}

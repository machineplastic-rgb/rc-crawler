// CÁMARAS DEL JUEGO dentro del visor: mismas distancias, ángulo de visión y curva del horizonte que prueba-mundo/mundo.js.
// El coche se conduce con las flechas o WASD (sin físicas: solo para moverse entre las piezas y ver cómo se ven).
import * as THREE from 'three';
import { patchCurvature, setHorizon, curveUniforms } from '../public/js/curvedWorld.js';
import { crearCamaraDinamica } from '../prueba-mundo/extras.js';

export const CAMARAS = [
  { n: 'Cerca', dinamica: true }, { n: 'Lejos', atras: 9.7, alto: 4.7 }, { n: 'Aérea', atras: 2.3, alto: 6.8 },
  { n: 'Rueda izq.', rig: true, pos: [2.1, 1.1, -0.6], mira: [0.4, -0.2, 1.3], fov: 72 }, { n: 'Rueda dcha.', rig: true, pos: [-2.1, 1.1, -0.6], mira: [-0.4, -0.2, 1.3], fov: 72 },
];
const HORIZONTE = 33, ARRIBA = new THREE.Vector3(0, 1, 0);

// curva el mundo sin perder el shader propio de cada material (hojas, corteza, desgaste...)
const hechos = new WeakSet();
function curvar(m) {
  if (!m || hechos.has(m)) return;
  hechos.add(m);
  const propio = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m), k = clave();
  if (k.startsWith('curv')) return;      // ya venía curvado: del juego ('curved') o de aquí ('curva_'), p. ej. un material compartido que luego se pintó
  patchCurvature(m);
  const curva = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    propio.call(m, sh, r);      // primero lo suyo (las hojas se abren DESPUÉS de proyectar) y luego la curva
    curva(sh, r);
  };
  m.customProgramCacheKey = () => 'curva_' + k;
  m.needsUpdate = true;
}
export const curvarTodo = (raiz) => raiz.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach(curvar); });

export function crearCamaras({ camera, coche, fisicas }) {
  const dinamica = crearCamaraDinamica(), meta = new THREE.Vector3(), mira = new THREE.Vector3(), teclas = new Set(), camPos = new THREE.Vector3(), centro = new THREE.Vector3();
  const C = { modo: -1, nuevo: true, yaw: 0, vel: 0 };
  const medio = () => centro.copy(coche().position).setY(coche().position.y + (coche().children[0]?.position.y || 0));
  const car = { speed: 0, body: { translation: medio, rotation: () => coche().quaternion } };
  const orbita = { yaw: 0, pitch: 0, zoom: 1 };
  addEventListener('keydown', (e) => { if (/^(Arrow|Key[WASD])/.test(e.code) && C.modo >= 0) { teclas.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  function conducir(dt) {
    const f = fisicas?.();
    if (f?.activa) { car.speed = f.car.speed; return; }      // con pinos manda fisicas.js
    const c = coche(), si = (...k) => k.some((x) => teclas.has(x));
    const gas = (si('ArrowUp', 'KeyW') ? 1 : 0) - (si('ArrowDown', 'KeyS') ? 1 : 0), giro = (si('ArrowLeft', 'KeyA') ? 1 : 0) - (si('ArrowRight', 'KeyD') ? 1 : 0);
    C.vel += (gas * 9 - C.vel) * (1 - Math.exp(-(gas ? 2 : 5) * dt));
    c.rotation.y += giro * Math.max(-1, Math.min(1, C.vel / 3)) * 1.4 * dt;
    c.position.x += Math.sin(c.rotation.y) * C.vel * dt; c.position.z += Math.cos(c.rotation.y) * C.vel * dt;
    c.updateMatrixWorld();
    car.speed = C.vel;
  }
  return {
    get activa() { return C.modo >= 0; },
    poner(i) { C.modo = i; C.nuevo = true; C.vel = 0; if (i < 0) { setHorizon(0, 3); if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); } camera.up.set(0, 1, 0); } },
    // coloca la cámara; devuelve false si manda la cámara libre del visor
    update(dt) {
      if (C.modo < 0 || !coche()) return false;
      conducir(dt);
      const m = CAMARAS[C.modo], c = coche(), t = medio();
      let fov = m.fov || 62, ladeo = 0;
      if (m.dinamica) { const d = dinamica(camera, car, dt, C.nuevo, orbita, meta, mira); fov = d.fov; ladeo = d.ladeo; }
      else if (m.rig) { meta.set(...m.pos).applyQuaternion(c.quaternion).add(t); mira.set(...m.mira).applyQuaternion(c.quaternion).add(t); }
      else {
        const dy = Math.atan2(Math.sin(c.rotation.y - C.yaw), Math.cos(c.rotation.y - C.yaw));
        C.yaw = C.nuevo ? c.rotation.y : C.yaw + dy * (1 - Math.exp(-2.6 * dt));
        const dist = Math.hypot(m.atras, m.alto), elev = Math.atan2(m.alto, m.atras);
        meta.set(t.x - Math.sin(C.yaw) * dist * Math.cos(elev), t.y + dist * Math.sin(elev), t.z - Math.cos(C.yaw) * dist * Math.cos(elev));
        mira.set(t.x + Math.sin(C.yaw) * 1.6, t.y + 0.7, t.z + Math.cos(C.yaw) * 1.6);
      }
      if (C.nuevo || m.dinamica) camPos.copy(meta); else camPos.lerp(meta, 1 - Math.exp(-(m.rig ? 14 : 9) * dt));
      C.nuevo = false;
      camera.position.copy(camPos); camera.position.y = Math.max(0.5, camera.position.y);
      camera.lookAt(mira); camera.rotateZ(ladeo);
      if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
      setHorizon(HORIZONTE, Math.max(1, Math.min(12, camera.position.y))); curveUniforms.uPlayerPos.value.copy(camera.position);
      return true;
    },
  };
}

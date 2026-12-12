// EXTRAS PARA PROBAR (5-dic, el autor): colores del coche, neumáticos RC blandos (los NUESTROS, también más grandes), y polvo y humo anime.
// Todo va sobre el FJ40 del juego; no se cambia de modelo. Se elige en el menú ⋮ y se recuerda.
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';
import { SPEC } from '../public/js/crawlerVehicle.js';
import { crearGoma } from './goma.js';
import { crearAtasco } from './patinar.js';
import { carpetUniforms } from '../public/js/world.js';

export const COLORES = [['Amarillo', null], ['Rojo', 0xc22218], ['Azul', 0x1c5cb8], ['Verde', 0x2f7a46]];
// progresión de el autor (5-dic): serie → premio del nivel 1 → premio del nivel 4. [nombre, tamaño]; el índice es la blandura
export const NEUMATICOS = [['de serie (duros)', 1], ['blandos grandes', 1.1], ['blandos muy grandes', 1.19]];

// ---------------------------------------- nube de dibujo: blanca arriba, un tono de sombra abajo, borde limpio (sin degradados)
function texNube() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const bolas = [[64, 66, 34], [38, 74, 24], [92, 72, 25], [48, 46, 22], [82, 44, 24], [64, 88, 24]];
  const pinta = (color, dx, dy, k) => { g.fillStyle = color; for (const [x, y, r] of bolas) { g.beginPath(); g.arc(x + dx, y + dy, r * k, 0, 7); g.fill(); } };
  pinta('#b9b4c4', 0, 0, 1);
  g.globalCompositeOperation = 'source-atop'; pinta('#ffffff', -6, -12, 0.92); g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function crearNubes(scene) {
  const N = 160;
  const mat = patchCurvature(new THREE.MeshBasicMaterial({ map: texNube(), alphaTest: 0.5, fog: false }));
  const malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, N);
  malla.frustumCulled = false;
  const cero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), giro = new THREE.Quaternion(), s = new THREE.Vector3(), eje = new THREE.Vector3(0, 0, 1), col = new THREE.Color();
  const L = Array.from({ length: N }, () => ({ t: 0, dur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), tam: 1, ang: 0 }));
  for (let i = 0; i < N; i++) { malla.setMatrixAt(i, cero); malla.setColorAt(i, col.set(0xffffff)); }
  scene.add(malla);
  let k = 0, reloj = 0;
  const api = {
    L, N,      // 12-dic: expuestas para las líneas de lápiz del polvo (coche-rayas.js)
    soltar(x, y, z, vx, vy, vz, tam, dur, color) {
      mat.color.setScalar(1 - 0.8 * carpetUniforms.uHonda.value);      // en la noche cerrada el polvo no brilla solo
      const i = k++ % N, n = L[i];
      n.p.set(x, y, z); n.v.set(vx, vy, vz); n.tam = tam; n.dur = n.t = dur; n.ang = (Math.random() - 0.5) * 1.2;
      malla.setColorAt(i, col.set(color)); malla.instanceColor.needsUpdate = true;
      if (api.alSoltar) api.alSoltar(i, color, tam);
    },
    paso(dt, camera, noche) {
      mat.color.setScalar(1 - 0.65 * noche);
      reloj += dt; if (reloj < 1 / 14) return;       // se mueven «a tirones», como en el anime
      const d = Math.min(reloj, 0.2); reloj = 0;
      for (let i = 0; i < N; i++) {
        const n = L[i]; if (n.t <= 0) continue;
        n.t -= d; if (n.t <= 0) { malla.setMatrixAt(i, cero); continue; }
        n.v.multiplyScalar(Math.max(0, 1 - 2.2 * d)); n.v.y += 0.5 * d; n.p.addScaledVector(n.v, d);
        const u = 1 - n.t / n.dur, talla = n.tam * (u < 0.35 ? 0.45 + 0.55 * Math.sin(u / 0.35 * Math.PI / 2) : 1 - Math.pow((u - 0.35) / 0.65, 2));   // aparece de golpe y se encoge
        q.copy(camera.quaternion).multiply(giro.setFromAxisAngle(eje, n.ang));
        malla.setMatrixAt(i, m.compose(n.p, q, s.setScalar(Math.max(0.001, talla))));
      }
      malla.instanceMatrix.needsUpdate = true;
      if (api.alPaso) api.alPaso(camera, noche);
    },
  };
  return api;
}

export function crearExtras({ world, scene, car, model, nivelAgua, hMalla, rocas, esSuelo = () => true }) {
  const E = { color: 0, goma: 0, dinamica: false, polvo: false };
  try { Object.assign(E, JSON.parse(localStorage.getItem('rc_mundo_extras'))); } catch (e) {}
  E.color = 2;      // 5-dic, el autor: se empieza siempre con el coche azul
  E.dinamica = E.polvo = true;      // 5-dic, el autor: cámara dinámica y polvo/humo anime fijos
  const guardar = () => { try { localStorage.setItem('rc_mundo_extras', JSON.stringify(E)); } catch (e) {} };
  const radioBase = [...SPEC.radii];

  const pintura = new Set();
  model.root.traverse((o) => { if (o.isMesh && o.material.name === 'mostaza') pintura.add(o.material); });
  for (const m of pintura) m.userData.original = m.color.clone();
  const pintar = () => { const hex = COLORES[E.color][1]; for (const m of pintura) { if (hex === null) m.color.copy(m.userData.original); else m.color.setHex(hex); } };

  // las cuatro ruedas: el pivote es el hijo directo del coche del que cuelga cada neumático
  const pivotes = [];
  model.root.traverse((o) => { const i = o.isMesh ? o.material.userData?.rueda : undefined; if (i === undefined) return; let a = o; while (a.parent && a.parent !== model.root) a = a.parent; pivotes[i] = a; });
  const goma = crearGoma({ world, model, car, radio: radioBase[0] });
  function tallar() {
    const k = NEUMATICOS[E.goma][1];
    car.radios = radioBase.map((r) => r * k);
    for (let i = 0; i < 4; i++) { car.vc.setWheelRadius(i, car.radios[i]); pivotes[i]?.scale.setScalar(k); }
    goma.radio(radioBase[0] * k); car.body.wakeUp();
    model.elevar(0.025 + radioBase[0] * (k - 1) * 0.35);      // 5-dic: carrocería un poco más alta, más cuanto mayor la rueda
  }
  pintar(); tallar();

  const nubes = crearNubes(scene), cuenta = [0, 0, 0, 0, 0];
  const v = new THREE.Vector3(), fw = new THREE.Vector3(), q = new THREE.Quaternion();
  let vAntes = 0, vyAntes = 0;
  const atasco = crearAtasco({ scene, car, nubes, pivotes, hMalla, rocas, nivelAgua, esSuelo });
  function emitir(dt, gas, noche) {
    const t = car.body.translation(), r = car.body.rotation(); q.set(r.x, r.y, r.z, r.w); fw.set(0, 0, 1).applyQuaternion(q);
    const vel = car.speed, rapido = Math.abs(vel), dir = Math.sign(vel) || 1, acel = (rapido - vAntes) / Math.max(dt, 0.001); vAntes = rapido;
    const arranca = Math.abs(gas) > 0.4 && rapido < 3, frena = acel < -5 && rapido > 2;
    const vy = car.body.linvel().y, cae = vyAntes < -3 && vy > -0.8; vyAntes = vy;
    // polvo de las ruedas (las traseras al avanzar, las cuatro al frenar o al caer)
    for (let i = 0; i < 4; i++) {
      if (!car.vc.wheelIsInContact(i) || !esSuelo(i)) continue;      // sobre tablones y troncos no hay polvo
      const c = car.vc.wheelContactPoint(i); if (!c || nivelAgua(c.x, c.z) > c.y) continue;
      const atras = i >= 2;
      if (cae) for (let n = 0; n < 4; n++) nubes.soltar(c.x, c.y + 0.2, c.z, (Math.random() - 0.5) * 5, 0.5 + Math.random(), (Math.random() - 0.5) * 5, 0.55 + Math.random() * 0.35, 0.7, 0xf2ddb0);
      const ritmo = (atras || frena ? 1 : 0.15) * (rapido > 0.8 ? rapido * 1.5 : 0) + (atras && arranca ? 9 : 0) + (frena ? 12 : 0);
      cuenta[i] += ritmo * dt;
      while (cuenta[i] >= 1) {
        cuenta[i] -= 1;
        const lado = (Math.random() - 0.5) * 1.4, tam = 0.26 + Math.random() * 0.24 + Math.min(0.34, rapido * 0.035);
        nubes.soltar(c.x - fw.x * dir * 0.35, c.y + 0.18, c.z - fw.z * dir * 0.35,
          -fw.x * dir * (0.6 + rapido * 0.2) + fw.z * lado, 0.5 + Math.random() * 0.7, -fw.z * dir * (0.6 + rapido * 0.2) - fw.x * lado, tam, 0.5 + Math.random() * 0.4, Math.random() < 0.3 ? 0xfff0cf : 0xf2ddb0);
      }
    }
    // humo del escape: solo al arrancar o acelerar fuerte; parado, nada (5-dic, el autor)
    const fuerte = Math.abs(gas) > 0.6 && acel > 2.5;
    cuenta[4] = arranca || fuerte ? cuenta[4] + (arranca ? 15 : 8) * dt : 0;
    while (cuenta[4] >= 1) {
      cuenta[4] -= 1;
      v.set(0.55, -0.12, -1.62).applyQuaternion(q);
      nubes.soltar(t.x + v.x, t.y + v.y, t.z + v.z, -fw.x * 1.4, 0.6, -fw.z * 1.4, 0.16 + Math.abs(gas) * 0.14 + (arranca ? 0.12 : 0), 0.65, 0xdfe4f2);
    }
  }

  return {
    estado: E, nubes, goma, atasco,
    ponerNeumaticos(n) { if (n === E.goma) return; E.goma = n; tallar(); guardar(); },
    siguiente(clave) {
      if (clave === 'color') { E.color = (E.color + 1) % COLORES.length; pintar(); }
      else if (clave === 'goma') { E.goma = (E.goma + 1) % NEUMATICOS.length; tallar(); }
      else E[clave] = !E[clave];
      guardar();
    },
    texto: (clave) => ({ color: 'Color: ' + COLORES[E.color][0], goma: 'Neumáticos: ' + NEUMATICOS[E.goma][0], dinamica: 'Cámara dinámica: ' + (E.dinamica ? 'sí' : 'no'), polvo: 'Polvo y humo anime: ' + (E.polvo ? 'sí' : 'no') })[clave],
    actualizar(dt, camera, gas, noche) {      // llamar después de model.sync
      atasco.actualizar(dt, gas);
      goma.actualizar(dt, E.goma);
      if (E.polvo && dt > 0) emitir(dt, gas, noche);
      nubes.paso(dt, camera, noche);
    },
  };
}

// ---------------------------------------- cámara dinámica: baja y cercana; se aleja con la velocidad, se acerca al frenar, va con retraso en las curvas y amortigua los baches
export function crearCamaraDinamica() {
  const C = { yaw: 0, y: 0, vy: 0, dist: 5, vel: 0, acel: 0, ladeo: 0 };
  const dif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), k = (r, dt) => 1 - Math.exp(-r * dt);
  return function (camera, car, dt, iniciar, orbita, meta, mira) {
    const t = car.body.translation(), r = car.body.rotation();
    const quiero = Math.atan2(2 * (r.x * r.z + r.w * r.y), 1 - 2 * (r.x * r.x + r.y * r.y)), vel = Math.abs(car.speed);
    if (iniciar) Object.assign(C, { yaw: quiero, y: t.y, vy: 0, dist: 4.8, vel, acel: 0, ladeo: 0 });
    const h = Math.min(Math.max(dt, 0.001), 0.05);
    C.acel += ((vel - C.vel) / h - C.acel) * k(5, h); C.vel = vel;
    C.yaw += dif(quiero, C.yaw) * k(1.5, h);                                   // en curva se ve el costado
    C.vy += ((t.y - C.y) * 55 - C.vy * 9) * h; C.y += C.vy * h;                 // muelle: el coche bota dentro del plano
    const frenada = Math.max(0, Math.min(1.4, -C.acel * 0.16));
    C.dist += (4.8 + Math.min(vel, 12) * 0.32 - frenada - C.dist) * k(2.4, h);
    C.ladeo += (Math.max(-0.035, Math.min(0.035, dif(quiero, C.yaw) * 0.07)) * Math.min(1, vel / 5) - C.ladeo) * k(3, h);
    const y = C.yaw + orbita.yaw, d = C.dist * orbita.zoom, alto = Math.max(0.5, 1.5 + (C.dist - 4.8) * 0.35 + orbita.pitch * d);
    meta.set(t.x - Math.sin(y) * d, C.y + alto, t.z - Math.cos(y) * d);
    mira.set(t.x + Math.sin(quiero) * 1.4, C.y * 0.6 + t.y * 0.4 + 0.55, t.z + Math.cos(quiero) * 1.4);
    return { fov: (56 + Math.min(vel, 12) * 1.1) * Math.max(1, Math.min(1.35, 1.3 / camera.aspect)), ladeo: C.ladeo };
  };
}

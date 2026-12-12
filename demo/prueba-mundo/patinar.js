// ATASCO (5-dic, el autor: «que el jugador entienda por qué no sube y no piense que es un fallo»). Si se pisa el gas y el coche no avanza,
// las ruedas giran en el sitio, salen terrones, piedrecitas y polvo hacia atrás, y el sonido fuerza (sonidoRC.js recibe la intensidad).
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';
import { GRAVITY } from '../public/js/crawlerVehicle.js';

const TIERRA = [0x9a6d43, 0x7d5535, 0xb48a5a], PIEDRA = [0x9d968c, 0x7f7a76, 0xbab2a4];

function crearPiedras(scene, hMalla) {
  const N = 140;
  const malla = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), patchCurvature(new THREE.MeshLambertMaterial({ flatShading: true })), N);
  malla.frustumCulled = false;
  const cero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), col = new THREE.Color();
  const L = Array.from({ length: N }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), tam: 0.05, giro: 0 }));
  for (let i = 0; i < N; i++) { malla.setMatrixAt(i, cero); malla.setColorAt(i, col.set(0xffffff)); }
  scene.add(malla);
  let k = 0, vivas = 0;
  return {
    soltar(x, y, z, vx, vy, vz, tam, color) {
      const i = k++ % N, n = L[i];
      n.p.set(x, y, z); n.v.set(vx, vy, vz); n.tam = tam; n.t = 0.7 + Math.random() * 0.7; n.giro = Math.random() * 6; vivas = 1;
      malla.setColorAt(i, col.set(color)); malla.instanceColor.needsUpdate = true;
    },
    paso(dt) {
      if (!vivas || dt <= 0) return;
      vivas = 0;
      for (let i = 0; i < N; i++) {
        const n = L[i]; if (n.t <= 0) continue;
        n.t -= dt; if (n.t <= 0) { malla.setMatrixAt(i, cero); continue; }
        vivas++;
        n.v.y += GRAVITY * dt; n.p.addScaledVector(n.v, dt); n.giro += dt * 9 * Math.min(1, n.v.length());
        const suelo = hMalla(n.p.x, n.p.z) + n.tam * 0.6;
        if (n.p.y < suelo && n.v.y < 0) { n.p.y = suelo; n.v.y *= -0.32; n.v.x *= 0.6; n.v.z *= 0.6; }      // rebotan y se quedan un momento
        q.setFromEuler(e.set(n.giro, n.giro * 0.7, 0));
        malla.setMatrixAt(i, m.compose(n.p, q, s.setScalar(n.tam * Math.min(1, n.t * 4))));
      }
      malla.instanceMatrix.needsUpdate = true;
    },
  };
}

export function crearAtasco({ scene, car, nubes, pivotes, hMalla, rocas, nivelAgua, esSuelo = () => true }) {
  const piedras = crearPiedras(scene, hMalla), q = new THREE.Quaternion(), fw = new THREE.Vector3(), giro = [0, 0, 0, 0], cuenta = [0, 0, 0, 0], polvo = [0, 0, 0, 0];
  const E = { i: 0, t: 0 };
  const uno = (l) => l[(Math.random() * l.length) | 0];
  return {
    estado: E,
    actualizar(dt, gas) {      // llamar después de model.sync (las ruedas giran encima de lo que pone Rapier) y antes de la goma
      if (dt > 0) {
        const sg = Math.sign(gas), avanza = car.speed * sg, r = car.body.rotation();
        let apoyos = 0; for (let w = 0; w < 4; w++) if (car.vc.wheelIsInContact(w)) apoyos++;
        const upY = 1 - 2 * (r.x * r.x + r.z * r.z);
        // pide gas, casi no avanza (o recula) y no es un frenazo desde velocidad
        const fuerza = Math.abs(gas) > 0.5 && apoyos >= 1 && upY > 0.4 && (car.submersion || 0) < 0.3 && avanza > -4 && avanza < (car.gear === 0 ? 0.35 : 1.1);
        E.t = fuerza ? E.t + dt : 0;
        const meta = E.t > 0.7 ? 1 : 0;
        E.i += (meta - E.i) * Math.min(1, dt * (meta ? 4 : 7));
        if (E.i < 0.02) E.i = 0;
        if (E.i) {
          q.set(r.x, r.y, r.z, r.w); fw.set(0, 0, 1).applyQuaternion(q);
          for (let w = 0; w < 4; w++) {
            giro[w] += sg * E.i * (car.gear === 0 ? 11 : 24) * dt;      // la rueda patina
            if (!car.vc.wheelIsInContact(w)) continue;
            const c = car.vc.wheelContactPoint(w); if (!c || nivelAgua(c.x, c.z) > c.y) continue;
            const o = car.vc.wheelGroundObject(w), enRoca = !!o && rocas.has(o.handle), enSuelo = !enRoca && esSuelo(w);
            const k = E.i * (w >= 2 ? 1 : 0.45), atras = -sg;
            const x = c.x + fw.x * atras * 0.3, z = c.z + fw.z * atras * 0.3;
            // terrones y piedrecitas: del suelo, muchos; de la roca, alguna china suelta; de la madera, nada
            cuenta[w] += (enSuelo ? 26 : enRoca ? 6 : 0) * k * dt;
            while (cuenta[w] >= 1) {
              cuenta[w] -= 1;
              const lado = (Math.random() - 0.5) * 2.2, v = 2 + Math.random() * 3.5, grande = Math.random() < 0.12;
              piedras.soltar(x, c.y + 0.08, z, fw.x * atras * v + fw.z * lado, 1.4 + Math.random() * 2.8, fw.z * atras * v - fw.x * lado,
                grande ? 0.09 + Math.random() * 0.04 : 0.032 + Math.random() * 0.035, uno(enSuelo && Math.random() < 0.65 ? TIERRA : PIEDRA));
            }
            polvo[w] += (enSuelo ? 15 : enRoca ? 6 : 0) * k * dt;
            while (polvo[w] >= 1) {
              polvo[w] -= 1;
              const lado = (Math.random() - 0.5) * 1.8, v = 1 + Math.random() * 2.2;
              nubes.soltar(x, c.y + 0.2, z, fw.x * atras * v + fw.z * lado, 0.7 + Math.random() * 1.3, fw.z * atras * v - fw.x * lado,
                (enSuelo ? 0.45 : 0.24) + Math.random() * 0.4, 0.55 + Math.random() * 0.45, enSuelo ? uno([0xe6c796, 0xf2ddb0, 0xd3ae7c]) : 0xe4e2e8);
            }
          }
        }
        piedras.paso(dt);
      }
      for (let w = 0; w < 4; w++) { const spin = pivotes[w]?.children[0]; if (spin) spin.rotation.x += giro[w]; }
    },
  };
}

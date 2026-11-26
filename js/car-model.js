// Modelo visual del crawler (low poly). Mira hacia +Z. Las ruedas se colocan según la suspensión de Rapier.
import * as THREE from 'three';
import { SPEC } from './crawlerVehicle.js';
import { patchCurvature } from './curvedWorld.js';

const mat = (color, extra = {}) => patchCurvature(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, metalness: 0.05, ...extra }));

export function buildCarModel() {
  const root = new THREE.Group();
  const add = (geo, m, x, y, z, parent = root) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  const bodyC = mat(0xe8572a), roofC = mat(0xf3e9d0), dark = mat(0x2b2e33), gray = mat(0x59606a);
  const glass = mat(0x1f2f3a, { roughness: 0.25, metalness: 0.3 });
  const lampOn = mat(0xfff2b0, { emissive: 0xffe58a, emissiveIntensity: 0.8 });
  const lampRed = mat(0xc4222b, { emissive: 0x8a0f15, emissiveIntensity: 0.5 });

  // chasis de escalera + ejes
  add(box(0.03, 0.03, 0.5), dark, 0.07, -0.01, 0);
  add(box(0.03, 0.03, 0.5), dark, -0.07, -0.01, 0);
  add(box(0.36, 0.03, 0.04), gray, 0, -0.065, SPEC.wheelZ);
  add(box(0.36, 0.03, 0.04), gray, 0, -0.065, -SPEC.wheelZ);
  add(box(0.12, 0.05, 0.22), dark, 0, -0.04, 0); // baterías

  // carrocería tipo todoterreno
  add(box(0.29, 0.07, 0.46), bodyC, 0, 0.055, 0);
  add(box(0.27, 0.05, 0.17), bodyC, 0, 0.11, 0.16);        // capó
  add(box(0.25, 0.09, 0.19), bodyC, 0, 0.17, -0.06);        // cabina
  add(box(0.255, 0.05, 0.195), glass, 0, 0.185, -0.06);     // ventanas
  add(box(0.27, 0.012, 0.215), roofC, 0, 0.228, -0.06);     // techo
  add(box(0.29, 0.05, 0.1), bodyC, 0, 0.105, -0.205);       // caja trasera
  // parachoques, faros
  add(box(0.32, 0.03, 0.03), dark, 0, 0.02, 0.265);
  add(box(0.32, 0.03, 0.03), dark, 0, 0.02, -0.265);
  add(box(0.045, 0.04, 0.012), lampOn, 0.095, 0.085, 0.232);
  add(box(0.045, 0.04, 0.012), lampOn, -0.095, 0.085, 0.232);
  add(box(0.04, 0.035, 0.012), lampRed, 0.105, 0.09, -0.256);
  add(box(0.04, 0.035, 0.012), lampRed, -0.105, 0.09, -0.256);
  // rueda de repuesto y antena con banderín
  const spare = new THREE.CylinderGeometry(0.06, 0.06, 0.045, 10); spare.rotateX(Math.PI / 2);
  add(spare, dark, 0, 0.15, -0.285);
  add(new THREE.CylinderGeometry(0.003, 0.003, 0.34, 4), dark, -0.12, 0.3, -0.24);
  add(box(0.05, 0.03, 0.004), lampRed, -0.095, 0.455, -0.24);
  // barras del techo
  add(box(0.25, 0.012, 0.012), dark, 0, 0.245, -0.14);
  add(box(0.25, 0.012, 0.012), dark, 0, 0.245, 0.02);

  // ruedas
  const tireGeo = new THREE.CylinderGeometry(SPEC.wheelRadius, SPEC.wheelRadius, SPEC.wheelWidth, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, SPEC.wheelWidth + 0.006, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const lugGeo = box(SPEC.wheelWidth, 0.022, 0.028);
  const tireM = mat(0x1d1e21), hubM = mat(0xc9ced4, { metalness: 0.4 });
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();      // dirección (eje Y)
    const spin = new THREE.Group();       // giro (eje X)
    pivot.add(spin);
    add(tireGeo, tireM, 0, 0, 0, spin);
    add(hubGeo, hubM, 0, 0, 0, spin);
    for (let k = 0; k < 12; k++) {         // tacos del neumático
      const a = (k / 12) * Math.PI * 2 + Math.PI / 12;
      const lug = add(lugGeo, tireM, 0, Math.cos(a) * SPEC.wheelRadius, Math.sin(a) * SPEC.wheelRadius, spin);
      lug.rotation.x = -a + Math.PI / 2;
    }
    root.add(pivot);
    wheels.push({ pivot, spin });
  }

  function sync(car) {
    for (let i = 0; i < 4; i++) {
      const p = car.wheelLocal(i);
      wheels[i].pivot.position.set(p.x, p.y, p.z);
      wheels[i].pivot.rotation.y = car.wheelSteer(i);
      wheels[i].spin.rotation.x = car.vc.wheelRotation(i) || 0;
    }
  }
  return { root, sync };
}

// Modelo visual del camión «Drifter» (Ivan Norman, CC BY-NC 4.0), preparado en Blender: Body, 4 Wheel_* y 4 Shock_*,
// a tamaño real, con el origen entre ejes a la altura del eje y el morro hacia +Z. Las ruedas se colocan según la suspensión de Rapier.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPEC } from './crawlerVehicle.js';
import { patchCurvature } from './curvedWorld.js';

// which: 'drifter' (camión naranja con caja de camping, colores planos) o 'desierto' (todoterreno rojo de «Desert road», con su textura)
export async function loadTruckModel(which = 'drifter') {
  const FILES = { mostaza: './assets/mostaza.glb', desierto: './assets/desert-car.glb', drifter: './assets/drifter.glb' };
  const gltf = await new GLTFLoader().loadAsync(FILES[which] || FILES.drifter);
  const src = gltf.scene;
  const cache = new Map();
  const convert = (m) => {
    if (cache.has(m.uuid)) return cache.get(m.uuid);
    // si el modelo trae textura (el coche del desierto) se conserva: nada de colores planos
    const mat = m.map
      ? new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.8, metalness: 0.05 })
      : new THREE.MeshStandardMaterial({ color: m.color.clone(), flatShading: true, roughness: 0.7, metalness: 0.06 });
    if (m.map) { m.map.anisotropy = 4; }
    if (m.name === 'Light') { mat.emissive = new THREE.Color(0xffe9a8); mat.emissiveIntensity = 0.55; }
    if (m.name === 'Light_red') { mat.emissive = new THREE.Color(0xb01218); mat.emissiveIntensity = 0.4; }
    if (m.name === 'Glass') { mat.roughness = 0.25; mat.metalness = 0.3; mat.transparent = true; mat.opacity = 0.38; mat.depthWrite = false; }
    patchCurvature(mat);
    cache.set(m.uuid, mat);
    return mat;
  };
  src.traverse((o) => { if (o.isMesh) { o.material = convert(o.material); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();          // la carrocería y los amortiguadores van fijos al chasis
  bodyGroup.position.y = SPEC.modelY;           // el origen del modelo está a la altura del centro de las ruedas en reposo
  root.add(bodyGroup);
  const take = (name) => { const n = src.getObjectByName(name); if (!n) throw new Error('Falta la pieza «' + name + '» en drifter.glb'); return n; };
  const body = take('Body'); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1); bodyGroup.add(body);
  for (const n of ['Shock_FL', 'Shock_FR', 'Shock_RL', 'Shock_RR']) { const sh = src.getObjectByName(n); if (sh) bodyGroup.add(sh); }

  const wheels = [];
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const node = take(n); node.position.set(0, 0, 0); node.rotation.set(0, 0, 0); node.scale.set(1, 1, 1);
    const pivot = new THREE.Group();            // dirección (eje Y)
    const spin = new THREE.Group();             // giro (eje X)
    spin.add(node); pivot.add(spin); root.add(pivot);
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

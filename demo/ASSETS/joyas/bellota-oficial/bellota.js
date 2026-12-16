// BELLOTA OFICIAL (16-dic, aprobada por el autor). Se pinta UNA sola vez y todas comparten forma y pintura.
import * as THREE from 'three';
import * as P from '../../escala/piezas.js';
import { pintaBellota, contorno } from './pintura.js';

let molde = null;
function crearMolde() {
  const g = pintaBellota(P.bellota(1, false, 1.35));
  if (matchMedia('(pointer: coarse)').matches) {      // móvil: dibujos a la mitad (la cuarta parte de memoria)
    const vistos = new Set();
    g.traverse((o) => {
      const t = o.material?.map;
      if (!t || vistos.has(t) || t.image.width <= 512) return;
      vistos.add(t);
      const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(t.image, 0, 0, 512, 512); t.image = c; t.needsUpdate = true;
    });
  }
  return g;
}

// de pie, apoyada en su punta en el origen (como la pieza de antes)
export function bellotaOficial(tam = 0.45) {
  molde ??= crearMolde();
  const dentro = molde.clone(true);
  contorno(dentro, [dentro.children[0], dentro.children[1]]);
  dentro.scale.setScalar(tam);
  const g = new THREE.Group(); g.add(dentro);
  return g;
}

// la tumba a lo largo del eje X, inclinada hasta que sombrero y fruto tocan el suelo a la vez.
// Queda centrada en el origen y devuelve a qué altura hay que ponerla para que apoye.
export function tumbar(bellota) {
  const dentro = bellota.children[0], [fruto, copa] = dentro.children, tam = dentro.scale.x;
  const bajo = (o) => new THREE.Box3().setFromObject(o, true).min.y;
  let a0 = 0.5, a1 = Math.PI / 2;
  for (let i = 0; i < 20; i++) {
    bellota.rotation.z = (a0 + a1) / 2; bellota.updateMatrixWorld(true);
    if (bajo(fruto) < bajo(copa)) a0 = bellota.rotation.z; else a1 = bellota.rotation.z;
  }
  fruto.geometry.computeBoundingBox();
  const medio = new THREE.Vector3(0, fruto.geometry.boundingBox.max.y * 0.55 * tam, 0).applyEuler(bellota.rotation);
  bellota.position.set(-medio.x, -medio.y, -medio.z);
  bellota.updateMatrixWorld(true);
  return -Math.min(bajo(fruto), bajo(copa)) - 0.04 * tam;
}

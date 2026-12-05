// RECORTE DE SOMBRAS (5-dic, el autor: «aplícalos»): cada sombra cuesta una orden de dibujo. Lo quieto solo la proyecta si está
// cerca del coche, y las piezas pequeñas del propio coche no la proyectan. El terreno se deja como está.
import * as THREE from 'three';

const CERCA = 28, CERCA_TESORO = 18;                   // distancia al borde de cada cosa
const PEQUENAS = /^(antena|eje_|amort|volante)/;       // piezas del coche cuya sombra no se distingue

export function crearSombras({ scene, coche }) {
  coche.traverse((o) => {
    if (!o.isMesh) return;
    for (let a = o; a && a !== coche; a = a.parent) if (/rueda/i.test(a.name)) return;
    for (let a = o; a && a !== coche; a = a.parent) if (PEQUENAS.test(a.name)) { o.castShadow = false; return; }
  });
  const lista = [], c = new THREE.Vector3();
  for (const hijo of scene.children) {
    if (hijo === coche) continue;
    const lejos = hijo.name.startsWith('tesoro_') ? CERCA_TESORO : CERCA;
    hijo.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.castShadow || m.userData.terreno) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      lista.push({ m, lejos });
    });
  }
  return {
    actualizar(p) {
      for (const { m, lejos } of lista) {
        const b = m.geometry.boundingSphere;
        c.copy(b.center).applyMatrix4(m.matrixWorld);
        m.castShadow = Math.hypot(c.x - p.x, c.z - p.z) - b.radius * m.matrixWorld.getMaxScaleOnAxis() < lejos;
      }
    },
  };
}

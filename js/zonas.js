// ZONAS (30-nov): todo lo que se coloca en el mundo (terreno, agua, rocas, y mañana plantas y árboles) se reparte en zonas de 40 m y solo se dibuja lo que puede verse.
// Con la curvatura del mundo el suelo cae bajo el horizonte: un objeto de altura H es visible hasta D = d·sqrt(1 + H/camH) (d = distancia de horizonte, camH = altura de la cámara),
// así que el terreno llano lejano no se dibuja y los cantiles y torres altos sí, hasta donde asoman por encima del horizonte. Las colisiones de las rocas se crean solo cerca del coche.
// API:  zonas.add(obj, cx, cz, radio, hmax)                      objeto 3D de una zona (se enciende/apaga por distancia)
//       zonas.instancias({ geo, mat, matrices, hmax, cast })     reparte matrices en InstancedMesh por zona
//       zonas.colision(cx, cz, radio, crear, destruir)           colliders que solo existen cerca del coche (crear() devuelve lo que destruir() recibe)
//       zonas.update(camPos, suelo, horizonte, camH, carPos)     una vez por fotograma
import * as THREE from 'three';

export function crearZonas({ scene, size, chunk = 40 }) {
  const items = [], cols = [], porClave = new Map();
  const Z = { items, cols, chunk, visibles: 0, activos: 0, R_COLISION: 85, R_COLISION_OFF: 115 };
  Z.add = (obj, cx, cz, rad, hmax = 0) => { items.push({ obj, cx, cz, rad, hmax, on: obj.visible }); return obj; };
  Z.instancias = ({ geo, mat, matrices, hmax = 1, cast = false, nombre = '' }) => {
    const grupos = new Map(); const p = new THREE.Vector3();
    for (const m of matrices) { p.setFromMatrixPosition(m); const ci = Math.floor((p.x + size / 2) / chunk), cj = Math.floor((p.z + size / 2) / chunk), k = ci + ',' + cj; if (!grupos.has(k)) grupos.set(k, { ci, cj, ms: [] }); grupos.get(k).ms.push(m); }
    const out = [];
    for (const { ci, cj, ms } of grupos.values()) {
      const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; im.name = nombre; scene.add(im);
      Z.add(im, -size / 2 + (ci + 0.5) * chunk, -size / 2 + (cj + 0.5) * chunk, chunk * 0.71 + 8, hmax); out.push(im);
    }
    return out;
  };
  Z.colision = (cx, cz, rad, crear, destruir) => { cols.push({ cx, cz, rad, crear, destruir, estado: null }); };
  Z.update = (cam, suelo = 0, horizonte = 28, camH = 2, car = null) => {
    const ch = Math.max(0.8, camH); let v = 0;
    for (const it of items) {
      const d = Math.hypot(cam.x - it.cx, cam.z - it.cz) - it.rad;
      const hrel = Math.max(0, it.hmax - suelo);
      const lim = horizonte > 0 ? Math.min(600, 22 + horizonte * Math.sqrt(1 + hrel / ch)) : 1e9;   // 22 m de margen; el resto lo marca el horizonte curvo
      const on = d < lim;
      if (on !== it.on) { it.obj.visible = on; it.on = on; }
      if (on) v++;
    }
    Z.visibles = v;
    if (car) {
      let a = 0;
      for (const c of cols) {
        const d = Math.hypot(car.x - c.cx, car.z - c.cz) - c.rad;
        if (c.estado === null && d < Z.R_COLISION) c.estado = c.crear();
        else if (c.estado !== null && d > Z.R_COLISION_OFF) { c.destruir(c.estado); c.estado = null; }
        if (c.estado !== null) a++;
      }
      Z.activos = a;
    }
  };
  return Z;
}

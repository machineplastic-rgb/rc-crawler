// ROCAS COLOCADAS (30-nov): lee assets/mundo/rocas.json (lista de {tipo, x, z, yaw, sx, sy, sz, pitch?, elev?, y?, hundir?}) y pone cada pieza de assets/rocas/ROCA_<tipo>.glb.
// Visual: una malla por pieza (los nodos que NO empiezan por COL_), repartida en InstancedMesh por zonas de 40 m que solo se dibujan cerca (zonas.js).
// Colisión: los nodos COL_* (convexos, ya fusionados en Blender); si no hay, la propia malla. Los colliders solo EXISTEN cerca del coche (se crean y quitan por zonas).
// Tipos: pared_*, torre, laja_A..D, plataforma, grande, media, pequena_A/B, rampa, arco, grupo_*, tira_pared, conj_* (ver crear_kit_rocas.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchCurvature } from './curvedWorld.js';

export async function cargarRocas({ scene, utils, h, lista, zonas = null }) {
  const loader = new GLTFLoader(), tipos = {}, info = { total: 0, formas: 0, fallos: 0, tipos: 0, huellas: [] };   // huellas: {x, z, r, alto, tipo} de cada roca (la hierba las usa para no plantar encima y para la hierba alta junto a las altas)
  for (const t of new Set(lista.map((r) => r.tipo))) {
    const gltf = await loader.loadAsync('./assets/rocas/ROCA_' + t + '.glb');
    gltf.scene.updateMatrixWorld(true);
    const partes = [], cols = []; gltf.scene.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox(); (o.name.startsWith('COL_') ? cols : partes).push(g); } });
    if (partes.length) { tipos[t] = { partes, cols: cols.length ? cols : partes }; info.tipos++; }
  }
  const mat = patchCurvature(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const qp = new THREE.Quaternion(), ejeX = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const porZona = new Map();   // colliders por zona: clave -> { cx, cz, items: [{ cols, m }] }
  for (const t of Object.keys(tipos)) {
    const { partes, cols } = tipos[t], bb = new THREE.Box3(); partes.forEach((g) => bb.union(g.boundingBox));
    const rx = (bb.max.x - bb.min.x) / 2, rz = (bb.max.z - bb.min.z) / 2, mats = []; let sMax = 1;
    for (const r of lista.filter((o) => o.tipo === t)) {
      const sx = r.sx ?? 1, sy = r.sy ?? 1, sz = r.sz ?? sx; sMax = Math.max(sMax, sy);
      // altura de apoyo: el punto más bajo bajo su huella (queda algo enterrada para no flotar en pendientes)
      let y = r.y;
      if (y === undefined) { const c = Math.cos(r.yaw || 0), si = Math.sin(r.yaw || 0); let mn = 1e9; for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const lx = a * rx * sx * 0.7, lz = b * rz * sz * 0.7; mn = Math.min(mn, h(r.x + lx * c + lz * si, r.z - lx * si + lz * c)); } y = mn - (r.hundir ?? 0.12) + (r.elev ?? 0); }
      e.set(0, r.yaw || 0, 0); q.setFromEuler(e); if (r.pitch) q.multiply(qp.setFromAxisAngle(ejeX, r.pitch)); p.set(r.x, y, r.z); s.set(sx, sy, sz);
      const m = new THREE.Matrix4().compose(p, q, s); mats.push(m); info.total++; info.huellas.push({ x: r.x, z: r.z, r: Math.max(rx * sx, rz * sz) * 0.9, alto: (bb.max.y - bb.min.y) * sy, tipo: t }); info.formas += cols.length;
      if (zonas) {
        const ci = Math.floor((r.x + 320) / zonas.chunk), cj = Math.floor((r.z + 320) / zonas.chunk), k = ci + ',' + cj;
        if (!porZona.has(k)) porZona.set(k, { cx: -320 + (ci + 0.5) * zonas.chunk, cz: -320 + (cj + 0.5) * zonas.chunk, items: [] });
        porZona.get(k).items.push({ cols, m });
      } else for (const g of cols) if (!utils.hullCollider(g, m)) info.fallos++;
    }
    const hmax = (bb.max.y - bb.min.y) * sMax + 24;   // altura máxima sobre el suelo + margen (decide hasta dónde asoma por encima del horizonte curvo)
    if (zonas) for (const g of partes) zonas.instancias({ geo: g, mat, matrices: mats, hmax, cast: true, nombre: 'roca_' + t });   // 1-dic: las rocas proyectan sombra (con la hora en marcha se ven moverse)
    else for (const g of partes) utils.instanced(g, mat, mats, true);
  }
  if (zonas) for (const z of porZona.values()) zonas.colision(z.cx, z.cz, zonas.chunk * 0.71 + 6, () => { const hs = []; for (const it of z.items) for (const g of it.cols) { const c = utils.hullCollider(g, it.m); if (c) hs.push(c); } return hs; }, (hs) => hs.forEach((c) => utils.removeCollider(c)));
  info.zonasConColision = porZona.size;
  return info;
}

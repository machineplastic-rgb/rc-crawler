// ESCENA DE LA PARADA (5-dic, imagen de el autor): donde se detiene el coche en la entrada, para que se note la escala.
// Todo con piezas DEL JUEGO (el autor: «utiliza las nuestras, si no queda raro»): sus rocas, sus helechos, sus hojas y su hierba.
import * as THREE from 'three';
import { helechoOficial } from '../ASSETS/joyas/helecho-oficial/helecho.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COCHE = [-31, 138.6], YAW = -1.85;             // dónde para el coche en la entrada (intro.js)
const F = [Math.sin(YAW), Math.cos(YAW)], R = [-F[1], F[0]];
const en = (f, r) => [COCHE[0] + F[0] * f + R[0] * r, COCHE[1] + F[1] * f + R[1] * r];      // f: hacia delante, r: a la derecha

// plantas que siembra escala.js junto con las demás (mismo color por estación, viento y fundido en bloques)
export function plantasEscena(P) {
  const lista = [], poner = (cat, forma, f, r, giro, escala) => { const [x, z] = en(f, r); lista.push({ cat, forma, x, z, giro, escala }); };
  const grande = helechoOficial(3), ancho = helechoOficial(1.8), dentado = helechoOficial(2.1);
  poner('helecho', grande, 3.8, 4.9, 0.6, 1.75);      // el que asoma sobre el camino
  poner('helecho', ancho, 1.7, 5.4, 2.4, 1.7);
  poner('helecho', grande, 8.6, -5.2, 4.1, 0.95);
  poner('helecho', dentado, -0.2, -5.0, 1.3, 1.1);
  const hoja = P.hojaCaida('roble', 0.85, 0xa86a34);
  for (const [f, r, giro] of [[-2.6, -1.9, 0.4], [3.9, 2.3, 2.9], [5.2, -2.4, 4.7], [0.4, -2.0, 1.8]]) poner('roble', hoja, f, r, giro, 0.8);
  return lista;
}

export async function crearEscena({ scene, loader, hMalla, RAPIER, world, rocas, solidas, matRoca, escala, zonaUno }) {
  let semilla = 7;
  const rnd = () => { const s = Math.sin(semilla++ * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const grupo = new THREE.Group(); grupo.name = 'escena_parada';

  // la segunda bellota, grande y delante a la izquierda
  { const [x, z] = en(2.4, -3.2); escala?.moverBellota('bellota9', x, z, 1.5, 1.7); }

  // más hierba del juego alrededor (antes de que se siembre la hierba)
  if (zonaUno) {
    const manchas = [[-2.4, -5.2, 1.9], [3.6, -6.0, 1.7], [6.4, -4.6, 1.9], [-1.2, 5.6, 1.7], [6.8, 4.4, 1.9]].map(([f, r, radio]) => [...en(f, r), radio]);
    const dentro = (x, z) => manchas.some(([a, b, s]) => Math.hypot(a - x, b - z) < s), sin = zonaUno.sinHierba, nace = zonaUno.crece;
    zonaUno.sinHierba = (x, z) => !dentro(x, z) && sin(x, z);
    zonaUno.crece = (x, z) => dentro(x, z) || nace(x, z);
  }

  // ---------- rocas del juego, con sus colores
  const formas = {};
  async function forma(tipo) {
    if (formas[tipo]) return formas[tipo];
    const g = await loader.loadAsync('./assets/rocas/ROCA_' + tipo + '.glb'); g.scene.updateMatrixWorld(true);
    const ver = [], col = []; g.scene.traverse((o) => { if (o.isMesh) (o.name.startsWith('COL_') ? col : ver).push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
    const caja = new THREE.Box3(); ver.forEach((v) => { v.computeBoundingBox(); caja.union(v.boundingBox); });
    return (formas[tipo] = { ver, col: col.length ? col : ver, alto: caja.max.y });
  }
  async function roca(tipo, f, r, alto, giro) {
    const [x, z] = en(f, r), base = await forma(tipo), g = new THREE.Group();
    for (const geo of base.ver) { const m = new THREE.Mesh(geo, matRoca); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(x, hMalla(x, z) - alto * 0.15, z); g.rotation.y = giro; g.scale.setScalar(alto / base.alto); g.updateMatrixWorld(true);
    grupo.add(g); solidas.push(g);
    for (const geo of base.col) { const d = RAPIER.ColliderDesc.convexHull(new Float32Array(geo.clone().applyMatrix4(g.matrixWorld).getAttribute('position').array)); if (d) rocas.add(world.createCollider(d.setFriction(1.2)).handle); }
  }
  await roca('media', 1.4, 3.5, 2.0, 0.7);
  await roca('pequena_A', -0.7, -2.7, 0.9, 2.2);
  await roca('pequena_B', -1.3, 2.4, 0.7, 4.0);
  await roca('pequena_B', 5.6, 3.6, 0.6, 1.1);
  await roca('pequena_A', 6.4, -3.8, 0.7, 5.3);

  // ---------- piedrecitas: las mismas rocas en miniatura, sin colisión y fundidas en una sola malla
  { const bases = [await forma('pequena_A'), await forma('pequena_B')], geos = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    for (let i = 0; i < 55; i++) {
      const base = bases[i % 2], f = -6 + rnd() * 14, r = (rnd() - 0.5) * 8, alto = 0.07 + rnd() * rnd() * 0.2, [x, z] = en(f, r);
      m.compose(new THREE.Vector3(x, hMalla(x, z) - alto * 0.2, z), q.setFromEuler(e.set(0, rnd() * 6.283, 0)), s.setScalar(alto / base.alto));
      for (const geo of base.ver) geos.push((geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m));
    }
    const unida = mergeGeometries(geos);
    if (unida) { const piedras = new THREE.Mesh(unida, matRoca); piedras.receiveShadow = true; grupo.add(piedras); }
  }

  scene.add(grupo);
  return grupo;
}

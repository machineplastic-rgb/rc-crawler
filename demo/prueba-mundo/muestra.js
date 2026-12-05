// MUESTRA DE ROCAS (4-dic, solo con ?muestra=1): un rincón de la zona 1 para probar el terreno hecho con bloques
// antes de aplicarlo a toda la zona: río hondo con orillas de roca, losa para cruzarlo, camino de tierra con troncos,
// piedras y curva peraltada, repisas, suelo irregular y montículos pintados. El mundo normal no cambia.
// Coordenadas propias: u = este, v = sur, desde el centro S.
import * as THREE from 'three';
import { bloque, crearBloques } from './bloques.js';
import { dLineas } from './terreno.js';

const S = { x: -162, z: -12, r: 25 };
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mundo = (u, v) => [S.x + u, S.z + v];
const CAMINO = [[-8, 21], [-9, 10], [-11, 2], [-12, -6], [-10.5, -13], [-6, -17], [0, -18], [11, -18], [15, -11], [14, 4], [12, 14]].map((p) => mundo(...p));
const rioU = (v) => 6 + 2 * Math.sin(v / 9);
const RIO = Array.from({ length: 45 }, (_, i) => mundo(rioU(22 - i), 22 - i));

export function crearMuestra() {
  let H = 0;      // altura base: la del terreno en el centro
  const dentro = (x, z) => Math.hypot(x - S.x, z - S.z) < S.r + 4;
  const enCauce = (u, v) => (1 - suave(2.2, 3.7, Math.abs(u - rioU(v)))) * (1 - suave(20, 24, Math.abs(v)));
  function altura(x, z, original) {
    const d = Math.hypot(x - S.x, z - S.z);
    if (d > S.r + 7) return original;
    const u = x - S.x, v = z - S.z;
    let h = H + 0.17 * Math.sin(u * 1.25 + 0.6) * Math.cos(v * 1.05) + 0.1 * Math.sin((u - v) * 1.5) + 0.2 * Math.sin(u * 0.31) * Math.sin(v * 0.27);
    h = h * (1 - 0.65 * suave(4.5, 1.5, dLineas([CAMINO], x, z))) + H * 0.65 * suave(4.5, 1.5, dLineas([CAMINO], x, z));      // el camino, algo más tendido
    // curvas peraltadas: el borde de fuera sube
    if (u < -4 && v < -7) { const dc = Math.hypot(u + 5, v + 9); h += 1.7 * suave(4.5, 8.5, dc) * (1 - suave(9.5, 12.5, dc)); }
    if (u > 8 && v > 2) { const dc = Math.hypot(u - 8, v - 5); h += 1.0 * suave(3.5, 7, dc) * (1 - suave(8.5, 11.5, dc)); }
    // subidas y bajadas en el camino: montículos [u, v, alto, radio]
    for (const [mu, mv, alto, r] of [[-9.4, 11, 1.15, 3], [-11.6, -1, -0.55, 2.4], [-11.9, -7, 0.9, 2.6], [14.6, -3, 1.35, 3.2], [14.5, 3, -0.5, 2.4]]) h += alto * Math.exp(-(((u - mu) ** 2 + (v - mv) ** 2) / (r * r)));
    h -= 2.9 * enCauce(u, v);
    return h + (original - h) * suave(S.r, S.r + 7, d);
  }
  const nivelAgua = (x, z) => { const u = x - S.x, v = z - S.z; return Math.abs(v) < 22 && Math.abs(u - rioU(v)) < 3.4 ? H - 1.15 : -100; };
  // rampa de tierra suelta: sin los neumáticos blandos las ruedas patinan
  const suelta = (x, z) => { const u = x - S.x, v = z - S.z; return Math.abs(u + 3) < 2.2 && v > 2.6 && v < 9.5; };
  // tierra pelada delante y debajo de la rampa suelta, para que se vea que ahí se intenta subir
  const arranque = (x, z) => { const u = x - S.x, v = z - S.z; return suave(2.9, 1.9, Math.abs(u + 3)) * suave(2.4, 3.4, v) * suave(12, 9.5, v); };
  const pesos = (x, z) => {
    const t = Math.max(suave(2.9, 1.7, dLineas([CAMINO], x, z)), enCauce(x - S.x, z - S.z), arranque(x, z), suave(4.4, 3, Math.hypot(x - S.x + 5, z - S.z + 9.5)));
    return [1 - t, t, 0];
  };

  function construir({ scene, world, RAPIER, matSuelo, suelo, agua }) {
    const B = crearBloques({ scene, world, RAPIER, matSuelo });
    let semilla = 1;
    const rnd = () => { const s = Math.sin(semilla++ * 78.233) * 43758.5453; return s - Math.floor(s); };
    // techo = altura de la cara de arriba sobre la base H
    const pon = (u, v, w, h, d, techo, piel, extra = {}) => {
      const [x, z] = mundo(u, v);
      B.poner(bloque(w, h, d, semilla++, extra), { x, y: H + techo - h, z, giro: extra.giro || 0, vuelco: extra.vuelco || 0, cabeceo: extra.cabeceo || 0, piel, fina: extra.fina, grande: w >= 3.8 && d >= 3.8 });
    };
    // 1. orillas del río: pared de bloques grandes y solapados, con una repisa baja metida en el agua
    for (const s of [-1, 1]) {
      for (let v = -22; v <= 21; v += 3.3) {
        const puente = Math.abs(v + 18) < 3.6, ancho = 3.6 + rnd() * 1.4, alto = 4.2 + rnd() * 0.8;
        const techo = puente ? -0.35 : rnd() < 0.3 ? 0.9 + rnd() * 0.7 : 0.15 + rnd() * 0.45;      // de vez en cuando un bloque que sobresale
        pon(rioU(v) + s * (4.2 + rnd() * 0.6), v + (rnd() - 0.5), ancho, alto, 5 + rnd() * 1.6, techo, rnd() < 0.72 ? 'roca' : 'verderoca', { giro: (rnd() - 0.5) * 0.35, redondo: 6, ruido: 0.1, estrecha: 0.08 });
      }
      for (let v = -20.5; v <= 20; v += 5.2) if (Math.abs(v + 18) > 3.5) pon(rioU(v) + s * (2.9 + rnd() * 0.4), v + rnd() * 2, 2 + rnd(), 2.4, 3 + rnd() * 1.5, -0.55 - rnd() * 0.6, 'roca', { giro: (rnd() - 0.5) * 0.7, redondo: 4.5, ruido: 0.15 });
    }
    for (const [v, du, t] of [[-9, -0.8, 0.9], [8, -0.5, 0.8]]) pon(rioU(v) + du, v, 1.6 + rnd(), 2.4, 1.5 + rnd(), -2.8 + t + 1, 'roca', { giro: rnd() * 3, redondo: 3.5, ruido: 0.2 });
    // 2. losa para cruzar
    pon(rioU(-18), -18, 10.5, 0.9, 4.2, 0.08, 'roca', { redondo: 8, estrecha: 0.04, ruido: 0.05 });
    // 3. camino: piedras medio enterradas
    for (const [u, v, k] of [[-8.2, 13, 1], [-9.9, 11.6, 0.7], [-11.6, 5, 1.1], [-9.7, 3.4, 0.8], [-12.9, -5, 0.9], [-10.6, -8, 0.7], [-8, -15.5, 1], [13.8, -5, 1], [14.6, 1, 0.8], [13.2, 2.6, 0.7]]) pon(u, v, 0.9 * k, 0.7, 0.8 * k, 0.13 + 0.12 * k, 'roca', { giro: rnd() * 3, redondo: 3, ruido: 0.18, fina: true });
    // 3b. troncos atravesados
    const madera = new THREE.MeshLambertMaterial({ color: 0x7a4f2b, flatShading: true });
    for (const [u, v, giro, r] of [[-9.4, 7.5, 0.12, 0.17], [-11.8, -2, -0.28, 0.2], [14.6, -7.5, 0.35, 0.18]]) {
      const [x, z] = mundo(u, v), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 4.2, 8), madera);
      m.position.set(x, suelo(x, z) + r * 0.45, z); m.rotation.set(0, giro, Math.PI / 2, 'YXZ'); m.castShadow = m.receiveShadow = true; scene.add(m); m.updateMatrixWorld(true);
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld); world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(g.getAttribute('position').array)).setFriction(1.1));
    }
    // 4. repisas de roca para trepar: cuatro escalones y bajada
    [[2.5, 0.28, 6.2], [-0.4, 0.55, 5.8], [-3.4, 0.82, 5.6], [-7, 1.08, 6]].forEach(([v, t, w], i) => pon(-18 + (i % 2) * 0.7, v, w, 1.8, 3.8, t, 'roca', { giro: (i % 2 ? 1 : -1) * 0.13, redondo: 7, ruido: 0.06 }));
    pon(-17.6, -10.6, 5, 1.2, 3.6, 0.62, 'roca', { cabeceo: -0.12, redondo: 6, ruido: 0.08 });
    // 5. montículos variados: uno de hierba, otro de tierra pelada y uno alto con lados de tierra
    pon(-15.8, 13.5, 6.4, 1.9, 6, 0.75, 'verde', { redondo: 4.5, estrecha: 0.2 });
    pon(-17.6, 13.8, 4.8, 2.7, 4.6, 1.55, 'verde', { giro: 0.5, redondo: 4.5, estrecha: 0.2 });
    pon(-18.8, 14, 3.9, 3.5, 3.9, 2.35, 'verde', { giro: 1.1, redondo: 4, estrecha: 0.2 });
    pon(-5, -9.5, 4.6, 2.6, 4.2, 1.25, 'tierra', { giro: 0.3, redondo: 2.7, ruido: 0.08, estrecha: 0.25 });
    pon(-4.5, -9.8, 2.8, 3.1, 2.6, 1.9, 'tierra', { giro: 1.2, redondo: 2.6, ruido: 0.09, estrecha: 0.25 });
    pon(17.5, -16.5, 5.4, 3, 5, 1.7, 'verde', { giro: 0.7, redondo: 4, estrecha: 0.3 });
    // 5b. solo con las mejoras: una meseta con premio y una rampa de tierra demasiado empinada para el coche de ahora
    {
      const sube = 2.7, a = 43 * Math.PI / 180, largo = sube / Math.sin(a), h = 1, v0 = 7, medio = v0 - largo * Math.cos(a) / 2;
      pon(-3, medio - h * Math.sin(a), 3.6, h, largo + 0.5, sube / 2 + h - h * Math.cos(a), 'tierra', { cabeceo: a, redondo: 9, estrecha: 0, ruido: 0.04, fina: true });
      pon(-3, v0 - largo * Math.cos(a) - 2.4, 5, 4, 5, sube, 'verderoca', { redondo: 8, estrecha: 0.03, ruido: 0.06 });
      const [px, pz] = mundo(-3, v0 - largo * Math.cos(a) - 2.8), premio = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), new THREE.MeshLambertMaterial({ color: 0xc8442f }));
      premio.position.set(px, H + sube + 0.3, pz); premio.rotation.y = 0.5; premio.castShadow = true; scene.add(premio);
    }
    // 6. montículo alto que no se sube: lados de roca, copete verde
    pon(-15.5, -18.5, 7.4, 4.6, 6.6, 3.6, 'verderoca', { redondo: 6, estrecha: 0.1, giro: 0.4 });
    pon(-16.5, -19.5, 4.4, 3, 4, 5.4, 'verderoca', { redondo: 5, giro: -0.3 });
    pon(-11.8, -20.8, 3, 2.8, 3, 1.9, 'roca', { redondo: 4, giro: 0.9 });
    pon(-20, -15.5, 3.4, 3, 3, 2.2, 'roca', { redondo: 4, giro: 0.2 });
    // 7. suelo irregular: lajas bajas con hierba, fuera del camino
    for (let i = 0, n = 0; i < 300 && n < 46; i++) {
      const u = -22 + rnd() * 44, v = -12 + rnd() * 32, [x, z] = mundo(u, v);
      if (Math.hypot(u, v) > S.r - 2 || dLineas([CAMINO], x, z) < 4.2 ||Math.abs(u - rioU(v)) < 5.2 || (u < -13 && v > 9) || (u < -14 && v < 5) || (u > -7 && u < 1 && v > -4 && v < 17)) continue;
      pon(u, v, 1.4 + rnd() * 2.4, 0.9, 1.2 + rnd() * 2, 0.1 + rnd() * 0.3, rnd() < 0.78 ? 'verde' : 'roca', { giro: rnd() * 3, redondo: 3.2, ruido: 0.14 }); n++;
    }
    const mallas = B.terminar();
    scene.add(agua.rio(RIO, () => 6.4, () => H - 1.15, suelo));
    const sobre = B.encima(S.x - 32, S.z - 32, 64);
    const pisado = (x, z) => { const p = sobre(x, z); return Math.max(suelo(x, z), p ? p.y : -1e9); };
    // la hierba en las rocas solo en las grandes y lejos de los cantos; las lajas bajas pintadas de suelo la llevan entera
    const alto = (x, z) => {
      const p = sobre(x, z), s = suelo(x, z);
      if (!p || p.y < s - 0.02) return s;
      if (p.piel === 'tierra') return p.y - 60;      // la tierra, pelada
      if (p.piel === 'verde' && p.y - s < 0.55) return p.y;
      if (!p.grande) return p.y - 60;
      const canto = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([dx, dz]) => p.y - pisado(x + dx * 1.4, z + dz * 1.4) > 0.4);
      return canto ? p.y - 60 : p.y;
    };
    const rocaEn = [[-18, -3, 5], [rioU(-18), -18, 5], [-3, 1.2, 1.7], [-5, -9.5, 3.8]].map(([u, v, r]) => [...mundo(u, v), r]);
    return {
      mallas, alto,
      sinHierba: (x, z) => dLineas([CAMINO], x, z) < 2.6 || nivelAgua(x, z) > -50 || arranque(x, z) > 0.05 ||rocaEn.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r),
      crece: (x, z) => Math.hypot(x - S.x, z - S.z) < S.r + 3,
    };
  }
  const inicio = [...mundo(-8, 20), ...mundo(-9, 10)];
  return { S, dentro, altura, nivelAgua, pesos, suelta, construir, inicio, base: (h) => { H = h; } };
}

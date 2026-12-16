// ESPUMA EN PIEDRAS Y POSTES (8-dic, el autor; idea del agua «anime» de cortiz2894, hecha a nuestra manera y sin su código).
// Como las piedras no se mueven, se calcula UNA vez al cargar la línea por donde cada una corta el agua y se dibuja ahí una cinta blanca
// de canto duro. En marcha cuesta una sola llamada de dibujo. Late a saltos si «Movimiento a saltos» está puesto.
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';

const CELDA = 2;

export function crearEspuma({ scene, excluir }) {
  scene.updateMatrixWorld(true);
  // 1. altura del agua DIBUJADA: sus triángulos (los que llevan aHondo), en una rejilla
  const clave2 = (i, j) => (i + 4096) * 8192 + j + 4096, todo = new THREE.Box3();
  // ¿el triángulo a-b-c llega a la altura del agua de su zona? (descarta casi todo sin cuentas caras)
  const roza = () => {
    const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
    for (const v of [a, b, c]) { const q = rejilla.get(clave2(Math.floor(v.x / CELDA), Math.floor(v.z / CELDA))); if (q && y0 <= q.max + 0.01 && y1 >= q.min - 0.01) return true; }
    return false;
  };
  const rejilla = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
  const cuantos = (geo) => (geo.index ? geo.index.count : geo.getAttribute('position').count);
  const tris = (geo, matriz, f, desde = 0, hasta = cuantos(geo)) => {
    const p = geo.getAttribute('position'), ix = geo.index;
    for (let i = desde; i + 2 < hasta; i += 3) {
      a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(matriz); b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(matriz); c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(matriz);
      f();
    }
  };
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry.getAttribute('aHondo')) return;
    tris(o.geometry, o.matrixWorld, () => {
      const t = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];
      for (let i = Math.floor(Math.min(a.x, b.x, c.x) / CELDA); i <= Math.floor(Math.max(a.x, b.x, c.x) / CELDA); i++)
        for (let j = Math.floor(Math.min(a.z, b.z, c.z) / CELDA); j <= Math.floor(Math.max(a.z, b.z, c.z) / CELDA); j++) {
          const k = clave2(i, j); let q = rejilla.get(k); if (!q) rejilla.set(k, q = { t: [], min: 1e9, max: -1e9 });
          q.t.push(t); q.min = Math.min(q.min, a.y, b.y, c.y); q.max = Math.max(q.max, a.y, b.y, c.y); todo.expandByPoint(a).expandByPoint(b).expandByPoint(c);
        }
    });
  });
  const agua = (x, z) => {
    let alto = null;
    for (const t of rejilla.get(clave2(Math.floor(x / CELDA), Math.floor(z / CELDA)))?.t || []) {
      const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-9) continue;
      const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, v = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d, w = 1 - u - v;
      if (u < -0.001 || v < -0.001 || w < -0.001) continue;
      const y = u * t[1] + v * t[4] + w * t[7]; if (alto === null || y > alto) alto = y;
    }
    return alto;
  };
  // 2. por dónde corta el agua cada cosa quieta
  const pos = [], dir = [], lado = [], idx = [];
  const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cortes = [new THREE.Vector3(), new THREE.Vector3()];
  let tramos = 0;
  const cinta = (p, q, dx, dz) => {
    const k = pos.length / 3, largo = Math.hypot(q.x - p.x, q.z - p.z) || 1, ex = (q.x - p.x) / largo * 0.03, ez = (q.z - p.z) / largo * 0.03;      // un pelín más larga: sin huecos entre tramos
    for (const [r, s] of [[p, -1], [q, 1]]) for (const l of [0, 1]) { pos.push(r.x + ex * s, r.y, r.z + ez * s); dir.push(dx, dz); lado.push(l); }
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    tramos++;
  };
  const caja = new THREE.Box3();
  const cerca = (geo, matriz) => { if (!geo.boundingBox) geo.computeBoundingBox(); return caja.copy(geo.boundingBox).applyMatrix4(matriz).intersectsBox(todo); };
  const cortar = () => {
    if (!roza()) return;
    const h0 = agua(a.x, a.z), h1 = agua(b.x, b.z), h2 = agua(c.x, c.z), hs = [h0, h1, h2].filter((h) => h !== null);
    if (!hs.length) return;
    const medio = hs.reduce((s, h) => s + h, 0) / hs.length, vs = [a, b, c], d = vs.map((v, i) => v.y - ([h0, h1, h2][i] ?? medio));
    let k = 0;
    for (let i = 0; i < 3 && k < 2; i++) { const j = (i + 1) % 3; if ((d[i] > 0) !== (d[j] > 0)) cortes[k++].lerpVectors(vs[i], vs[j], d[i] / (d[i] - d[j])); }
    if (k < 2) return;
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
    const l = Math.hypot(n.x, n.z); if (l < 0.25) return;      // casi tumbado: no es un canto
    for (const p of cortes) { const h = agua(p.x, p.z); if (h === null) return; p.y = h + 0.025; }
    cinta(cortes[0], cortes[1], n.x / l, n.z / l);
  };
  // trabajos pendientes: se reparten entre fotogramas para no dar un tirón al empezar
  const cola = [], TROZO = 1800;
  const encolar = (geo, matriz) => { if (!cerca(geo, matriz)) return; const m = matriz.clone(), n3 = cuantos(geo); for (let i = 0; i < n3; i += TROZO) cola.push([geo, m, i, Math.min(n3, i + TROZO)]); };
  scene.traverse((o) => {
    if (!o.isMesh || excluir.has(o) || o.userData.terreno || o.isSkinnedMesh || (o.isInstancedMesh && !o.frustumCulled)) return;      // las partículas (sueltas por el aire) no cuentan
    const m = o.material, g = o.geometry;
    if (!m || Array.isArray(m) || m.isShaderMaterial || m.transparent || g.getAttribute('aHondo') || g.getAttribute('aMece') || !g.getAttribute('position')) return;
    if (!o.isInstancedMesh) return encolar(g, o.matrixWorld);
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, I); encolar(g, M.multiplyMatrices(o.matrixWorld, I)); }
  });
  const geo = new THREE.BufferGeometry();
  const uT = { value: 0 };
  const mat = patchCurvature(new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide }));
  const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => clave + '|espuma';
  mat.onBeforeCompile = (s, r) => {
    antes.call(mat, s, r);
    s.uniforms.uEspumaT = uT;
    s.vertexShader = 'attribute vec2 aDir; attribute float aLado; uniform float uEspumaT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float late = 0.5 + 0.5 * sin( uEspumaT * 3.1 + position.x * 5.0 + position.z * 4.0 );
      transformed.xz += aDir * mix( -0.03, 0.09 + 0.08 * late, aLado );`);
  };
  const malla = new THREE.Mesh(geo, mat); malla.renderOrder = 3; malla.matrixAutoUpdate = false; malla.frustumCulled = false;
  let reloj = 0, hecha = false, quiere = true; malla.visible = false;
  scene.add(malla);
  // calcula durante unos milisegundos; al acabar monta la cinta
  const avanzar = (ms) => {
    const fin = performance.now() + ms;
    while (cola.length && performance.now() < fin) { const [g, m, i0, i1] = cola.pop(); tris(g, m, cortar, i0, i1); }
    if (cola.length) return;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 2)); geo.setAttribute('aLado', new THREE.Float32BufferAttribute(lado, 1)); geo.setIndex(idx);
    hecha = true; malla.visible = quiere && tramos > 0;
  };
  return {
    get tramos() { return tramos; }, get lista() { return hecha; }, malla, avanzar,
    actualizar(dt) { if (!hecha) avanzar(3); reloj += dt; const sal = globalThis.RC_SALTOS || 0; uT.value = sal ? Math.floor(reloj * sal) / sal : reloj; },
    ver(si) { quiere = si; malla.visible = si && hecha && tramos > 0; },
  };
}

// BOSQUE DE PINOS (13-dic): el bosque entero en 20 llamadas, con dos versiones de cada árbol.
//  · CERCA: el modelo completo, instanciado (una llamada por modelo para la madera y otra para las agujas, más sus sombras).
//  · LEJOS: versión simple de cada árbol (tronco de 5 caras, ramas de 3 triángulos y tres pinceladas por mata), TODAS fundidas en 2 llamadas y sin sombra.
// Cada árbol lejano se esconde solo en la tarjeta gráfica cuando su versión completa entra en el radio CERCA.
import * as THREE from 'three';
import { pinoPintado, madera, agujas } from './pinopintado.js';
import { pinoRamas } from './pinoramas.js';
import { mallaDura } from './colision.js';

export const CERCA = 60;      // unidades desde la cámara (8 u = 1 m a escala del juego)
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const azar = (semilla) => { let s = semilla; return (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647); };

// los cinco modelos: cómo se hacen, cuánto sitio piden junto al camino y si la madera proyecta sombra
// (los dos pequeños no la proyectan: así salen las 20 llamadas justas)
export const MODELOS = [
  { crear: () => pinoPintado(), hueco: 6, sombraTronco: true },
  { crear: () => pinoRamas(), hueco: 8, sombraTronco: true },
  { crear: () => pinoRamas({ alto: 15, semilla: 19, base: 'trenzado' }), hueco: 6, sombraTronco: true },
  { crear: () => pinoRamas({ alto: 11, semilla: 43, base: 'ese' }), hueco: 7, sombraTronco: false },
  { crear: () => pinoRamas({ alto: 7.5, semilla: 61, base: 'curvo' }), hueco: 6, sombraTronco: false },
];

// ---------- materiales de lejos: los mismos, pero el árbol que ya se ve completo se descarta
export const uFoco = { value: new THREE.Vector2(1e6, 1e6) }, uCerca = { value: CERCA };
// el shader propio de cada uno, guardado antes de que el visor le añada la curva del horizonte (si no, se curvaría dos veces)
const propioMadera = madera.onBeforeCompile, propioAgujas = agujas.onBeforeCompile;
function deLejos(propio, clave, props) {
  const m = new THREE.MeshStandardMaterial(props);
  m.onBeforeCompile = (sh, r) => {
    propio(sh, r);
    sh.uniforms.uFoco = uFoco; sh.uniforms.uCerca = uCerca;
    sh.vertexShader = 'attribute vec2 aDonde; uniform vec2 uFoco; uniform float uCerca;\n' +
      sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  if (distance(aDonde, uFoco) < uCerca) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);');
  };
  m.customProgramCacheKey = () => clave;
  return m;
}
// se crean al usarlos (curvarTodo los parchea una sola vez)
let lejosM = null, lejosA = null;
const materialesLejos = () => {
  if (!lejosM) {
    lejosM = deLejos(propioMadera, 'pino_madera_lejos', { vertexColors: true, roughness: 0.95, metalness: 0 });
    lejosA = deLejos(propioAgujas, 'pino_agujas_lejos', { roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  }
  return [lejosM, lejosA];
};

// ---------- geometría de lejos: un árbol (perfil del modelo) puesto en un sitio
export function nuevoSaco() { return { pos: [], nor: [], col: [], uv: [], corte: [], idx: [], madonde: [], hp: [], hn: [], esq: [], huv: [], tono: [], hi: [], hdonde: [] }; }
export function anadirLejos(S, P, x, z, giro, donde, semilla, alto = 0, talla = 1) {
  const rnd = azar(semilla), H = P.alto;
  const poner = (p) => p.clone().multiplyScalar(talla).applyAxisAngle(Y, giro).add(V(x, alto, z));
  const vert = (p, n, c, u, v) => { S.pos.push(p.x, p.y, p.z); S.nor.push(n.x, n.y, n.z); S.col.push(c, c, c); S.uv.push(u, v); S.corte.push(0); S.madonde.push(...donde); return S.pos.length / 3 - 1; };
  // tronco: 5 caras, 5 anillos
  let antes = null;
  [[-0.3, 2.3], [1.6, 1.35], [H * 0.3, 1], [H * 0.66, 1], [H * 0.97, 1]].forEach(([y, abre]) => {
    const o = P.eje(Math.max(0.2, y)), R = P.radio(Math.max(0.2, y)) * abre;
    const anillo = Array.from({ length: 6 }, (_, k) => {
      const a = (k % 5) * Math.PI * 2 / 5, n = V(Math.cos(a), 0, Math.sin(a));
      return vert(poner(V(o.x + n.x * R, y, o.z + n.z * R)), n.clone().applyAxisAngle(Y, giro), y < 2 ? 0.75 : 1, k / 5, y / 4.6);
    });
    if (antes) for (let k = 0; k < 5; k++) S.idx.push(antes[k], anillo[k + 1], antes[k + 1], antes[k], anillo[k], anillo[k + 1]);
    antes = anillo;
  });
  P.matas.forEach(([c, R], i) => {
    // rama: una pirámide de tres caras desde el tronco hasta la mata (en una de cada dos)
    if (i % 2 === 0) {
      const y = Math.max(1, Math.min(H * 0.96, c.y - R * 0.8)), o = P.eje(y), r = P.radio(y) * 0.5;
      const punta = vert(poner(c), V(0, 1, 0), 1, 0.5, 1);
      const base = Array.from({ length: 3 }, (_, k) => { const a = k * Math.PI * 2 / 3, n = V(Math.cos(a), 0, Math.sin(a)); return vert(poner(V(o.x + n.x * r, y, o.z + n.z * r)), n.clone().applyAxisAngle(Y, giro), 1, k / 3, 0); });
      for (let k = 0; k < 3; k++) S.idx.push(base[k], punta, base[(k + 1) % 3]);
    }
    // mata: tres pinceladas grandes
    for (const lado of [-1, 0, 1]) {
      const a = rnd(0, 6.28), p = poner(c.clone().add(V(Math.cos(a) * R * 0.5 * lado, R * (lado ? 0.04 * lado : 0.24), Math.sin(a) * R * 0.5 * lado)));
      const n = V(Math.cos(a) * 0.3 * lado, 0.6, Math.sin(a) * 0.3 * lado).normalize(), ancho = R * rnd(0.8, 0.96);
      const t = 0.56 + (c.y / H * 22 - 15) / 30 + rnd(-0.1, 0.12), brillo = rnd(0.9, 1.1), pincel = Math.floor(rnd(0, 2.999)), i0 = S.hp.length / 3;
      for (const [ex, ez] of [[-1.9, -0.55], [1.9, -0.55], [0, 1.25]]) {
        S.hp.push(p.x, p.y, p.z); S.hn.push(n.x, n.y, n.z); S.esq.push(ex * ancho * talla, ez * ancho * talla); S.huv.push((ex + 1) / 2, (ez + 0.55) / 1.1); S.tono.push(t, brillo, pincel); S.hdonde.push(...donde);
      }
      S.hi.push(i0, i0 + 1, i0 + 2);
    }
  });
}
export function mallasLejos(S) {
  const atr = (g, n, d, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, k));
  const [mm, ma] = materialesLejos();
  const g = new THREE.BufferGeometry();
  atr(g, 'position', S.pos, 3); atr(g, 'normal', S.nor, 3); atr(g, 'color', S.col, 3); atr(g, 'aUv', S.uv, 2); atr(g, 'aCorte', S.corte, 1); atr(g, 'aDonde', S.madonde, 2);
  atr(g, 'aMece', new Float32Array(S.pos.length / 3), 1); g.setIndex(S.idx);
  const h = new THREE.BufferGeometry();
  atr(h, 'position', S.hp, 3); atr(h, 'normal', S.hn, 3); atr(h, 'aEsq', S.esq, 2); atr(h, 'aUv', S.huv, 2); atr(h, 'aTono', S.tono, 3); atr(h, 'aDonde', S.hdonde, 2);
  atr(h, 'aMece', new Float32Array(S.hp.length / 3), 1); h.setIndex(S.hi);
  return [new THREE.Mesh(g, mm), new THREE.Mesh(h, ma)].map((m) => { m.frustumCulled = false; m.userData.mapa = null; return m; });
}

// ---------- comparación: cada modelo completo (delante) y su versión de lejos (detrás)
export function pinosDeLejos() {
  const g = new THREE.Group(), S = nuevoSaco();
  MODELOS.forEach((modelo, i) => {
    const a = modelo.crear(), x = (i - 2) * 17;
    a.position.set(x, 0, 8); g.add(a);
    anadirLejos(S, a.userData.perfil, x + 8.5, -14, 0, [1e6, 0], 11 + i);
  });
  g.add(...mallasLejos(S));
  g.userData = { sitio: { x: 0, z: -12, giro: 0 }, vista: { dist: 100, alto: 8 }, cocheEn: { x: 4, z: 3, giro: -2.3 } };
  return g;
}

// ---------- el bosque
const CAMINO = new THREE.CatmullRomCurve3([[-18, 108], [-30, 62], [-6, 34], [18, 6], [6, -30], [30, -62], [14, -108]].map(([x, z]) => V(x, 0, z)));

export function bosqueEntero({ semilla = 5 } = {}) {
  const rnd = azar(semilla), g = new THREE.Group();
  const eje = CAMINO.getSpacedPoints(240);
  const alCamino = (x, z) => Math.sqrt(eje.reduce((m, p) => Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2), 1e9));
  // sitios: rejilla desordenada de 15 u, sin árboles en el camino (7 u a cada lado, más lo que abre cada base)
  const arboles = [], CELDA = 15;
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      for (let intento = 0; intento < 4; intento++) {
        const x = i * CELDA + rnd(-6.5, 6.5), z = j * CELDA + rnd(-6.5, 6.5), m = Math.floor(rnd(0, 4.999));
        if (Math.abs(x) > 100 || Math.abs(z) > 100 || alCamino(x, z) < 7 + MODELOS[m].hueco * 0.55 || arboles.some((a) => Math.hypot(a.x - x, a.z - z) < 10.5)) continue;
        if (rnd() > 0.1) arboles.push({ x, z, m, giro: rnd(0, 6.28) });      // algún claro
        break;
      }
    }
  }
  const S = nuevoSaco(), cerca = [], q = new THREE.Quaternion(), M = new THREE.Matrix4(), uno = V(1, 1, 1);
  MODELOS.forEach((modelo, m) => {
    const proto = modelo.crear(), mios = arboles.filter((a) => a.m === m);
    if (!mios.length) return;
    const matrices = mios.map((a) => M.compose(V(a.x, 0, a.z), q.setFromAxisAngle(Y, a.giro), uno).clone());
    const mallas = proto.children.map((orig, k) => {
      const inst = new THREE.InstancedMesh(orig.geometry, orig.material, mios.length);
      inst.castShadow = k === 1 || modelo.sombraTronco; inst.receiveShadow = k === 0; inst.customDepthMaterial = orig.customDepthMaterial;
      inst.frustumCulled = false; inst.count = 0; inst.userData.mapa = null; g.add(inst);
      return inst;
    });
    mios.forEach((a, i) => anadirLejos(S, proto.userData.perfil, a.x, a.z, a.giro, [a.x, a.z], 100 + m * 37 + i));
    cerca.push({ mios, matrices, mallas, geo: mallaDura(proto) });
  });
  g.add(...mallasLejos(S));

  // el camino pintado en el suelo (en el juego lo pinta el terreno: no cuenta en las 20)
  const pos = [], idx = [];
  eje.forEach((p, i) => {
    const t = eje[Math.min(i + 1, eje.length - 1)].clone().sub(eje[Math.max(i - 1, 0)]).normalize(), lado = V(t.z, 0, -t.x);
    for (let k = 0; k <= 8; k++) { const s = k / 4 - 1, w = p.clone().addScaledVector(lado, s * (6 + 0.6 * Math.sin(i * 0.37 + s * 2))); pos.push(w.x, 0.08, w.z); }
    if (i) for (let k = 0; k < 8; k++) { const a = (i - 1) * 9 + k, b = i * 9 + k; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  });
  const gc = new THREE.BufferGeometry();
  gc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gc.setIndex(idx); gc.computeVertexNormals();
  if (gc.attributes.normal.getY(0) < 0) { idx.reverse(); gc.setIndex(idx); gc.computeVertexNormals(); }
  const camino = new THREE.Mesh(gc, new THREE.MeshLambertMaterial({ color: 0x8a5c38, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  camino.material.onBeforeCompile = (sh) => {      // la misma sombra azulada que el suelo (si no, sale negra)
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow ds = directionalLightShadows[ 0 ];
      float sombraSol = getShadow( directionalShadowMap[ 0 ], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[ 0 ] );
      outgoingLight = mix( outgoingLight * vec3( 0.9, 1.0, 1.25 ) + vec3( 0.006, 0.018, 0.05 ), outgoingLight, sombraSol );
      outgoingLight = max( outgoingLight, diffuseColor.rgb * vec3( 0.46, 0.6, 0.98 ) + vec3( 0.012, 0.028, 0.08 ) );
    #endif
    #include <opaque_fragment>`);
  };
  camino.material.customProgramCacheKey = () => 'camino_bosque';
  camino.receiveShadow = true; camino.userData.mapa = null; g.add(camino);

  // reparto cerca / lejos según dónde esté la cámara (solo se rehace al moverse)
  const hecho = new THREE.Vector2(1e9, 1e9);
  const actualizar = (camara) => {
    const x = camara.position.x, z = camara.position.z;
    uFoco.value.set(x, z);
    if (Math.hypot(x - hecho.x, z - hecho.y) < 0.01) return;
    hecho.set(x, z);
    for (const c of cerca) {
      let n = 0;
      c.mios.forEach((a, i) => { if (Math.hypot(a.x - x, a.z - z) < CERCA) { for (const malla of c.mallas) malla.setMatrixAt(n, c.matrices[i]); n++; } });
      for (const malla of c.mallas) { malla.count = n; malla.instanceMatrix.needsUpdate = true; }
    }
  };

  const p = CAMINO.getPointAt(0.33), t = CAMINO.getTangentAt(0.33);
  g.userData = { sitio: { x: 0, z: 0, giro: 0 }, vista: { dist: 130, alto: 4 }, cocheEn: { x: p.x, z: p.z, giro: Math.atan2(t.x, t.z) }, actualizar, arboles: arboles.length, duros: cerca.map((k) => ({ geo: k.geo, matrices: k.matrices })) };
  return g;
}

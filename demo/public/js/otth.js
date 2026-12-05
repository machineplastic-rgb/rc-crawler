// ESTILO «OVER THE HILL» (30-nov, prueba pedida por el autor con un prompt de Funselektor): día soleado cálido SIN niebla, pradera de hierba densa con viento y aplastada por el coche,
// y polen flotando. Se activa con  ?otth=1  (sin el parámetro el juego queda como siempre). El polvo de las ruedas ya lo hace efectos.js (verano: polvo en el camino).
// CONSTANTES AJUSTABLES (todo en OTTH_CFG; recarga la página tras cambiarlas):
//   colores/intensidades de luz y cielo · hierba: cantidad (densidad), radio del prado, altura, colores · radio de aplastamiento · viento · polen.
// INTEGRACIÓN: createOtth({scene, h, utils, puente}) devuelve { update(car, dt) } (main.lo llama cada fotograma) ; la hierba se coloca con la función h(x, z) del terreno.
import * as THREE from 'three';
import { patchCurvature } from './curvedWorld.js';

// ILUMINACIÓN 1 = la de siempre (por defecto) · ILUMINACIÓN 2 = esta (hierba, luz cálida, ACES). Se elige en el menú ⋮ (se recuerda en el navegador) o con ?otth=1 / ?otth=0 en la dirección.
const _p = new URLSearchParams(location.search).get('otth'); let _g = null; try { _g = localStorage.getItem('rc_ilum'); } catch (e) {}
export const OTTH = _p === '1' || (_p === null && _g === '2' && new URLSearchParams(location.search).get('anime') !== '1' && new URLSearchParams(location.search).get('botw') !== '1' && new URLSearchParams(location.search).get('pintada') !== '1');

export const OTTH_CFG = {
  // --- luz y cielo (las usa ambiente.js) ---
  hora: 14,
  sunColor: 0xfff1d0, sunI: 2.1,               // sol cálido crema
  hemiSky: 0x6eb5ff, hemiGround: 0x8c7a5b, hemiI: 1.25,   // relleno: cielo claro / rebote de tierra cálida
  skyTop: 0x3b82f6, skyMid: 0x9cc8ef, skyHorizon: 0xfef9e7,
  exposure: 1.08,                              // ACESFilmic
  // --- hierba ---
  tuftos: 2600,                                // número de mechones (1 draw call); más = más densa, pero más coste en móvil
  radioPrado: 32,                              // m alrededor del coche donde hay hierba (se desvanece en el borde)
  alto: 0.5, ancho: 1.4,                      // tamaño de un mechón (m) antes de la variación aleatoria
  colorBase: 0x58762c, colorPunta: 0x8cd650,   // base ocre-verdosa (se funde con el suelo) -> punta dorada
  radioAplastar: 2.7,                          // m desde el centro del coche donde la hierba se echa abajo y hacia fuera
  fuerzaViento: 1.0,                           // 0 = sin viento
  // --- reparto (30-nov): hierba en MANCHAS (no por todo) y de tamaños variados ---
  parches: 0.5,                                // 0 = sin hierba · 1 = por todas partes; umbral del ruido de manchas (más alto = menos hierba)
  escalaManchas: 0.035,                        // tamaño de las manchas (menor = manchas más grandes)
  tamMin: 0.45, tamMax: 1.9,                   // variación de tamaño de cada mechón
  // --- polen ambiental ---
  polen: 150, colorPolen: 0xfffbeb,
};

function mechon(C) {
  // 3 anillos de hojas triangulares anchas; color por vértice (base -> punta); normales hacia arriba para que se iluminen como el suelo
  let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pos = [], col = [], nor = [], b = new THREE.Color(C.colorBase), t = new THREE.Color(C.colorPunta), c = new THREE.Color();
  for (const [n, rb, lean, hh] of [[9, 0.5, 0.5, 0.95], [7, 0.32, 0.26, 1.0], [4, 0.1, 0.08, 1.05]]) for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + rnd() * 0.6, w = 0.14 + rnd() * 0.08, hg = hh * (0.75 + rnd() * 0.4), l = lean * (0.7 + rnd() * 0.6), r = rb * (0.8 + rnd() * 0.4);
    const cx = Math.cos(a0) * r, cz = Math.sin(a0) * r, tx = Math.cos(a0 + 0.25) * (r + l), tz = Math.sin(a0 + 0.25) * (r + l), px = -Math.sin(a0) * w, pz = Math.cos(a0) * w, k = 0.88 + rnd() * 0.24;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, tx, hg, tz);
    c.copy(b).multiplyScalar(k); col.push(c.r, c.g, c.b, c.r, c.g, c.b); c.copy(t).multiplyScalar(k); col.push(c.r, c.g, c.b);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function createOtth({ scene, h, utils = {}, puente = null, cfg = OTTH_CFG, sunDir = null }) {
  const C = cfg, N = matchMedia('(pointer: coarse)').matches ? Math.round(C.tuftos * 0.65) : C.tuftos, R = C.radioPrado, S = R * 2;   // en móvil, un 35 % menos de mechones
  const U = { uTime: { value: 0 }, uVehiclePos: { value: new THREE.Vector3() }, uCrushR: { value: C.radioAplastar }, uFadeR: { value: R }, uWind: { value: C.fuerzaViento }, uSunXZ: { value: new THREE.Vector2(0.5, 0.5) }, uBrillo: { value: C.brillo || 0 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  patchCurvature(mat);
  const curv = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    curv(shader);
    Object.assign(shader.uniforms, U);
    shader.vertexShader = 'uniform float uTime; uniform vec3 uVehiclePos; uniform float uCrushR; uniform float uFadeR; uniform float uWind; uniform vec2 uSunXZ; varying float vSheen;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 iO = vec3( instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2] );
      float iS = max( instanceMatrix[0][0], 0.001 );
      float hT = clamp( transformed.y, 0.0, 1.2 );
      // viento: olas suaves según el tiempo y la posición en el mundo
      float wv = sin( uTime * 1.5 + iO.x * 0.33 + iO.z * 0.21 ) + 0.5 * sin( uTime * 2.6 + iO.x * 0.8 - iO.z * 0.55 );
      vSheen = clamp( dot( normalize( vec2( wv * 0.12 + 0.0001, wv * 0.06 ) ), uSunXZ ), 0.0, 1.0 ) * smoothstep( 0.35, 0.95, hT ) * ( 0.55 + 0.45 * abs( wv ) );
      transformed.x += wv * 0.12 * uWind * hT * hT; transformed.z += wv * 0.06 * uWind * hT * hT;
      // aplastamiento: cerca del coche la hierba se echa abajo y hacia fuera
      vec2 dv = iO.xz - uVehiclePos.xz; float dc = length( dv );
      float fc = 1.0 - smoothstep( uCrushR * 0.45, uCrushR, dc );
      transformed.y *= 1.0 - 0.8 * fc;
      transformed.xz += normalize( dv + vec2( 0.0001 ) ) * fc * hT * 0.55 / iS;
      // desvanecido en el borde del prado (sin saltos al reciclar mechones)
      transformed *= 1.0 - smoothstep( uFadeR * 0.78, uFadeR, dc );
    `);
    shader.fragmentShader = 'uniform float uBrillo; varying float vSheen;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb += vec3( 0.34, 0.36, 0.10 ) * vSheen * uBrillo;');   // brillo en las puntas que se inclinan hacia el sol (solo Iluminación 3)
  };
  mat.customProgramCacheKey = () => 'otth-hierba';
  const mesh = new THREE.InstancedMesh(mechon(C), mat, N);
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'otth_hierba';
  // posiciones base: rejilla con ruido sobre un toro de lado S; se recolocan alrededor del coche
  let sd = 777; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const lado = Math.ceil(Math.sqrt(N)), bx = new Float32Array(N), bz = new Float32Array(N), bs = new Float32Array(N);
  for (let i = 0; i < N; i++) { const gi = i % lado, gj = (i / lado) | 0; bx[i] = ((gi + rnd()) / lado) * S; bz[i] = ((gj + rnd()) / lado) * S; bs[i] = C.tamMin + Math.pow(rnd(), 1.6) * (C.tamMax - C.tamMin); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), cero = new THREE.Matrix4().makeScale(0, 0, 0);
  const hs = (i, j) => { const k = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return k - Math.floor(k); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v; };
  const mancha = (x, z) => 0.62 * vn(x * C.escalaManchas, z * C.escalaManchas) + 0.38 * vn(x * C.escalaManchas * 2.7 + 9, z * C.escalaManchas * 2.7 + 4);   // 0..1 aprox.
  const libre = (x, z, y) => {   // sin hierba en el agua, orillas, caminos, puente, pendientes fuertes ni fuera de las manchas
    if (y < 0.3) return false;
    if (mancha(x, z) < C.parches) return false;
    if (utils.dRiver && utils.dRiver(x, z) < 5) return false;
    if (utils.pathDistance && utils.PATH_W && utils.pathDistance(x, z) < utils.PATH_W * 0.5) return false;
    if (puente && Math.abs(x - puente.x) < (puente.ancho || 4) * 0.5 + 3 && z > puente.zA - 4 && z < puente.zB + 4) return false;
    if (utils.slopeAt && utils.slopeAt(x, z) > 0.75) return false;
    return true;
  };
  let cx = 1e9, cz = 1e9;
  function colocar(x, z) {
    cx = x; cz = z;
    for (let i = 0; i < N; i++) {
      let wx = bx[i] - (x - R), wz = bz[i] - (z - R); wx -= Math.floor(wx / S) * S; wz -= Math.floor(wz / S) * S;   // envuelve en el toro: queda en [x-R, x+R)
      const px = x - R + wx, pz = z - R + wz, y = h(px, pz);
      if (!libre(px, pz, y)) { mesh.setMatrixAt(i, cero); continue; }
      p.set(px, y - 0.04, pz); sc.setScalar(bs[i] * (C.alto / 0.95) * (0.75 + 0.5 * Math.min(1, (mancha(px, pz) - C.parches) / 0.15))); sc.x *= C.ancho / 1.7 * 1.0; sc.z = sc.x; q.identity();
      m.compose(p, q, new THREE.Vector3(sc.x, sc.y, sc.z)); mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  mesh.visible = !C.sinHierba; scene.add(mesh);
  // POLEN: 200 puntitos crema que flotan despacio alrededor del coche
  const NPo = C.polen, pp = new Float32Array(NPo * 3), pv = new Float32Array(NPo * 3);
  for (let i = 0; i < NPo; i++) { pp[i * 3] = (rnd() - 0.5) * 60; pp[i * 3 + 1] = 0.5 + rnd() * 5; pp[i * 3 + 2] = (rnd() - 0.5) * 60; pv[i * 3] = (rnd() - 0.5) * 0.5; pv[i * 3 + 1] = (rnd() - 0.4) * 0.25; pv[i * 3 + 2] = (rnd() - 0.5) * 0.5; }
  // MOTAS REDONDAS (1-dic, el autor: «que no sean cuadradas, redondas, con diferentes opacidades»): un punto de WebGL se dibuja como un cuadrado, así que lleva una textura circular suave (degradado radial);
  // cada mota tiene su tamaño (attribute aSize, ×0,45–1,6 del tamaño base) y su opacidad (color con alfa, 0,25–0,9) y «respira» despacio (la opacidad sube y baja con el tiempo).
  const circulo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), g = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.92)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NPo * 3), 3));
  const pc = new Float32Array(NPo * 4), pAlfa = new Float32Array(NPo), pFase = new Float32Array(NPo), pSize = new Float32Array(NPo), cp = new THREE.Color(C.colorPolen);
  for (let i = 0; i < NPo; i++) { pAlfa[i] = 0.4 + rnd() * 0.6; pFase[i] = rnd() * 6.28; pSize[i] = 0.45 + Math.pow(rnd(), 1.6) * 1.15; pc[i * 4] = cp.r; pc[i * 4 + 1] = cp.g; pc[i * 4 + 2] = cp.b; pc[i * 4 + 3] = pAlfa[i]; }
  pg.setAttribute('color', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  const pmat = patchCurvature(new THREE.PointsMaterial({ color: 0xffffff, map: circulo, vertexColors: true, size: 0.3, sizeAttenuation: true, transparent: true, depthWrite: false, fog: false }));
  { const curva = pmat.onBeforeCompile; pmat.onBeforeCompile = (shader, renderer) => { curva(shader, renderer); shader.vertexShader = 'attribute float aSize;\n' + shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;'); }; pmat.customProgramCacheKey = () => 'curved_motas'; }
  const polen = new THREE.Points(pg, pmat); polen.frustumCulled = false; scene.add(polen);
  // COLOR SEGÚN LA HORA (2-dic): crema de día → doradas al atardecer → LUCIÉRNAGAS de noche (verde-amarillo, aditivas, con destellos). Lo da main.js con setLuz(noche, sinElevaciónSolar)
  const luz = { noche: 0, ocaso: 0 }, cCrema = new THREE.Color(C.colorPolen), cDorado = new THREE.Color(0xffc268), cLuciernaga = new THREE.Color(0xc8ff5a), cMota = new THREE.Color();
  const suave = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const setLuz = (noche, sinElev) => { luz.noche = noche; luz.ocaso = 1 - suave(0.24, 0.59, sinElev); };   // sin 14° = 0,24 · sin 36° = 0,59: los mismos ángulos que el atardecer del cielo
  let t = 0;
  function update(car, dt) {
    t += dt; U.uTime.value = t;
    const fN = suave(0.35, 0.8, luz.noche), fG = luz.ocaso * (1 - fN);
    cMota.copy(cCrema).lerp(cDorado, fG).lerp(cLuciernaga, fN);
    pmat.blending = fN > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending; pmat.size = 0.3 * (1 + 0.45 * fN);
    const tr = car.body.translation(); U.uVehiclePos.value.set(tr.x, tr.y, tr.z); if (sunDir) U.uSunXZ.value.set(sunDir.x, sunDir.z).normalize();
    if (!C.sinHierba && Math.hypot(tr.x - cx, tr.z - cz) > 1.5) colocar(tr.x, tr.z);   // sinHierba: la hierba la pone hierbaAnime.js (solo queda el polen)
    const a = pg.attributes.position.array;
    for (let i = 0; i < NPo; i++) {
      const k = i * 3; pp[k] += pv[k] * dt + Math.sin(t * 0.7 + i) * 0.1 * dt; pp[k + 1] += pv[k + 1] * dt; pp[k + 2] += pv[k + 2] * dt;
      if (pp[k + 1] > 5.5) pp[k + 1] = 0.5; if (pp[k + 1] < 0.4) pp[k + 1] = 5.4;
      if (pp[k] > 30) pp[k] -= 60; if (pp[k] < -30) pp[k] += 60; if (pp[k + 2] > 30) pp[k + 2] -= 60; if (pp[k + 2] < -30) pp[k + 2] += 60;   // envuelto alrededor del coche
      a[k] = tr.x + pp[k]; a[k + 1] = tr.y + pp[k + 1]; a[k + 2] = tr.z + pp[k + 2];
    }
    pg.attributes.position.needsUpdate = true;
    for (let i = 0; i < NPo; i++) {
      const dia = pAlfa[i] * (0.6 + 0.4 * Math.sin(t * 0.7 + pFase[i]));                                   // de día respiran: opacidad que sube y baja
      const destello = Math.pow(Math.max(0, Math.sin(t * (0.45 + 0.9 * (pFase[i] / 6.28)) + pFase[i] * 3.1)), 5);   // de noche, luciérnagas: apagadas casi siempre y un destello suave
      pc[i * 4] = cMota.r; pc[i * 4 + 1] = cMota.g; pc[i * 4 + 2] = cMota.b;
      pc[i * 4 + 3] = dia * (1 - fN) + (0.05 + 0.95 * destello) * fN;
    }
    pg.attributes.color.needsUpdate = true;
  }
  return { update, setLuz, mesh, polen, U, cfg: C };
}

// Modelo visual del FJ40 amarillo (RC CARS\coche_amarillo.glb, 28-nov). Paso 1: carrocería, ejes y amortiguadores quietos en su sitio;
// solo las 4 ruedas se mueven con la suspensión de Rapier (sync). Luces, golpe, antena y ejes articulados vienen en pasos siguientes.
// El GLB está en el marco del modelo (Z arriba, frente −Y, izquierda +X, unidades del GLB): se pasa al marco del juego (Y arriba, morro +Z, metros).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPEC, GRAVITY } from './crawlerVehicle.js';
import { LucesCoche } from './luces_coche.js';
import { GolpeCoche } from './golpe_coche.js';
import { AntenaFlexible } from './antena_fisica.js';
import { patchCurvature } from './curvedWorld.js';

const HUB = new THREE.Vector3(0, 11.55, 130.4);   // punto del modelo que pasa a ser el origen: centro entre ejes a la altura del eje

// 28-nov (el autor: «esa piececita gris en la luz»): en la malla de vértices-color («plastico») hay una pieza gris de ~22 triángulos pegada al borde interior de cada faro de esquina
// (|x| 64-69, y -184..-175, z -64..-53 en unidades del GLB). Se quita al cargar, sin tocar el GLB original.
function quitarPiezaGrisDeLosFaros(src) {
  const root = src.getObjectByName('coche') || src; src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), c = new THREE.Vector3();
  let quitados = 0;
  src.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'plastico' || !o.geometry.attributes.color) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, col = g.attributes.color, M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const keep = [];
    for (let t = 0; t < p.count / 3; t++) {
      c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(p, t * 3 + j).applyMatrix4(M)); c.multiplyScalar(1 / 3);
      const gris = col.getX(t * 3) > 0.38 && col.getX(t * 3) < 0.65 && Math.abs(col.getX(t * 3) - col.getY(t * 3)) < 0.02;
      const zona = c.y < -174.5 && c.y > -184.5 && c.z > -64.5 && c.z < -52.5, ax = Math.abs(c.x);
      // el faro izquierdo la lleva en el borde interior (|x| 64-69) y el derecho en el exterior (|x| 79,5-82,5): no son simétricos
      if (gris && zona && ((ax > 63.5 && ax < 69.5 && c.x > 0) || (ax > 79.5 && ax < 82.5 && c.x < 0))) quitados++; else keep.push(t);
    }
    if (keep.length === p.count / 3) return;
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], n = 3 * a.itemSize, arr = new a.array.constructor(keep.length * n);
      keep.forEach((t, i) => { for (let j = 0; j < n; j++) arr[i * n + j] = a.array[t * n + j]; });
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    out.computeBoundingBox(); out.computeBoundingSphere(); o.geometry = out;
  });
  return quitados;
}

// 29-nov (el autor: «alargar la baca y que la carga se mueva más sin traspasarla»): los carriles de la baca terminaban en y=173 y la escalera trasera engancha en y=190-199.
// Se estiran por detrás los vértices del bastidor de la baca (malla de vértices-color de la carrocería, z 83-100, y>150) para que su travesaño trasero quede en la escalera.
// Unidades del GLB. La carga queda ENCIMA de los travesaños (antes estaba hundida 16 u dentro de ellos y cualquier desplazamiento la hacía atravesarlos).
const ESCALA_CARGA = 0.95;   // 29-nov: la carga un 5 % más pequeña para que quepa con holgura y se pueda mover con el bamboleo
const BACA_ALARGAR = 0, CARGA_SUBE = 0, CARGA_ATRAS = 0;   // 29-nov: el autor pide dejar la baca COMO ANTES (probado: 27 / 14 / 4)
function alargarBaca(src, root) {
  src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3();
  let n = 0;
  src.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'plastico' || !o.geometry.attributes.color || !o.parent || o.parent.name !== 'carroceria') return;
    const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), Mi = new THREE.Matrix4().copy(M).invert();
    const p = o.geometry.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M);
      if (v.z >= 82 && v.z <= 100 && Math.abs(v.x) <= 90 && v.y > 150 && v.y <= 185) { v.y += BACA_ALARGAR; n++; }
      v.applyMatrix4(Mi); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
    }
    o.geometry = o.geometry.clone(); o.geometry.setAttribute('position', new THREE.BufferAttribute(out, 3));
    o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
  // el trozo de techo crema venía dentro del nodo de la carga: se saca para que no se mueva con ella (conserva su posición en el mundo)
  const carga = src.getObjectByName('carga_baca');
  if (carga) carga.traverse((o) => { if (o.isMesh && o.material.name === 'techo') { o.userData.sacar = true; } });
  const sacar = []; src.traverse((o) => { if (o.userData.sacar) sacar.push(o); });
  for (const o of sacar) { o.userData.sacar = false; root.attach(o); }
  return n;
}

// 29-nov (el autor): la escalera trasera (montantes x -63 y -37, y 195-199, z -72..90) se BAJA ESCALA_BAJA unidades para que su extremo quede a la altura del techo crema
// (borde z≈66,6, superficie z≈71,5), se QUITA la ménsula central (z 2..9: daba en el cristal trasero) y se añade en cada montante un brazo corto que descansa sobre el techo blanco. Unidades del GLB.
const ESCALA_BAJA = 19;
function bajarEscalera(src, root) {
  src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), c = new THREE.Vector3();
  let negro = null, movidos = 0, quitados = 0;
  src.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'oscuro' || !o.parent || o.parent.name !== 'carroceria') return;
    negro = negro || o.material;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), Mi = new THREE.Matrix4().copy(M).invert();
    const keep = [];
    for (let t = 0; t < p.count / 3; t++) {
      c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(p, t * 3 + j).applyMatrix4(M)); c.multiplyScalar(1 / 3);
      const escalera = c.x > -66 && c.x < -34 && c.y > 189.5 && c.y < 200 && c.z > -75 && c.z < 92;
      if (!escalera) { keep.push([t, 0]); continue; }
      if (c.y < 195 && c.z > 0 && c.z < 11) { quitados++; continue; }            // ménsula central: fuera
      keep.push([t, -ESCALA_BAJA]); movidos++;
    }
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], n = 3 * a.itemSize, arr = new (name === 'position' ? Float32Array : a.array.constructor)(keep.length * n);   // solo la posición pasa a decimales; color y normales conservan su tipo (enteros normalizados)
      keep.forEach(([t, dz], i) => {
        for (let j = 0; j < 3 * a.itemSize; j++) arr[i * n + j] = a.array[t * n + j];
        if (name === 'position' && dz) for (let k = 0; k < 3; k++) { v.set(arr[i * n + k * 3], arr[i * n + k * 3 + 1], arr[i * n + k * 3 + 2]).applyMatrix4(M); v.z += dz; v.applyMatrix4(Mi); arr[i * n + k * 3] = v.x; arr[i * n + k * 3 + 1] = v.y; arr[i * n + k * 3 + 2] = v.z; }
      });
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized && name !== 'position'));
    }
    out.computeBoundingBox(); out.computeBoundingSphere(); o.geometry = out;
  });
  if (!negro) return { movidos, quitados };
  const top = 90 - ESCALA_BAJA;   // z del extremo de los montantes tras bajarlos
  for (const x of [-63, -37]) {   // brazo que va del extremo del montante, por encima del borde, hasta posarse en la superficie del techo
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(4, 19, 3), negro); brazo.position.set(x, 188.5, top + 1.5);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 2), negro); pad.position.set(x, 183, 72.3);
    for (const m of [brazo, pad]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
  }
  return { movidos, quitados };
}

// 29-nov (el autor: «lo que pedí reducir era la carga, no la baca»): el nodo carga_baca incluía 72 triángulos de las PATAS de la baca (z 68-82, apoyadas en el techo). Se sacan al
// chasis (no se mueven ni escalan) y solo la carga (z>=83) se reduce ESCALA_CARGA alrededor de su centro (x 0,5; y 84,5) y de su base (z 83). Unidades del GLB.
function prepararCarga(src, root) {
  const carga = src.getObjectByName('carga_baca'); if (!carga) return { patas: 0, carga: 0 };
  src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), c = new THREE.Vector3(), C0 = new THREE.Vector3(0.5, 84.5, 83);
  let patas = 0, tris = 0; const nuevos = [];
  carga.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, n = p.count / 3, M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), Mi = new THREE.Matrix4().copy(M).invert();
    const baja = [], alta = [];
    for (let t = 0; t < n; t++) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(p, t * 3 + j).applyMatrix4(M)); c.multiplyScalar(1 / 3); (c.z < 83 ? baja : alta).push(t); }
    const build = (list, escalar) => {
      const out = new THREE.BufferGeometry();
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name], k = 3 * a.itemSize, arr = new (name === 'position' ? Float32Array : a.array.constructor)(list.length * k);   // ídem: color y normales conservan su tipo
        list.forEach((t, i) => { for (let j = 0; j < k; j++) arr[i * k + j] = a.array[t * k + j]; });
        if (name === 'position' && escalar) for (let i = 0; i < list.length * 3; i++) { v.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).applyMatrix4(M).sub(C0).multiplyScalar(ESCALA_CARGA).add(C0).applyMatrix4(Mi); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
        out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized && name !== 'position'));
      }
      out.computeBoundingBox(); out.computeBoundingSphere(); return out;
    };
    if (baja.length) { const pata = o.clone(); pata.geometry = build(baja, false); o.parent.add(pata); nuevos.push(pata); patas += baja.length; }
    o.geometry = build(alta, true); tris += alta.length;
  });
  for (const m of nuevos) root.attach(m);   // las patas pasan al chasis conservando su sitio
  return { patas, carga: tris };
}

export async function loadFj40Model(K = 0.0072, scene = null) {   // K = metros por unidad del GLB (0,0072 = rueda de 36 cm, ~3,2 m de largo)
  const gltf = await new GLTFLoader().loadAsync('./assets/fj40.glb');
  const src = gltf.scene;
  const cache = new Map();
  const convert = (m) => {
    if (cache.has(m.uuid)) return cache.get(m.uuid);
    const mat = m.clone();
    if (m.name === 'glass') { mat.transparent = true; mat.opacity = Math.min(mat.opacity, 0.55); mat.depthWrite = false; }
    patchCurvature(mat);
    cache.set(m.uuid, mat);
    return mat;
  };
  quitarPiezaGrisDeLosFaros(src);
  alargarBaca(src, src.getObjectByName('coche') || src);
  src.traverse((o) => { if (o.isMesh) { o.material = convert(o.material); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

  bajarEscalera(src, src.getObjectByName('coche') || src);
  prepararCarga(src, src.getObjectByName('coche') || src);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();   // todo lo que va fijo al chasis
  const LIFT = 0.092 * (K / 0.0072);       // la carrocería se ve 6 cm más alta que el chasis físico: más hueco en los pasos de rueda (en reposo solo había 8,5 cm y al frenar la rueda entraba en el chasis)
  bodyGroup.position.y = SPEC.modelY + LIFT;    // el origen del modelo está a la altura del centro de las ruedas en reposo
  root.add(bodyGroup);
  const frame = (child) => { const g = new THREE.Group(); g.rotation.x = -Math.PI / 2; g.scale.setScalar(K); g.add(child); return g; };   // del marco del modelo al del juego
  const shifted = new THREE.Group(); shifted.position.copy(HUB); shifted.add(src);
  bodyGroup.add(frame(shifted));

  // las ruedas salen del modelo y cuelgan de los pivotes del juego (dirección en Y, giro en X)
  const wheels = [], neumaticos = [];
  for (const n of ['rueda_delantera_izq', 'rueda_delantera_dcha', 'rueda_trasera_izq', 'rueda_trasera_dcha']) {
    const node = src.getObjectByName(n);
    if (!node) throw new Error('Falta la pieza «' + n + '» en fj40.glb');
    node.removeFromParent(); node.position.set(0, 0, 0); node.rotation.set(0, 0, 0); node.scale.set(1, 1, 1);
    // 30-nov (el autor: por detrás el neumático está hueco y se ve el agua a través): tapa oscura de goma dentro del neumático, en la cara que mira al coche
    node.updateMatrixWorld(true);
    { const box = new THREE.Box3().setFromObject(node), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      const izq = n.endsWith('izq'), r = Math.max(size.y, size.z) / 2, ancho = size.x, xin = izq ? box.min.x + ancho * 0.3 : box.max.x - ancho * 0.3;
      const tapa = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 28).rotateY(Math.PI / 2), patchCurvature(new THREE.MeshLambertMaterial({ color: 0x16110c, side: THREE.DoubleSide })));
      tapa.position.set(xin, c.y, c.z); tapa.name = 'tapa_neumatico'; node.add(tapa); }
    // 30-nov: un material de neumático PROPIO por rueda (el del GLB es compartido) para que cada una se moje o se ensucie de barro por separado (efectos.js)
    node.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'neumatico') { o.material = patchCurvature(o.material.clone()); o.material.userData.rueda = wheels.length; o.material.userData.base = o.material.color.clone(); o.material.userData.rough = o.material.roughness; neumaticos[wheels.length] = o.material; } });
    const pivot = new THREE.Group(), spin = new THREE.Group();
    spin.add(frame(node)); pivot.add(spin); root.add(pivot);
    wheels.push({ pivot, spin });
  }
  // ---- paso 2 (28-nov): ejes rígidos, amortiguadores y volante siguen a la suspensión de Rapier
  // Cada eje sube a la media de sus dos ruedas y se inclina lo que pida la diferencia entre ellas; los amortiguadores (mitad inferior en el eje,
  // mitad superior en el chasis) se apuntan una a otra; el volante gira 2,2 veces lo que giran las ruedas. Unidades del GLB (z arriba, frente −y, izquierda +x).
  const ejes = [src.getObjectByName('eje_delantero'), src.getObjectByName('eje_trasero')];
  const ejeBase = ejes.map((e) => e && e.position.clone());
  const amort = [];
  src.traverse((o) => { if (o.name.startsWith('amort_inf_') && !o.name.endsWith('_malla')) amort.push([o, src.getObjectByName(o.name.replace('_inf_', '_sup_'))]); });
  const volante = src.getObjectByName('volante');
  const ejeVolante = volante ? new THREE.Vector3(...(volante.userData.eje_giro || [0, 0.929, 0.37])).normalize() : null;
  const TRACK = 166; let rest0 = SPEC.modelY + LIFT;       // el eje del modelo está a rest0 (en el marco del chasis); las ruedas en reposo están LIFT más abajo
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), qp = new THREE.Quaternion(), vn = new THREE.Vector3();
  const apuntar = (nodo, otro) => {
    const nom = nodo && nodo.userData.eje_nominal; if (!nom || !otro) return;
    nodo.getWorldPosition(va); otro.getWorldPosition(vb); vb.sub(va).normalize();
    nodo.parent.getWorldQuaternion(qp).invert(); vb.applyQuaternion(qp);
    nodo.quaternion.setFromUnitVectors(vn.set(nom[0], nom[1], nom[2]), vb); nodo.updateMatrixWorld(true);
  };
  const rise = (car, i) => (car.wheelLocal(i).y - rest0) / K;     // altura de cada rueda respecto a la posición del eje en el modelo (unidades)
  // ---- pasos 3 y 4 (28-nov): luces, golpe del capot y antena (módulos de RC CARSCOCHE_PARA_JUEGO)
  // Luces: solo las lentes brillan (luzReal:false, sin SpotLights: no recompila los shaders ni pesa en móvil). Golpe: se detecta por el cambio brusco de velocidad
  // en un fotograma (el juego no usa eventos de colisión de Rapier). Antena: la mueve la aceleración del coche en ejes del modelo.
  const luces = new LucesCoche(src, { luzReal: false });
  // BLOOM (29-nov): halos aditivos sobre cada lente (sin postproceso: barato y válido en móvil) y un FOCO real delante que ilumina pista y hierba de noche.
  const haloTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const HALOS = [['ancla_faro_', 'faro', 0xffe4b8, 1.5, -5], ['ancla_antiniebla_frontal_', 'antiniebla', 0xeaf4ff, 1.0, -5], ['ancla_antiniebla_baca_', 'baca', 0xeaf4ff, 0.9, 0],
    ['ancla_freno_', 'freno', 0xff2010, 1.0, 4], ['ancla_marcha_atras_', 'atras', 0xffffff, 0.8, 4], ['ancla_intermitente_trasero_', 'inter', 0xff8a1e, 0.8, 4]];
  const halos = [];
  src.traverse((o) => { for (const [pre, tipo, color, m, dy] of HALOS) if (o.name && o.name.startsWith(pre)) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(0, dy, 0); sp.scale.setScalar(m / K); sp.renderOrder = 6; o.add(sp); halos.push({ sp, tipo, m, lado: o.name.endsWith('-1') ? 'dcha' : 'izq' }); } });
  const foco = new THREE.SpotLight(0xffe0ae, 0, 70, 0.62, 0.75, 1.1); foco.position.set(0, 0.75, 1.5); foco.target.position.set(0, -0.9, 16); bodyGroup.add(foco, foco.target);
  const golpe = new GolpeCoche(src, { escena: scene, umbral: 4, factor: 5, parche: patchCurvature });
  if (golpe.led && golpe.led.material) patchCurvature(golpe.led.material);   // el clon del material pierde el parche de curvatura
  const antena = src.getObjectByName('antena_0') ? new AntenaFlexible(src.getObjectByName('antena_0'), { maxAngulo: 0.07, sensibilidad: 0.004 }) : null;
  const carga = src.getObjectByName('carga_baca'), cargaBase = carga ? carga.position.clone().add(new THREE.Vector3(0, CARGA_ATRAS, CARGA_SUBE)) : null;
  const cargaP = new THREE.Vector3(0.5, 84.5, 83), cargaQ = new THREE.Quaternion(), cargaE = new THREE.Euler(), cargaPos = new THREE.Vector3(), cargaT = new THREE.Vector3();   // cargaP = pivote de la carga (centro y base)
  const cargaS = [0, 1, 2, 3, 4].map((i) => ({ x: 0, v: 0, t: (tx, ty, tz, tp, tr) => [tx, ty, tz, tp, tr][i] }));   // 5 muelles: x, y, z, cabeceo, balanceo
  const estado = { luces: -1, noche: 0, throttle: 0, descanso: false };   // luces: -1 automático · 0 apagadas · 1 faros · 2 faros + antinieblas; descanso: no medir golpes (enderezado/reaparición)
  const prevV = new THREE.Vector3(), aw = new THREE.Vector3(), qi = new THREE.Quaternion(), UMBRAL_MIN = 1.6;
  let tieneV = false, cooldown = 0, tAbierto = 0, giroT = 0;
  const impacto = { ultimo: 0, total: 0 };

  function dinamica(car, dt) {
    const lv = car.body.linvel(), r = car.body.rotation();
    if (estado.descanso || !tieneV) { prevV.set(lv.x, lv.y, lv.z); tieneV = true; return; }
    // cambio de velocidad en este fotograma, sin la gravedad; lo vertical pesa menos (aterrizar no es chocar)
    const dvx = lv.x - prevV.x, dvy = lv.y - prevV.y - GRAVITY * dt, dvz = lv.z - prevV.z;
    aw.set(dvx / dt, dvy / dt, dvz / dt); prevV.set(lv.x, lv.y, lv.z);
    const dv = Math.hypot(dvx, dvz) + 0.25 * Math.abs(dvy);
    cooldown = Math.max(0, cooldown - dt);
    if (dv > UMBRAL_MIN && cooldown === 0) { golpe.impacto(dv); antena && antena.impulso((Math.random() - 0.5) * 1, (Math.random() - 0.5) * 1); cooldown = 0.5; impacto.ultimo = dv; impacto.total++; }
    // antena: aceleración del coche en ejes del modelo (x izquierda, y atrás, z arriba)
    qi.set(r.x, r.y, r.z, r.w).invert(); aw.applyQuaternion(qi);
    antena && antena.update(dt, { x: aw.x * 4, y: -aw.z * 4, z: aw.y * 4 });
    // carga de la baca (29-nov): bamboleo con 5 muelles (x, y, z, cabeceo, balanceo). Los travesaños están justo debajo: la carga NUNCA baja de su base; al inclinarse gira
    // sobre su centro y se levanta lo que sube su lado alto (semianchura 80 u, semilargo 85 u), así el lado bajo sigue apoyado. Desplazamiento lateral y longitudinal ±2 u.
    if (carga) {
      const tx = Math.max(-2, Math.min(2, -aw.x * 0.4)), ty = Math.max(-2, Math.min(2, aw.z * 0.4));
      const tp = Math.max(-0.03, Math.min(0.03, -aw.z * 0.004)), tr = Math.max(-0.03, Math.min(0.03, aw.x * 0.004));
      const tb = Math.max(0, Math.min(2.5, -aw.y * 0.2));
      const dts = Math.min(dt, 1 / 30);
      for (const s of cargaS) { const t = s.t(tx, ty, tb, tp, tr); s.v += (-70 * (s.x - t) - 5 * s.v) * dts; s.x += s.v * dts; }
      const pit = cargaS[3].x, rol = cargaS[4].x;
      const lift = Math.max(0, cargaS[2].x) + 80 * Math.abs(rol) + 85 * Math.abs(pit);
      cargaQ.setFromEuler(cargaE.set(pit, rol, 0));
      // posición del nodo: pos = P + T + R·(pos0 − P)  (gira alrededor del pivote P y luego se desplaza T)
      cargaPos.copy(cargaBase).sub(cargaP).applyQuaternion(cargaQ).add(cargaP).add(cargaT.set(cargaS[0].x, cargaS[1].x, lift));
      carga.position.copy(cargaPos); carga.quaternion.copy(cargaQ);
    }
  }

  // 12-dic: rebote al caer. Solo visual: la carrocería bota sobre un muelle poco amortiguado; la física del coche no cambia. Los ejes y amortiguadores la siguen.
  let alto = 0, bx = 0, bv = 0;
  const colocarCarroceria = () => { bodyGroup.position.y = SPEC.modelY + LIFT + alto + bx; rest0 = bodyGroup.position.y; };
  const botar = (f) => { bv = Math.min(bv, -(0.8 + 1.7 * Math.max(0, Math.min(1, f)))); };
  function rebote(dt) {
    if (!bx && !bv) return;
    for (let r = Math.min(dt, 0.05); r > 0; r -= 1 / 120) { const h = Math.min(r, 1 / 120); bv += (-260 * bx - 5.2 * bv) * h; bx += bv * h; }
    bx = Math.max(-0.12, Math.min(0.12, bx));
    if (Math.abs(bx) < 0.001 && Math.abs(bv) < 0.02) bx = bv = 0;
    colocarCarroceria();
  }
  // 12-dic: en las curvas rápidas la carrocería se inclina hacia fuera (solo visual). Nada por debajo de 4 m/s, completo desde 7; como mucho unos 6 grados.
  let inc = 0, incV = 0;
  function balanceo(car, dt) {
    const rapido = Math.max(0, Math.min(1, (Math.abs(car.speed || 0) - 4) / 3));
    const lateral = (car.speed || 0) * (car.body.angvel ? car.body.angvel().y : 0);      // aceleración hacia el centro de la curva: > 0 girando a la izquierda (el techo cae a la derecha)
    const meta = 0.1 * rapido * Math.max(-1, Math.min(1, lateral / 4.5));
    for (let r = Math.min(dt, 0.05); r > 0; r -= 1 / 120) { const h = Math.min(r, 1 / 120); incV += (-90 * (inc - meta) - 11 * incV) * h; inc += incV * h; }
    bodyGroup.rotation.z = inc;
  }
  function sync(car, dt) {
    if (dt > 0) { rebote(dt); balanceo(car, dt); }
    for (let i = 0; i < 4; i++) {
      const p = car.wheelLocal(i);
      wheels[i].pivot.position.set(p.x, p.y, p.z);
      wheels[i].pivot.rotation.y = car.wheelSteer(i);
      wheels[i].spin.rotation.x = car.vc.wheelRotation(i) || 0;
    }
    [[0, 1], [2, 3]].forEach(([l, r], e) => {
      const eje = ejes[e]; if (!eje) return;
      const zl = rise(car, l), zr = rise(car, r);
      eje.rotation.y = -Math.atan2(zl - zr, TRACK) + inc;      // + inc: los ejes no se inclinan con la carrocería
      eje.position.z = ejeBase[e].z + (zl + zr) / 2;
    });
    if (volante) volante.quaternion.setFromAxisAngle(ejeVolante, -car.wheelSteer(0) * 2.2);
    if (dt > 0) {
      dinamica(car, dt);
      // luces: faros con L; freno si se pide lo contrario a la marcha; marcha atrás al ir hacia atrás; intermitentes al girar fuerte despacio
      const th = estado.throttle, v = car.speed;
      const nivel = estado.luces < 0 ? (estado.noche > 0.42 ? 1 : 0) : estado.luces;   // -1 = automático: faros al anochecer
      luces.faros = nivel >= 1; luces.antinieblaFrontal = luces.antinieblaBaca = nivel >= 2; estado.nivel = nivel;
      luces.freno = th * v < -0.4; luces.marchaAtras = th < -0.02 && v < 0.3;
      giroT = Math.abs(car.steer) > 0.35 && Math.abs(v) < 8 ? giroT + dt : 0;
      luces.intermitente = giroT > 0.5 ? (car.steer > 0 ? 'izq' : 'dcha') : null;
      luces.update(dt);
      // halos y foco: de día se ven poco; de noche, a tope
      const noche = estado.noche, amp = 0.3 + 0.7 * noche, blink = (luces.t * 1.5) % 1 < 0.5;
      for (const h of halos) {
        let op = 0, tam = h.m;
        if (h.tipo === 'faro') op = luces.faros ? 0.85 * amp : 0;
        else if (h.tipo === 'antiniebla') op = luces.antinieblaFrontal ? 0.8 * amp : 0;
        else if (h.tipo === 'baca') op = luces.antinieblaBaca ? 0.7 * amp : 0;
        else if (h.tipo === 'freno') { op = luces.freno ? 1.0 * (0.55 + 0.45 * noche) : (luces.faros ? 0.5 * amp : 0); tam = h.m * (luces.freno ? 1.35 : 1); }
        else if (h.tipo === 'atras') op = luces.marchaAtras ? 0.75 * amp : 0;
        else if (h.tipo === 'inter') op = blink && (luces.intermitente === 'emergencia' || luces.intermitente === (h.lado === 'izq' ? 'izq' : 'dcha')) ? 0.9 : 0;
        h.sp.material.opacity += (op - h.sp.material.opacity) * Math.min(1, dt * 14); h.sp.scale.setScalar((tam * (1 + 0.25 * noche)) / K);
      }
      const objFoco = luces.faros ? 24 * (0.2 + 0.8 * noche) : 0; foco.intensity += (objFoco - foco.intensity) * Math.min(1, dt * 8);
      golpe.noche = estado.noche || 0; golpe.update(dt);
      tAbierto = golpe.abierto ? tAbierto + dt : 0;
      if (tAbierto > 12) golpe.reiniciar();    // el capot se cierra solo a los 12 s (R también lo repara)
    }
    src.updateMatrixWorld(true);
    for (const [inf, sup] of amort) { apuntar(inf, sup); apuntar(sup, inf); }
  }
  const elevar = (e) => { alto = e; colocarCarroceria(); };      // 5-dic: más hueco en los pasos de rueda (neumáticos grandes)
  return { root, sync, bodyGroup, elevar, botar, luces, halos, foco, golpe, antena, estado, impacto, neumaticos, reparar: () => { golpe.reiniciar(); tAbierto = 0; } };
}

// PIEZAS DEL VISOR dentro del EDITOR del mundo (prueba-mundo/editor.js): pinos, vallas, neumático, conos y torre, todas con colisión.
// Los pinos se colocan como «fantasmas invisibles» (sirven para colisión y para señalarlos) y aquí se dibujan todos juntos:
// cerca de la cámara el modelo completo, lejos la versión simple (piezas/bosque.js). Así 100 pinos no son 400 llamadas.
import * as THREE from 'three';
import { MODELOS, nuevoSaco, anadirLejos, mallasLejos, uFoco, CERCA } from './piezas/bosque.js';
import { mallaDura } from './piezas/colision.js';
import { uT } from './piezas/viento.js';
import { curvarTodo } from './camaras.js';
import { HAY_SENAL_PINTADA, senalPintada } from './piezas/senalpintada.js';
import { vallaTravesanos, vallaAspas, vallaTablones, vallaEstacas, vallasCircuito, vallasMuestra, neumatico, cono, conoTumbado, conosMuestra, conosEslalon, torreNiveles, SENALES, senal, banderines, banderinesTramo, moteado } from './piezas/vestidas.js';
import { pintar } from './piezas/pintado.js';
export { pintar };
import { mataPintada, arbusto, arbolHoja, pinoRojo, hojasCaidas, pintarPlanta } from './piezas/plantas.js';
export { pintarPlanta, mataPintada, curvarTodo };
import { rocaPintada } from './piezas/rocapintada.js';
import { pasarelaTablones, pasarelaRota, pasarelaCarriles, pasarelaTroncos } from './piezas/pasarelas.js';
import { posteBaliza, barril, arcoCuadros } from './piezas/meta.js';
import { HAY_POSTES, postePintado } from './piezas/postes.js';
import { arco } from './piezas/arco.js';
import { pinaCerrada } from './piezas/pinacerrada.js';
import { charco } from './piezas/charco.js';

// cada modelo de pino se construye una sola vez
const protos = [];
const proto = (i) => protos[i] || (protos[i] = (() => { const a = MODELOS[i].crear(); return { arbol: a, duro: mallaDura(a), perfil: a.userData.perfil }; })());
const oculto = new THREE.MeshBasicMaterial({ visible: false });
function hueco(i) {
  const g = new THREE.Group();
  for (const orig of proto(i).arbol.children) { const m = new THREE.Mesh(orig.geometry, oculto); m.userData.real = orig; g.add(m); }
  g.userData.pino = i; g.userData.duro = proto(i).duro;
  return g;
}

// BOSQUE EN GRUPO: varios pinos de una vez. Cada uno sigue siendo un «fantasma» suelto, así que se dibujan juntos como los demás.
function bosqueGrupo(cuantos, radio, modelos) {
  return () => {
    const o = new THREE.Group(), dentro = new THREE.Group(); o.add(dentro);
    for (let k = 0; k < cuantos; k++) {      // reparto en espiral: ni en fila ni uno encima de otro
      const r = radio * Math.sqrt((k + 0.5) / cuantos), a = k * 2.39996, h = hueco(modelos[k % modelos.length]);
      h.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); h.rotation.y = a * 1.7; h.scale.setScalar(0.82 + 0.3 * ((k * 0.618) % 1));
      dentro.add(h);
    }
    o.userData.asentar = true; o.userData.arboles = true; o.userData.duro = formaArboles(o);
    return o;
  };
}
// la colisión de un grupo de pinos: la de cada tronco, puesta en su sitio
function formaArboles(o) {
  const pos = [], idx = [], v = new THREE.Vector3();
  o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
  for (const h of o.children[0].children) {
    const d = h.userData.duro, base = pos.length / 3;
    rel.multiplyMatrices(inv, h.matrixWorld);
    for (let k = 0; k < d.pos.length; k += 3) { v.fromArray(d.pos, k).applyMatrix4(rel); pos.push(v.x, v.y, v.z); }
    for (const i of d.idx) idx.push(base + i);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

// la colisión de las demás piezas es su propia forma (de la torre, solo el nivel de cerca)
function forma(o) {
  const pos = [], idx = [], v = new THREE.Vector3();
  o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
  (function recorrer(q) {
    if (q.isLOD) return recorrer(q.levels[0].object);
    if (q.userData.sinColision) return;      // tela y cuerdas: el coche pasa
    if (q.isMesh && !q.isInstancedMesh) {
      const g = q.geometry, p = g.attributes.position, base = pos.length / 3;
      rel.multiplyMatrices(inv, q.matrixWorld);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(rel); pos.push(v.x, v.y, v.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
    }
    for (const h of q.children) recorrer(h);
  })(o);
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function pieza(hacer, asentar = false) {
  return () => {
    const o = new THREE.Group(); o.add(hacer());
    const dentro = o.children[0]; dentro.position.set(0, 0, 0); dentro.rotation.set(0, 0, 0);
    o.traverse((q) => { if (q.isMesh && q.userData.mapa) q.material.map = q.userData.mapa; });
    if (asentar) o.userData.asentar = true;
    o.userData.duro = dentro.userData.duro || forma(o);      // las pasarelas traen su superficie lisa
    return o;
  };
}

const H = 'Árboles y hojas (pintados)', M = 'Pasarelas (con colisión)', P = 'Pinos (con colisión)', A = 'Meta y pequeños del monte', V = 'Vallas (con colisión)', C = 'Conos y neumático', T = 'Torre', S = 'Señales (con colisión)', B = 'Banderines (chocan los postes)';
export const CATALOGO = [
  { id: 'arbusto', n: 'Arbusto', g: H, hacer: () => arbusto(1) },
  { id: 'hojas_caidas', n: 'Hojas caídas', g: H, hacer: () => hojasCaidas(1) },
  ...['Pino principal', 'Pino grande', 'Pino trenzado', 'Pino en ese', 'Pino curvo'].map((n, i) => ({ id: 'pino_' + i, n, g: P, hacer: () => hueco(i) })),
  { id: 'bosque_joven', n: 'Grupo: 6 pinos', g: P, col: true, hacer: bosqueGrupo(6, 16, [2, 3, 4]) },
  { id: 'bosque_entero', n: 'Grupo: 14 pinos', g: P, col: true, hacer: bosqueGrupo(14, 34, [0, 2, 1, 3, 4, 2]) },
  { id: 'roca_calida', n: 'Roca pintada (prueba)', g: A, col: true, hacer: pieza(() => rocaPintada(1.6, 0.8, 3, 'calida')) },
  { id: 'roca_malva', n: 'Roca pintada malva (prueba)', g: A, col: true, hacer: pieza(() => rocaPintada(1.6, 0.8, 9, 'malva')) },
  ...(HAY_POSTES ? [['pintado', 'poste', 'Poste pintado'], ['pintado_corto', 'poste_corto', 'Poste pintado corto'], ['pintado_alto', 'poste_alto', 'Poste pintado alto'], ['pintado_fino', 'poste_fino', 'Poste pintado fino']]
    .map(([id, modelo, n]) => ({ id: 'poste_' + id, n, g: A, col: true, hacer: pieza(() => postePintado(modelo)) })) : []),
  { id: 'pasarela_tablones', n: 'Pasarela de tablones', g: M, col: true, hacer: pieza(pasarelaTablones) },
  { id: 'pasarela_rota', n: 'Pasarela rota', g: M, col: true, hacer: pieza(pasarelaRota) },
  { id: 'pasarela_carriles', n: 'Pasarela de carriles', g: M, col: true, hacer: pieza(pasarelaCarriles) },
  { id: 'pasarela_troncos', n: 'Pasarela de troncos', g: M, col: true, hacer: pieza(pasarelaTroncos) },
  { id: 'valla_1', n: 'Valla travesaños', g: V, col: true, hacer: pieza(vallaTravesanos) },
  { id: 'valla_2', n: 'Valla aspas', g: V, col: true, hacer: pieza(vallaAspas) },
  { id: 'valla_3', n: 'Valla tablones', g: V, col: true, hacer: pieza(vallaTablones) },
  { id: 'valla_4', n: 'Valla estacas', g: V, col: true, hacer: pieza(vallaEstacas) },
  { id: 'vallas_circuito', n: 'Grupo: circuito de vallas', g: V, col: true, hacer: pieza(vallasCircuito, true) },
  { id: 'vallas_fila', n: 'Grupo: las 4 vallas', g: V, col: true, hacer: pieza(vallasMuestra, true) },
  { id: 'neumatico', n: 'Neumático', g: C, col: true, hacer: pieza(neumatico) },
  { id: 'cono_obra', n: 'Cono de obra', g: C, col: true, hacer: pieza(() => cono('obra')) },
  { id: 'cono_franjas', n: 'Cono de franjas', g: C, col: true, hacer: pieza(() => cono('franjas')) },
  { id: 'cono_tumbado', n: 'Cono tumbado', g: C, col: true, hacer: pieza(() => conoTumbado('obra')) },
  { id: 'torre', n: 'Torre', g: T, col: true, hacer: pieza(torreNiveles) },
  ...(HAY_SENAL_PINTADA ? [
    { id: 'senal_pintada_der', n: 'Roja pintada →', g: S, col: true, hacer: pieza(() => senalPintada(1)) },
    { id: 'senal_pintada_izq', n: '← Roja pintada', g: S, col: true, hacer: pieza(() => senalPintada(-1)) },
  ] : []),
  { id: 'banderines_3', n: 'Banderines: 3 postes', g: B, col: true, hacer: pieza(banderines) },
  { id: 'banderines_tronco', n: 'Tramo de troncos', g: B, col: true, hacer: pieza(() => banderinesTramo('tronco')) },
  { id: 'banderines_escuadrado', n: 'Tramo escuadrado', g: B, col: true, hacer: pieza(() => banderinesTramo('escuadrado')) },
  { id: 'banderines_rayado', n: 'Tramo rayado', g: B, col: true, hacer: pieza(() => banderinesTramo('rayado')) },
];

// curva la pieza sin perder sus materiales; los grupos apoyan cada elemento en su trozo de suelo
export function preparar(o, hMalla) {
  if (o.userData.asentar && hMalla) {
    o.updateMatrixWorld(true);
    const dentro = o.children[0], v = new THREE.Vector3();
    for (const h of dentro.children) { h.getWorldPosition(v); h.position.y = (hMalla(v.x, v.z) - o.position.y) / o.scale.y; }
    o.userData.duro = (o.userData.arboles ? formaArboles : forma)(o);
  }
  curvarTodo(o);
}
// colisión: la forma de la pieza puesta en su sitio
export function colision(o, RAPIER, world) {
  o.updateMatrixWorld(true);
  const { pos, idx } = o.userData.duro, mundo = new Float32Array(pos.length), v = new THREE.Vector3();
  for (let k = 0; k < pos.length; k += 3) v.fromArray(pos, k).applyMatrix4(o.matrixWorld).toArray(mundo, k);
  const d = RAPIER.ColliderDesc.trimesh(mundo, idx.slice());
  if (o.userData.pino !== undefined || o.userData.arboles) d.setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min); else d.setFriction(0.6);
  return world.createCollider(d).handle;
}
// el «fantasma» translúcido que sigue al cursor
export function fantasma(o) {
  o.traverse((q) => {
    if (!q.isMesh) return;
    const real = q.userData.real, m = real ? real.material : q.material;
    if (real) curvarTodo(real);
    const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey(); c.customProgramCacheKey = () => 'fantasma_' + k;
    c.transparent = true; c.opacity = 0.55; c.depthWrite = false; c.visible = true;
    q.material = c; q.castShadow = false; q.frustumCulled = false;
  });
}

// dibuja juntos los pinos colocados en «grupo»: se rehace al poner o quitar uno, y reparte cerca / lejos según la cámara
export function crearPinos({ scene, camera, grupo }) {
  const caja = new THREE.Group(); caja.name = 'editor_pinos'; scene.add(caja);
  const inst = [];      // por modelo: { mallas, lista }
  let firma = '', lejos = [], hecho = new THREE.Vector2(1e9, 1e9);
  function mallasDe(m, n) {
    const viejo = inst[m];
    if (viejo && viejo.cupo >= n) return viejo;
    if (viejo) for (const x of viejo.mallas) { caja.remove(x); x.dispose(); }
    const cupo = Math.ceil(n / 24) * 24;
    const mallas = proto(m).arbol.children.map((orig, k) => {
      const x = new THREE.InstancedMesh(orig.geometry, orig.material, cupo);
      x.castShadow = k === 1 || MODELOS[m].sombraTronco; x.receiveShadow = k === 0; x.customDepthMaterial = orig.customDepthMaterial;
      x.frustumCulled = false; x.count = 0; x.raycast = () => {};
      curvarTodo(x); caja.add(x);
      return x;
    });
    return (inst[m] = { cupo, mallas, lista: [] });
  }
  function rehacer(pinos) {
    for (const x of lejos) { caja.remove(x); x.geometry.dispose(); }
    lejos = [];
    for (const k of inst) if (k) { k.lista = []; for (const x of k.mallas) x.count = 0; }
    const S = nuevoSaco(), porModelo = MODELOS.map(() => []);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Vector3(), e = new THREE.Euler();
    pinos.forEach((o, i) => {
      o.updateWorldMatrix(true, false);
      o.matrixWorld.decompose(p, q, t); e.setFromQuaternion(q, 'YXZ');
      porModelo[o.userData.pino].push({ x: p.x, z: p.z, M: o.matrixWorld.clone() });
      anadirLejos(S, proto(o.userData.pino).perfil, p.x, p.z, e.y, [p.x, p.z], 100 + i, p.y, t.x);
    });
    porModelo.forEach((lista, m) => { if (lista.length) mallasDe(m, lista.length).lista = lista; });
    if (pinos.length) { lejos = mallasLejos(S); for (const x of lejos) { x.raycast = () => {}; curvarTodo(x); caja.add(x); } }
    hecho.set(1e9, 1e9);
  }
  function repartir() {
    const x = camera.position.x, z = camera.position.z;
    uFoco.value.set(x, z);
    if (Math.hypot(x - hecho.x, z - hecho.y) < 0.01) return;
    hecho.set(x, z);
    for (const k of inst) {
      if (!k) continue;
      let n = 0;
      for (const a of k.lista) if (Math.hypot(a.x - x, a.z - z) < CERCA) { for (const malla of k.mallas) malla.setMatrixAt(n, a.M); n++; }
      for (const malla of k.mallas) { malla.count = n; malla.instanceMatrix.needsUpdate = true; }
    }
  }
  const paso = (t) => {
    uT.value = t / 1000;
    const pinos = grupo.children.flatMap((o) => (o.userData.arboles ? o.children[0].children : o.userData.pino !== undefined ? [o] : [])), f = pinos.map((o) => o.uuid).join();
    if (f !== firma) { firma = f; rehacer(pinos); }
    repartir();
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return { caja };
}

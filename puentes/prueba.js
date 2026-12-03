// Prueba de conducción del circuito de puentes en terreno liso.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCrawler, GRAVITY, setProfile } from '../js/crawlerVehicle.js';
import { loadFj40Model } from '../js/fj40-model.js';
import { createInput } from '../js/input.js';
import { crearMando } from '../js/mando.js';
import { setHorizon } from '../js/curvedWorld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { montar, trasladar, leerCOL, crearColliders, estadoRuta, avanzarRuta, latigazo, rocasDe, ondaPuente, CIRCUITOS } from './circuito.js';

const $ = (id) => document.getElementById(id);
const DT = 1 / 120, KIT = './puentes/kit/';   // las rutas parten de public/ (ver <base>)
addEventListener('error', (e) => { $('info').textContent = 'Error: ' + e.message; });
addEventListener('unhandledrejection', (e) => { $('info').textContent = 'Error: ' + e.reason; });

await RAPIER.init();
setProfile('fj40');
const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 }); world.timestep = DT;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe0ee);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 500);
scene.add(new THREE.HemisphereLight(0xdcefff, 0x6f7a4a, 1.5));
const sol = new THREE.DirectionalLight(0xfff2da, 2.2); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.08;
scene.add(sol, sol.target);

// suelo liso con motas (para notar la velocidad y la altura)
{ const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#7f9a52'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = ['#728c46', '#8ca85c', '#96925a'][i % 3]; g.fillRect((i * 97.13) % 256, (i * 53.77 + i * i * 0.013) % 256, 3, 3); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(50, 50); t.colorSpace = THREE.SRGBColorSpace;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); suelo.receiveShadow = true; scene.add(suelo); }

// ---------------------------------------- circuito
const kit = await fetch(KIT + 'kit.json').then((r) => r.json());
const pedido = new URLSearchParams(location.search).get('c') || '12';
const OPCIONES = ['1', '2', '3', '12'], juntos = pedido === '12';
// JUNTOS (3-dic): los circuitos 1 y 2 en el mismo terreno, unidos por un paseo de tierra
const partes = (juntos ? [0, 1] : [Math.max(1, Math.min(CIRCUITOS.length, +pedido || 1)) - 1]).map((k) => {
  const datos = CIRCUITOS[k], off = juntos && k === 1 ? [75, 20] : [0, 0], circ = trasladar(montar(kit, datos.piezas), ...off);
  return { nc: k + 1, datos, circ, off, inicio: { x: (datos.salida ?? -6) + off[0], y: 1, z: off[1], yaw: Math.PI / 2 } };
});
let act = 0, { nc, datos, circ: circuito } = partes[0], eje = circuito.eje;
// arroyos: ningún soporte puede pisar el agua
const rios = partes.filter((q) => q.datos.arroyo).map((q) => new THREE.CatmullRomCurve3(q.datos.arroyo.map(([x, z]) => new THREE.Vector3(x + q.off[0], 0, z + q.off[1]))));
const puntosRio = rios.flatMap((r) => r.getSpacedPoints(500));
const enAgua = (x, z) => puntosRio.some((p) => Math.hypot(p.x - x, p.z - z) < 3.1);
// paseo entre circuitos (de momento liso)
const paseo = juntos ? new THREE.CatmullRomCurve3([[49.5, 5.5], [50, 11], [55, 13.5], [52.5, 18], [56, 21.5], [62, 20]].map(([x, z]) => new THREE.Vector3(x, 0, z))) : null;
const cols = {}, mallas = {}, loader = new GLTFLoader();
await Promise.all(Object.entries(kit.piezas).map(async ([n, d]) => {
  const buf = await fetch(KIT + d.archivo).then((r) => r.arrayBuffer());
  cols[n] = leerCOL(buf);
  const gltf = await loader.parseAsync(buf, '');
  const quitar = []; gltf.scene.traverse((o) => { if (o.name.startsWith('COL_')) quitar.push(o); else if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  quitar.forEach((o) => o.removeFromParent());
  mallas[n] = gltf.scene;
}));
const patas = [];
for (const q of partes) {
  const enRoca = new Set(q.datos.enRoca || [...Array(q.datos.rocas || 0).keys()]);
  for (const p of q.circ.patas) if (!enAgua(p.pos[0], p.pos[2])) patas.push({ ...p, enRoca: enRoca.has(p.i) });
}
const piezas = partes.flatMap((q) => q.circ.piezas);
// lo que no se mueve se junta aquí y al final se funde en pocos bloques (menos trabajo para el móvil)
const fijos = new THREE.Group();
// las patas largas se alargan SOLO por debajo: si se estira la pieza entera, las cuerdas se deforman y quedan flotando
const estiradas = {};
function patasEstiradas(nombre, sy) {
  const base = (nombre.endsWith('alta') ? 2 : 1) * kit.nivel - 0.36, h = base * sy, clave = nombre + h.toFixed(2);
  if (!estiradas[clave]) {
    const g = estiradas[clave] = mallas[nombre].clone();
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = o.geometry.clone(); const a = o.geometry.getAttribute('position');
      for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setY(i, h < 1 ? y * sy : y > base - 0.5 ? y + h - base : y * (h - 0.5) / (base - 0.5)); }
      o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
    });
  }
  return estiradas[clave].clone();
}
const ponerPieza = (p) => {
  const esPata = p.nombre.startsWith('KIT_patas');
  const m = esPata ? patasEstiradas(p.nombre, p.sy) : mallas[p.nombre].clone(); m.position.set(...p.pos); m.rotation.y = p.rumbo; if (p.sy && !esPata) m.scale.y = p.sy; fijos.add(m);
};
const seMueve = (n) => n === 'KIT_colgante' || kit.piezas[n].vaiven;
piezas.forEach((p) => { if (!seMueve(p.nombre)) ponerPieza(p); });
const balancines = crearColliders(RAPIER, world, kit, { piezas, patas }, cols);
const olas = [];
const tablas = balancines.map((b) => {
  if (b.ola) {                                   // el puente largo se deforma: copia propia de su madera
    const g = mallas[b.pieza.nombre].clone(); g.updateMatrixWorld(true);
    const trozos = []; g.traverse((o) => { if (o.isMesh) trozos.push(o); });
    const m = new THREE.Group(); m.position.set(...b.pieza.pos); m.rotation.y = b.pieza.rumbo;
    for (const o of trozos) {
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), malla = new THREE.Mesh(geo, o.material);
      malla.castShadow = malla.receiveShadow = true; geo.computeBoundingSphere(); geo.boundingSphere.radius += 1; m.add(malla);
      olas.push({ b, geo, base: Float32Array.from(geo.getAttribute('position').array) });
    }
    scene.add(m); return m;
  }
  const m = mallas[b.vaiven ? 'KIT_colgante' : b.nombre].clone();
  if (b.vaiven) { m.position.set(...b.pieza.pos); m.rotation.order = 'YXZ'; m.rotation.set(0, b.pieza.rumbo, 0); }
  else { m.position.set(...b.centro); m.rotation.order = 'YZX'; m.rotation.set(0, b.rumbo, b.ang); }
  scene.add(m); return m;
});
function mecer() {
  for (const { b, geo, base } of olas) {
    const a = geo.getAttribute('position'), v = a.array;
    for (let i = 0; i < v.length; i += 3) {
      const [g, dy] = ondaPuente(b, base[i]), c = Math.cos(g), s = Math.sin(g);
      v[i + 1] = base[i + 1] * c - base[i + 2] * s + dy; v[i + 2] = base[i + 1] * s + base[i + 2] * c;
    }
    a.needsUpdate = true;
  }
}
// ---------------------------------------- rocas grandes del juego (sólidas) y puntales apoyados en ellas
const rocas = new Set(), solidas = [], apoyos = [];
// cintas a ras de suelo: arroyo (arena y agua, de momento sin cauce hundido) y paseo de tierra entre circuitos
const cinta = (curva, ancho, y, color) => {
  const N = Math.round(curva.getLength() * 1.6), v = [], ix = [];
  for (let i = 0; i <= N; i++) {
    const p = curva.getPointAt(i / N), t = curva.getTangentAt(i / N), w = ancho / 2 + ancho * (0.07 * Math.sin(i * 0.31) + 0.04 * Math.sin(i * 0.83));
    v.push(p.x - t.z * w, y, p.z + t.x * w, p.x + t.z * w, y, p.z - t.x * w);
    if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
};
for (const r of rios) { cinta(r, 7, 0.02, 0xc9b583); cinta(r, 5, 0.035, 0x5aaec6); cinta(r, 1.8, 0.05, 0x3c86ad); }
if (paseo) cinta(paseo, 3.2, 0.025, 0x9a8256);
const conRocas = partes.filter((q) => q.datos.rocas || q.datos.enRoca);
if (conRocas.length) {
  const lista = conRocas.flatMap((q) => rocasDe(q.circ, q.datos.rocas || q.circ.tramos.length, q.nc)), tipos = {};
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  await Promise.all([...new Set(lista.map((r) => r.tipo))].map(async (t) => {
    const g = await loader.loadAsync('./assets/rocas/ROCA_' + t + '.glb'); g.scene.updateMatrixWorld(true);
    const ver = [], col = []; g.scene.traverse((o) => { if (o.isMesh) (o.name.startsWith('COL_') ? col : ver).push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
    const caja = new THREE.Box3(); ver.forEach((x) => { x.computeBoundingBox(); caja.union(x.boundingBox); });
    tipos[t] = { ver, col: col.length ? col : ver, alto: caja.max.y };
  }));
  const rayo = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0), o3 = new THREE.Vector3();
  // muestras del paso: [x, z, altura del tablero, lateral]
  const paso3 = [];
  const andar = paseo ? [paseo.getSpacedPoints(50).map((p) => [p.x, 0, p.z])] : [];   // las rocas tampoco pueden cortar el paseo
  for (const linea of [...partes.map((q) => q.circ.eje), ...andar]) for (let i = 0; i < linea.length; i++) {
    const a = linea[Math.max(0, i - 1)], b = linea[Math.min(linea.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, rx = -(b[2] - a[2]) / l, rz = (b[0] - a[0]) / l;
    for (let u = -3.4; u <= 3.41; u += 0.34) paso3.push([linea[i][0] + rx * u, linea[i][2] + rz * u, linea[i][1], Math.abs(u)]);
  }
  for (const r of lista) {
    const T = tipos[r.tipo], grupo = new THREE.Group();
    for (const g of T.ver) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; grupo.add(m); }
    let x = r.x, z = r.z, s = r.s, sy = 1;
    const colocarla = () => { grupo.position.set(x, -0.1, z); grupo.rotation.y = r.yaw; grupo.scale.set(s, sy, s); grupo.updateMatrixWorld(true); };
    const altura = (px, pz) => { rayo.set(o3.set(px, 60, pz), abajo); const h = rayo.intersectObject(grupo, true)[0]; return h ? h.point.y : null; };
    if (r.modo === 'debajo') {
      const quiero = Math.max(0.5, r.alto);
      for (let intento = 0; intento < 8; intento++) {          // achatar hasta caber; si queda plana, hacerla más estrecha
        sy = 1; colocarla();
        let k = quiero / (T.alto - 0.1);
        for (const [px, pz, py, u] of paso3) { if (u > 2.8) continue; const h = altura(px, pz); if (h !== null) k = Math.min(k, (py - 0.55 + 0.1) / (h + 0.1)); }
        sy = Math.max(0, k);
        if (sy * T.alto >= quiero * 0.75) break;
        s *= 0.88;
      }
      if (sy * T.alto < 0.35) continue;
    } else if (r.modo === 'fijo' || r.modo === 'pared') {
      sy = r.alto / T.alto;
      const enRio = () => puntosRio.some((p, i) => i % 6 === 0 && [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].some(([ox, oz]) => altura(p.x + ox, p.z + oz) !== null));
      const libre = () => !enRio() && !paso3.some(([px, pz, py, u]) => { if (u > (r.m ?? 2.1)) return false; const h = altura(px, pz); return h !== null && h > py - 0.55; });
      for (let intento = 0; intento < 40; intento++) {          // 'pared' se aparta lo justo (queda pegada al paso); 'fijo' se estrecha
        colocarla();
        if (libre()) break;
        if (r.modo === 'pared') { x += r.dx * 0.35; z += r.dz * 0.35; } else s *= 0.93;
      }
      if (!libre()) continue;                                    // si no cabe sin estorbar, fuera
    } else {
      sy = r.alto / T.alto;
      for (let intento = 0; intento < 30; intento++) {         // apartarla hasta que no invada el paso
        colocarla();
        if (!paso3.some(([px, pz, py]) => { const h = altura(px, pz); return h !== null && h > py - 0.55; })) break;
        x += r.dx * 0.5; z += r.dz * 0.5;
      }
    }
    colocarla(); fijos.add(grupo); solidas.push(grupo);
    for (const g of T.col) {
      const c = RAPIER.ColliderDesc.convexHull(new Float32Array(g.clone().applyMatrix4(grupo.matrixWorld).getAttribute('position').array));
      if (c) rocas.add(world.createCollider(c.setFriction(1.2)).handle);
    }
  }
}
// SOPORTES (3-dic, Marcos): donde hay roca cerca, las vigas se sujetan en ella (tumbadas u oblicuas) y no bajan al suelo
const arriba = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), tiro = new THREE.Raycaster();
const puntal = (a, b, grueso = 0.85) => {
  const m = mallas.KIT_poste.clone(), largo = a.distanceTo(b) + 0.12;
  dir.subVectors(a, b).normalize(); m.position.copy(b).addScaledVector(dir, -0.12);
  m.quaternion.setFromUnitVectors(arriba, dir); m.scale.set(grueso, largo / kit.nivel, grueso); fijos.add(m);
};
const aRoca = (a, x, y, z, max) => {
  if (!solidas.length) return null;
  tiro.set(a, dir.set(x, y, z).normalize()); tiro.far = max;
  const h = tiro.intersectObjects(solidas, true)[0];
  return h && h.point.y > 0.05 ? h : null;
};
const buscar = (a, rumbo, sentido) => {                 // el mejor apoyo en piedra desde un punto bajo el tablero
  const fx = Math.cos(rumbo), fz = -Math.sin(rumbo);
  let mejor = null, nota = 1e9;
  for (const av of [0.75 * sentido, 0.35 * sentido, -0.75 * sentido, 0]) for (const la of [0, 0.5, -0.5, 1.5, -1.5]) for (const baja of [-1, -0.3]) {
    if (!av && !la && baja !== -1) continue;
    const h = aRoca(a, fx * av + fz * la, baja, fz * av - fx * la, 3.8);
    if (!h) continue;
    const n = h.distance + (av * sentido > 0 ? 0 : 0.6) + (av === 0 && la === 0 ? 0.5 : 0);
    if (n < nota) { nota = n; mejor = h.point.clone(); }
  }
  return mejor;
};
patas.forEach((p, k) => {
  const suelto = p.nombre === 'KIT_poste', sentido = k % 4 < 2 ? -1 : 1;
  if (suelto && kit.piezas[piezaDe(p)]?.vaiven) { ponerPieza({ nombre: 'KIT_poste', pos: p.pos, rumbo: p.rumbo, sy: p.sy }); return; }   // torres del puente largo
  const puntos = (suelto ? [[p.pos[0], p.pos[2], 0]] : [-1.28, 1.28].map((u) => [p.pos[0] + Math.sin(p.rumbo) * u, p.pos[2] + Math.cos(p.rumbo) * u, u]))
    .map(([x, z, u]) => ({ a: new THREE.Vector3(x, p.alto, z), roca: p.alto >= 0.7 ? buscar(new THREE.Vector3(x, p.alto, z), p.rumbo, suelto ? sentido : u < 0 ? -1 : 1) : null }));
  if (!p.enRoca && !puntos.some((q) => q.roca)) { ponerPieza(p); return; }      // sin piedra cerca: patas al suelo, como siempre
  for (const q of puntos) {
    if (q.a.y < 0.3) continue;
    apoyos.push([+q.a.y.toFixed(2), q.roca ? +q.roca.y.toFixed(2) : 0]);        // [altura del tablero, altura donde apoya] (0 = suelo)
    if (q.roca || !enAgua(q.a.x, q.a.z)) puntal(q.a, q.roca || new THREE.Vector3(q.a.x, 0, q.a.z));
  }
});
function piezaDe(p) {                          // a qué pieza pertenece un poste suelto
  for (const q of partes) if (q.circ.patas.some((o) => o.pos === p.pos)) return q.circ.piezas[p.i].nombre;
  return null;
}
// CORNISA: vigas tumbadas y tornapuntas oblicuas del borde de fuera a la pared
for (const p of piezas) {
  const def = kit.piezas[p.nombre];
  if (!def.cornisa) continue;
  const c = def.camino;
  [0.08, 0.29, 0.5, 0.71, 0.92].forEach((f, k) => {
    const i = Math.round(f * (c.length - 1)), a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const aMundo = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(arriba, p.rumbo);
    const centro = aMundo(...c[i].slice(0, 3)).add(new THREE.Vector3(...p.pos)), lado = aMundo(-(b[2] - a[2]) / d, 0, (b[0] - a[0]) / d);
    let mejor = null;
    for (const s of [1, -1]) {
      const h = aRoca(new THREE.Vector3(centro.x - lado.x * s * 1.15, centro.y - 0.4, centro.z - lado.z * s * 1.15), lado.x * s, 0, lado.z * s, 5);
      if (h && (!mejor || h.distance < mejor.h.distance)) mejor = { h, s };
    }
    if (!mejor) return;
    const fuera = new THREE.Vector3(centro.x - lado.x * mejor.s * 1.15, centro.y - 0.4, centro.z - lado.z * mejor.s * 1.15), dentro = mejor.h.point.clone().addScaledVector(lado, mejor.s * 0.2);
    puntal(fuera, dentro, 0.7); apoyos.push([+centro.y.toFixed(2), +dentro.y.toFixed(2)]);
    if (k % 2 === 0) {
      const o = aRoca(fuera.clone().addScaledVector(lado, mejor.s * 0.15), lado.x * mejor.s, -1.1, lado.z * mejor.s, 4.5);
      if (o) puntal(fuera.clone().addScaledVector(lado, mejor.s * 0.15), o.point, 0.65);
    }
  });
}
// torres del puente largo: cuerdas tensoras desde la punta de cada mástil hasta el suelo, por detrás
{ const cuerda = new THREE.MeshLambertMaterial({ color: 0xb09566 });
  for (const b of balancines) if (b.ola) {
    const p = b.pieza, largo = kit.piezas[p.nombre].salidas[0].pos[0];
    const en = (x, y, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(arriba, p.rumbo).add(new THREE.Vector3(p.pos[0], p.pos[1] + y, p.pos[2]));
    for (const [x, s] of [[0, -1], [largo, 1]]) for (const u of [-1.85, 1.85]) {
      const alto = en(x, 1.85, u), pie = en(x + s * 3.5, 0, u); pie.y = 0;
      if (enAgua(pie.x, pie.z)) continue;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, alto.distanceTo(pie), 5), cuerda);
      m.position.copy(alto).add(pie).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(arriba, alto.clone().sub(pie).normalize()); m.castShadow = true; fijos.add(m);
    }
  } }
// meta: dos postes al final de cada circuito
{ const mat = new THREE.MeshLambertMaterial({ color: 0xc8442f });
  for (const q of partes) for (const s of [-1.9, 1.9]) {
    const f = q.circ.fin, h = q.circ.rumboFin, m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 0.2), mat);
    m.position.set(f[0] + Math.cos(h) * 0.5 + Math.sin(h) * s, 0.9, f[2] - Math.sin(h) * 0.5 + Math.cos(h) * s); m.castShadow = true; fijos.add(m);
  } }

// FUNDIR: todo lo quieto se une por materiales en cuadros de 20 m (se siguen descartando los que no se ven)
let resumen = { sueltas: 0, bloques: 0 };
{ fijos.updateMatrixWorld(true);
  const cubos = new Map();
  fijos.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3()), mt = o.material;
    const clave = [mt.type, mt.vertexColors ? 'v' : mt.color.getHexString(), mt.flatShading, mt.side, mt.roughness, Object.keys(g.attributes).sort(), !!g.index, Math.floor(c.x / 20), Math.floor(c.z / 20)].join('|');
    if (!cubos.has(clave)) cubos.set(clave, { mat: mt, geos: [] });
    cubos.get(clave).geos.push(g); resumen.sueltas++;
  });
  for (const { mat, geos } of cubos.values()) {
    const unida = mergeGeometries(geos);
    for (const g of unida ? [unida] : geos) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); resumen.bloques++; }
  } }

// ---------------------------------------- coche
let INICIO = partes[0].inicio;
const car = createCrawler(RAPIER, world, INICIO.x, INICIO.y, INICIO.z, INICIO.yaw);
car.setGear(0);   // empieza en marcha 1: es la que puede con las curvas
const model = await loadFj40Model(0.0072, scene); scene.add(model.root); model.estado.noche = 0;
setHorizon(0, 3);   // sin curvatura del mundo en la prueba

// ---------------------------------------- estado, controles
const input = createInput(), mando = crearMando(input);
let punto = 0, atrapado = 0, ruta = estadoRuta(), idx = 0, tiempo = 0, corriendo = false, caidas = 0, reto = true, pausado = false, terminado = false, enCaida = 0, msgT = 0, camModo = 0;
const decir = (t, s = 2.5) => { $('msg').textContent = t; $('msg').style.opacity = 1; msgT = s; };
let memLat = {};
function colocar(x, y, z, yaw, i) { memLat = {}; car.reset(x, y, z, yaw); car.sIn = 0; car.thS = 0; idx = i; ruta = estadoRuta(); ruta.i = i; enCaida = 0; model.estado.descanso = true; saltar = 6; camInit = false; }
let saltar = 6, camInit = false;
function reiniciar() { balancines.forEach((b) => b.reiniciar()); colocar(INICIO.x, INICIO.y, INICIO.z, INICIO.yaw, 0); tiempo = 0; corriendo = false; caidas = 0; terminado = false; punto = 0; }
const piezaActual = () => circuito.tramos.filter((t) => t.desde <= idx).pop();
function activar(k) { act = k; ({ nc, datos, circ: circuito } = partes[k]); eje = circuito.eje; INICIO = partes[k].inicio; punto = 0; caidas = 0; tiempo = 0; corriendo = false; terminado = false; enCaida = 0; ruta = estadoRuta(); idx = 0; }
// la pieza anterior/siguiente salta de un circuito al otro cuando están juntos
function saltarPieza(d) {
  const n = piezaActual().n + d;
  if (n > circuito.tramos.length && act + 1 < partes.length) { activar(act + 1); return reiniciar(); }
  if (n < 1 && act > 0) { activar(act - 1); return irAPieza(circuito.tramos.length); }
  irAPieza(n);
}
function irAPieza(n) {
  const t = circuito.tramos[Math.max(0, Math.min(circuito.tramos.length - 1, n - 1))];
  if (t.n === 1) return reiniciar();
  colocar(t.entrada[0] + Math.cos(t.rumbo) * 0.4, t.entrada[1] + 0.9, t.entrada[2] - Math.sin(t.rumbo) * 0.4, t.rumbo + Math.PI / 2, t.desde);
  terminado = false; decir(`Pieza ${t.n}: ${t.nombre.replace('KIT_', '').replace(/_/g, ' ')}`, 1.5);
}
const boton = (id, f) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); f(); });
boton('b-ant', () => saltarPieza(-1)); boton('b-sig', () => saltarPieza(1));
boton('b-ini', reiniciar);
$('b-cir').textContent = (juntos ? 'Circuitos 1+2' : 'Circuito ' + nc) + ' ▸';
$('b-cir').addEventListener('click', () => { location.search = '?c=' + OPCIONES[(OPCIONES.indexOf(juntos ? '12' : String(nc)) + 1) % OPCIONES.length]; });
boton('b-modo', () => { reto = !reto; $('b-modo').textContent = 'Modo: ' + (reto ? 'RETO' : 'LIBRE'); reiniciar(); decir(reto ? 'RETO: si caes, vuelves al principio' : 'LIBRE: si caes, sigues desde el suelo'); });

// ---------------------------------------- cámara (arrastrar para girar; se queda donde la dejes hasta pulsar el botón de cámara)
const CAMS = [{ n: 'CERCA', atras: 5, alto: 2.1 }, { n: 'LEJOS', atras: 9.7, alto: 4.7 }, { n: 'AÉREA', atras: 2.3, alto: 6.8 }, { n: 'RUEDA IZQUIERDA', rig: true, pos: [2.1, 1.1, -0.6], mira: [0.4, -0.2, 1.3], fov: 72 }, { n: 'RUEDA DERECHA', rig: true, pos: [-2.1, 1.1, -0.6], mira: [-0.4, -0.2, 1.3], fov: 72 }];   // 3-dic: las de la primera versión, a petición de Marcos
const orbita = { yaw: 0, pitch: 0, zoom: 1, pid: null, x: 0, y: 0 };
const movida = () => Math.abs(orbita.yaw) > 0.04 || Math.abs(orbita.pitch) > 0.04 || Math.abs(orbita.zoom - 1) > 0.04;
$('c').addEventListener('pointerdown', (e) => { orbita.pid = e.pointerId; orbita.x = e.clientX; orbita.y = e.clientY; try { $('c').setPointerCapture(e.pointerId); } catch (_) {} });
$('c').addEventListener('pointermove', (e) => { if (e.pointerId !== orbita.pid) return; orbita.yaw -= (e.clientX - orbita.x) * 0.006; orbita.pitch = Math.max(-0.65, Math.min(0.6, orbita.pitch + (e.clientY - orbita.y) * 0.004)); orbita.x = e.clientX; orbita.y = e.clientY; });
for (const ev of ['pointerup', 'pointercancel']) $('c').addEventListener(ev, () => { orbita.pid = null; });
$('c').addEventListener('wheel', (e) => { e.preventDefault(); orbita.zoom = Math.max(0.6, Math.min(2, orbita.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
function botonCamara() {
  if (movida()) { orbita.yaw = 0; orbita.pitch = 0; orbita.zoom = 1; decir('Cámara en su sitio', 1); }
  else { camModo = (camModo + 1) % CAMS.length; decir('Cámara ' + CAMS[camModo].n, 1.2); }
}
const rayoCam = new THREE.Raycaster(), ojo = new THREE.Vector3(), hacia = new THREE.Vector3();
let camYaw = INICIO.yaw; const camPos = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Vector3();
function camara(dt) {
  const t = car.body.translation(), r = car.body.rotation(); q.set(r.x, r.y, r.z, r.w); f.set(0, 0, 1).applyQuaternion(q);
  const quiero = Math.atan2(f.x, f.z), d = Math.atan2(Math.sin(quiero - camYaw), Math.cos(quiero - camYaw));
  camYaw = camInit ? camYaw + d * (1 - Math.exp(-2.6 * dt)) : quiero;
  const m = CAMS[camModo], y = camYaw + orbita.yaw, fov = m.fov || 62;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (m.rig) {                                  // sigue el cabeceo y el balanceo del coche; arrastrar la gira para ver el otro lado
    const centro = new THREE.Vector3(t.x, t.y, t.z), arriba = new THREE.Vector3(0, 1, 0);
    const meta = new THREE.Vector3(...m.pos).applyAxisAngle(arriba, orbita.yaw).applyQuaternion(q).add(centro);
    const mira = new THREE.Vector3(...m.mira).applyAxisAngle(arriba, orbita.yaw).applyQuaternion(q).add(centro);
    if (!camInit) { camPos.copy(meta); camInit = true; } else camPos.lerp(meta, 1 - Math.exp(-14 * dt));
    camera.position.copy(camPos);
    ojo.copy(centro).y += 0.6; hacia.subVectors(camPos, ojo); const d = hacia.length();
    rayoCam.set(ojo, hacia.divideScalar(d)); rayoCam.far = d;
    const h = solidas.length ? rayoCam.intersectObjects(solidas, true)[0] : null;
    if (h) camera.position.copy(ojo).addScaledVector(hacia, Math.max(0.7, h.distance - 0.3));
    camera.position.y = Math.max(camera.position.y, 0.25);
    camera.lookAt(mira);
    return;
  }
  const dist = Math.hypot(m.atras, m.alto) * orbita.zoom, elev = Math.max(0.12, Math.min(1.45, Math.atan2(m.alto, m.atras) + orbita.pitch));
  const meta = new THREE.Vector3(t.x - Math.sin(y) * dist * Math.cos(elev), t.y + dist * Math.sin(elev), t.z - Math.cos(y) * dist * Math.cos(elev));
  if (!camInit) { camPos.copy(meta); camInit = true; } else camPos.lerp(meta, 1 - Math.exp(-9 * dt));
  camera.position.copy(camPos);
  if (solidas.length) {                       // si una roca se mete entre el coche y la cámara, la cámara se acerca
    ojo.set(t.x, t.y + 0.8, t.z); hacia.subVectors(camPos, ojo); const d = hacia.length();
    rayoCam.set(ojo, hacia.divideScalar(d)); rayoCam.far = d;
    const h = rayoCam.intersectObjects(solidas, true)[0];
    if (h) camera.position.copy(ojo).addScaledVector(hacia, Math.max(1.8, h.distance - 0.5));
  }
  camera.lookAt(t.x + Math.sin(camYaw) * 1.6, t.y + 0.7, t.z + Math.cos(camYaw) * 1.6);
}

// ---------------------------------------- simulación
function paso(st) {
  car.update(st, DT, -100); balancines.forEach((b) => b.paso(car, DT)); world.step(); latigazo(car, memLat);
  const p = car.body.translation();
  let sobreRoca = 0, apoyadas = 0; for (let w = 0; w < 4; w++) { const o = car.vc.wheelGroundObject(w); if (car.vc.wheelIsInContact(w)) { if (o && rocas.has(o.handle)) sobreRoca++; else apoyadas++; } }
  const cae = avanzarRuta(eje, ruta, p, car.body.rotation(), DT, sobreRoca >= 2, apoyadas, car.speed, st.throttle); idx = ruta.i;
  if (cae) atrapado = ruta.atrapado ? piezaActual().n : 0;
  // PUNTO DE CONTROL: al llegar rodando a su pieza, las caídas te devuelven ahí (cuentan igual para las estrellas)
  if (reto && datos.control && !punto && !cae && enCaida === 0 && apoyadas >= 3 && idx >= circuito.tramos[datos.control - 1].desde + 3) { punto = datos.control; decir('Punto de control', 2.5); }
  if (!corriendo && !terminado && Math.abs(car.speed) > 0.3) corriendo = true;
  if (corriendo && !terminado) tiempo += DT;
  if (!terminado && cae && enCaida === 0) { caidas++; decir(!reto ? '¡Caída!' : punto ? '¡Caída! Vuelves al punto de control' : '¡Caída! Vuelves al principio', 2); enCaida = DT; }
  else if (enCaida > 0) {
    enCaida += DT;
    if (enCaida > 1.2) { enCaida = 0; if (reto) { balancines.forEach((b) => b.reiniciar()); if (punto) irAPieza(punto); else colocar(INICIO.x, INICIO.y, INICIO.z, INICIO.yaw, 0); } else if (atrapado) irAPieza(atrapado); }
  }
  if (!terminado && idx >= eje.length - 2) { terminado = true; corriendo = false; decir(`¡Completado en ${reloj()}! ${'★'.repeat(estrellas())}${act + 1 < partes.length ? ' · Sigue el camino de tierra' : ''}`, 8); }
  // al llegar rodando a la salida del siguiente circuito, empieza ese
  const sig = partes[act + 1];
  if (sig && p.y < 1.6 && Math.hypot(p.x - sig.inicio.x, p.z - sig.inicio.z) < 4) { activar(act + 1); decir(`Circuito ${nc}: ${datos.nombre}`, 3); }
}
const reloj = () => `${Math.floor(tiempo / 60)}:${String(Math.floor(tiempo % 60)).padStart(2, '0')}`;
const estrellas = () => (caidas >= 3 ? 2 : 3);
function dibujar(dt) {
  const t = car.body.translation(), r = car.body.rotation();
  model.root.position.set(t.x, t.y, t.z); model.root.quaternion.set(r.x, r.y, r.z, r.w);
  model.estado.descanso = saltar > 0; saltar = Math.max(0, saltar - 1);
  model.sync(car, dt);
  mecer();
  balancines.forEach((b, i) => { if (b.ola) return; if (b.vaiven) { tablas[i].rotation.x = b.ang; tablas[i].position.y = b.pieza.pos[1] + b.dy; } else tablas[i].rotation.z = b.ang; });
  camara(dt);
  sol.target.position.set(t.x, 0, t.z); sol.position.set(t.x + 14, 30, t.z + 10);
  renderer.render(scene, camera);
  $('info').innerHTML = `${nc}. ${datos.nombre}<br>Pieza ${piezaActual().n}/${circuito.tramos.length} · Marcha ${car.gear + 1}<br>Tiempo ${reloj()} · Caídas ${caidas} · ${'★'.repeat(estrellas())}<br>${fps} fps`;
}
function medir() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', medir); medir();

let acc = 0, antes = performance.now(), fps = 0, fn = 0, ft = 0;
function frame(ahora) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  fn++; ft += dt; if (ft > 0.5) { fps = Math.round(fn / ft); fn = 0; ft = 0; }
  const e = input.read();
  if (e.gear) { car.setGear(1 - car.gear); decir(car.gear === 0 ? 'Marcha 1 · reductora' : 'Marcha 2 · larga (no gira lo bastante para estas curvas)', 2); }
  if (e.reset) reiniciar();
  if (e.cam) botonCamara();
  if (e.pause) { pausado = !pausado; mando.setPausa(pausado); }
  if (pausado) acc = 0; else acc += dt;
  let n = 0; while (acc >= DT && n < 6) { paso(e); acc -= DT; n++; }
  if (n === 6) acc = 0;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  dibujar(dt);
}
requestAnimationFrame(frame);
decir('X acelera · B frena · A cambia de marcha · cruceta: girar', 5);

// gancho de pruebas (el panel oculto no ejecuta requestAnimationFrame)
window.__prueba = { scene, camera, solidas, apoyos, balancines, orbita, botonCamara, car, partes, resumen, irAPieza, saltarPieza, activar, reiniciar, renderer, get circuito() { return circuito; }, get eje() { return eje; }, get act() { return act; }, estado: () => ({ idx, pieza: piezaActual().n, caidas, tiempo, terminado, pos: Object.values(car.body.translation()).map((v) => +v.toFixed(2)) }),
  avanzar(s, inp = {}) { for (let i = 0; i < Math.round(s / DT); i++) paso({ throttle: 0, steer: 0, handbrake: false, ...inp }); camInit = false; dibujar(0.016); return this.estado(); } };

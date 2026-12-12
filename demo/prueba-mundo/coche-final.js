// COCHE FINAL (12-dic): las modificaciones del coche que se aprobaron en el visor (public/visor-coche.html), aplicadas al coche del juego al cargar.
// Los trozos de abajo son los mismos del visor: chasis y tirantes de RC, muelles ligeros, interior simple, jaula, cabina más alta, baca más larga, calandra,
// bull bar, espejos, antena, bajos cromados, diferenciales rojos... No cambia físicas ni el GLB original: todo se hace sobre las mallas ya cargadas.
// Uso (mundo.js): const cocheFinal = prepararCocheFinal({ model }); y, después de cada model.sync(car, dt): cocheFinal.actualizar(car, nombreDelColor).
// Las mediciones del visor son en coordenadas del coche con el suelo en y = 0: por eso se coloca el coche un momento en el origen y luego se deja donde estaba.
import * as THREE from 'three';
import { SPEC } from '../public/js/crawlerVehicle.js';
import { patchCurvature } from '../public/js/curvedWorld.js';

export function prepararCocheFinal({ model, alAsentar, equipo }) {
let dir = 0;      // dirección (-1..1) que mueve la barra de dirección; la pone actualizar() desde el coche

// ---- color del coche -> color de la jaula, los muelles y la caja de herramientas (en el visor: rojo -> jaula azul; azul -> jaula roja; amarillo -> muelles azules)
let nombreColor = 'Azul', jaulaMat = null;
const JAULA_COL = { Amarillo: 0x2456c4, Rojo: 0x2456c4, Azul: 0xd02a18, Verde: 0x2456c4 };
function colorJaula() { if (jaulaMat) jaulaMat.color.setHex(JAULA_COL[nombreColor] ?? 0x2456c4); }
function colorAmortiguadores() {
  if (!model) return; const amarillo = nombreColor === 'Amarillo';
  model.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m.name === 'muelle') { if (!m.userData.colorOrig) m.userData.colorOrig = m.color.clone(); if (amarillo) m.color.setHex(0x2456c4); else m.color.copy(m.userData.colorOrig); } });
}

const pintura = new Set(), pivotes = [];
  model.root.traverse((o) => { if (o.isMesh && o.material.name === 'mostaza') pintura.add(o.material); const i = o.isMesh ? o.material.userData?.rueda : undefined; if (i !== undefined) { let a = o; while (a.parent && a.parent !== model.root) a = a.parent; pivotes[i] = a; } });
function asentar() { model.root.position.y = 0; model.root.updateMatrixWorld(true); const b = new THREE.Box3(); pivotes.forEach((p) => b.expandByObject(p)); model.root.position.y = -b.min.y; }
// TIRANTE REAL (solo en el visor): la barra amarilla colgaba sin sujeción (el perno gris no llegaba al eje). Se quitan los pernos sueltos y cada aro se une
// al eje con un brazo gris corto, atornillado a la carcasa; así la barra queda sujeta por los dos extremos, como una barra de dirección / panhard.
// CHASIS Y TIRANTES DE RC (solo visor): dos largueros, travesaños y 4 tirantes por eje que siguen al eje cada fotograma. Pocos triángulos.
const collares = [], palier = [], rods = [], bajosVis = [], direccion = { barra: null, manguetas: [] };
function chasis() {
  const S = 0.073;      // el chasis sube 7,3 cm: antes quedaba flotando bajo el suelo de la carrocería; ahora los largueros tocan el suelo (y 0,69 m)
  const body = model.bodyGroup, P = (nombre, c) => { const m = patchCurvature(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); m.color.setHex(c); m.name = nombre; return m; };
  const negro = P('chasis_negro', 0x15171a), acero = P('tirante_acero', 0xb4bcc8), aceroCoche = (() => { let r = null; model.root.traverse((o) => { if (!r && o.isMesh && o.material.name === 'bajo_plata') r = o.material; }); return r; })(), rojo = P('mangueta_roja', 0xc4281c);
  if (aceroCoche) { acero.copy(aceroCoche); acero.name = 'tirante_acero'; acero.envMap = aceroCoche.envMap; acero.envMapIntensity = aceroCoche.envMapIntensity; acero.onBeforeCompile = aceroCoche.onBeforeCompile; acero.customProgramCacheKey = aceroCoche.customProgramCacheKey; }      // el mismo metal que el resto del coche
  const caja = (w, h, l, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); q.position.set(x, y, z); q.frustumCulled = false; q.name = 'chasis'; body.add(q); bajosVis.push(q); return q; };
  for (const x of [-0.22, 0.22]) caja(0.035, 0.07, 2.0, x, 0.1 + S, 0, negro);
  for (const z of [-0.8, -0.28, 0.28, 0.8]) caja(0.44, 0.03, 0.045, 0, 0.1 + S, z, negro);
  const mk = (r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6), acero); m.frustumCulled = false; m.name = 'tirante'; body.add(m); return m; };
  for (const [nombre, sg] of [['eje_delantero', 1], ['eje_trasero', -1]]) {
    const nodo = model.root.getObjectByName(nombre); if (!nodo) continue;
    const g = new THREE.Group(); g.rotation.x = Math.PI / 2; g.scale.setScalar(1 / nodo.getWorldScale(new THREE.Vector3()).x); nodo.add(g);
    for (const x of [-1, 1]) {
      rods.push({ m: mk(0.016), a: { v: new THREE.Vector3(x * 0.22, 0.1 + S, sg * 0.28) }, b: { g, v: new THREE.Vector3(x * 0.2, 0.0, 0) } });      // inferior
      rods.push({ m: mk(0.013), a: { v: new THREE.Vector3(x * 0.22, 0.1 + S, sg * 0.28) }, b: { g, v: new THREE.Vector3(x * 0.07, 0.0, 0) } });        // superior
    }
    { const d = new THREE.Object3D(); d.position.set(0, 0.03, -sg * 0.0); g.add(d); palier.push({ d, sg }); }
    if (sg === 1) {      // DIRECCIÓN (eje delantero): barra de dirección gris que se desplaza de lado + manguetas rojas que giran con la rueda
      const barra = new THREE.Group(); barra.position.set(0, -0.04, 0.17); g.add(barra);
      direccion.barra = barra; direccion.manguetas = [];
    }
  }
  // CAJA CENTRAL y PALIERES (cardanes) hacia cada diferencial: se inclinan con el eje
  const cajaC = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), negro); cajaC.position.set(0.0, 0.005 + S, 0); cajaC.frustumCulled = false; cajaC.name = 'chasis'; body.add(cajaC);
  for (const sx of [-1, 1]) caja(0.14, 0.06, 0.2, sx * 0.15, 0.065 + S, 0, negro);      // dos escuadras que sujetan la caja central a los largueros (antes colgaba sin tocar nada)
  for (const p of palier) { const c1 = new THREE.Object3D(); c1.position.set(0, 0.005 + S, p.sg * 0.1); body.add(c1); const m = mk(0.026); m.material = acero; rods.push({ m, a: { o: c1 }, b: { o: p.d } });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 8), rojo); col.name = 'tirante'; col.frustumCulled = false; body.add(col); collares.push({ col, a: { o: c1 }, b: { o: p.d } }); }      // el collar rojo va SOBRE el cardán (se coloca cada fotograma en la línea caja-eje)
  model.bodyGroup.userData.chasis = true;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
function punto(e, out) { if (e.o) { e.o.getWorldPosition(out); return model.bodyGroup.worldToLocal(out); } out.copy(e.v); if (e.g) { e.g.updateWorldMatrix(true, false); e.g.localToWorld(out); model.bodyGroup.worldToLocal(out); } return out; }
function actualizarTirantes() {
  if (!rods.length) return;
  if (direccion.barra) { direccion.barra.position.x = dir * 0.05; for (const q of direccion.manguetas) q.mg.rotation.y = dir * 0.6; }
  model.bodyGroup.updateMatrixWorld(true);
  for (const r of rods) {
    punto(r.a, _a); punto(r.b, _b);
    _d.subVectors(_b, _a); const L = Math.max(_d.length(), 1e-4); r.m.position.copy(_a).addScaledVector(_d, 0.5); r.m.scale.set(1, L, 1); r.m.quaternion.setFromUnitVectors(_Y, _d.normalize());
  }
  for (const c of collares) { punto(c.a, _a); punto(c.b, _b); _d.subVectors(_b, _a).normalize(); { const dz = Math.max(Math.abs(_d.z), 0.2), t = (0.15 - Math.abs(_a.z) + 0.02 * dz - 0.034 * Math.sqrt(1 - dz * dz) + 0.0005) / dz; c.col.position.copy(_a).addScaledVector(_d, t); } c.col.quaternion.setFromUnitVectors(_Y, _d); }
}
// MUELLES MÁS LIGEROS (solo visor): la hélice original es un tubo de 112x5 lados (~1.100 triángulos por muelle); aquí 70 tramos x 4 lados (560).
const MUELLE_FUERA = 0, MUELLE_SUBE = 0, AMORT_FUERA = 0.05, AMORT_SUBE = 0.19, VARILLA_ALARGA = 0.17;   // el amortiguador entero (con su muelle): anclaje de arriba más alto y los dos algo hacia fuera
function ligerosMuelles() {
  const matMuelle = patchCurvature(new THREE.MeshStandardMaterial({ color: 0xe8a317, roughness: 0.55 })); matMuelle.color.setHex(0xe8a317); matMuelle.name = 'muelle';
  const LARGO = 0.39, hel = new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, p = new THREE.Vector3()) { const a = t * Math.PI * 2 * 7; return p.set(Math.cos(a) * 0.052, -0.035 - t * (LARGO - 0.07), Math.sin(a) * 0.052); } })(), 70, 0.0095, 4, false);
  let n = 0, antes = 0; model.root.traverse((o) => { if (o.isMesh && o.material.name === 'bajo_rojo' && o.geometry.attributes.position.count > 400) { antes += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    // cada muelle: más arriba y un poco hacia fuera (en ejes del coche) para que asome por el hueco de la rueda, y amarillo-naranja
    model.root.updateWorldMatrix(true, true); const inv = model.bodyGroup.matrixWorld.clone().invert(), A = inv.multiply(o.matrixWorld.clone()), lado = Math.sign(new THREE.Vector3().setFromMatrixPosition(A).x) || 1, d = new THREE.Vector3(lado * MUELLE_FUERA, MUELLE_SUBE, 0).transformDirection(new THREE.Matrix4()).multiplyScalar(1), Ai = new THREE.Matrix4().extractRotation(A).invert(), sc = new THREE.Vector3().setFromMatrixScale(A);
    d.set(lado * MUELLE_FUERA, MUELLE_SUBE, 0).applyMatrix4(Ai).divide(sc);
    const w = new THREE.Vector3(-lado, 0, 0).applyMatrix4(Ai), giro = Math.atan2(-w.z, w.x);      // los extremos del muelle miran hacia dentro del coche (no se ven desde fuera)
    o.geometry = hel.clone().rotateY(giro).translate(d.x, d.y, d.z); o.material = matMuelle; n++; } });
  { model.root.updateWorldMatrix(true, true); const inv = model.bodyGroup.matrixWorld.clone().invert(), regs = [];
    model.root.traverse((o) => { if (o.name && /^amort_(sup|inf)_(del|tras)_(izq|dcha)$/.test(o.name)) regs.push(o); });
    for (const nd of regs) { const A = inv.clone().multiply(nd.parent.matrixWorld), lado = Math.sign(new THREE.Vector3().setFromMatrixPosition(inv.clone().multiply(nd.matrixWorld)).x) || 1, Ai = new THREE.Matrix4().extractRotation(A).invert(), sc = new THREE.Vector3().setFromMatrixScale(A);
      nd.position.add(new THREE.Vector3(lado * AMORT_FUERA, nd.name.startsWith('amort_sup') ? AMORT_SUBE : 0, 0).applyMatrix4(Ai).divide(sc)); nd.updateMatrixWorld(true); }
    // la varilla gris de abajo se alarga hasta tocar el cuerpo rojo
    for (const nd of regs) if (nd.name.startsWith('amort_inf')) nd.traverse((m) => { if (!m.isMesh || m.material.name !== 'acero') return;
      m.updateWorldMatrix(true, false); const A = inv.clone().multiply(m.matrixWorld), Ai = new THREE.Matrix4().extractRotation(A).invert(), sc = new THREE.Vector3().setFromMatrixScale(A), up = new THREE.Vector3(0, 1, 0).applyMatrix4(Ai).divide(sc).multiplyScalar(VARILLA_ALARGA);
      const g = m.geometry.clone(), p = g.attributes.position, v = new THREE.Vector3(), ys = []; for (let i = 0; i < p.count; i++) ys.push(v.fromBufferAttribute(p, i).applyMatrix4(A).y);
      const med = (Math.min(...ys) + Math.max(...ys)) / 2; for (let i = 0; i < p.count; i++) if (ys[i] > med) p.setXYZ(i, p.getX(i) + up.x, p.getY(i) + up.y, p.getZ(i) + up.z);
      p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); m.geometry = g; });
    // cuerpo del amortiguador (antes amarillo) en rojo
    let rojo = null; model.root.traverse((o) => { if (!rojo && o.isMesh && o.material.name === 'bajo_rojo') rojo = o.material; });
    let rec = 0; if (rojo) for (const nd of regs) nd.traverse((m) => { if (m.isMesh && m.material.name === 'bajo_amarillo') { m.material = rojo; rec++; } });
    window.__amort = [regs.length, rec]; }
  window.__muelles = { cambiados: n, trisAntes: antes, trisDespues: n * hel.index.count / 3 };
}
function tirantes() {
  const info = [];
  for (const [nombre, sg] of [['eje_delantero', 1], ['eje_trasero', -1]]) {
    const nodo = model.root.getObjectByName(nombre); if (!nodo) continue;
    let plata = null; nodo.traverse((o) => { if (o.isMesh && o.material.name === 'bajo_plata' && o.parent && o.parent.parent === nodo) plata = o; });
    if (!plata) { info.push([nombre, 'sin malla plata']); continue; }
    const g = plata.geometry, p = g.attributes.position, ix = g.index, n = ix.count / 3, par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, vistos = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4); if (vistos.has(k)) par[f(i)] = f(vistos.get(k)); else vistos.set(k, i); }
    for (let t = 0; t < n; t++) { const a = [0, 1, 2].map((j) => ix.getX(t * 3 + j)); par[f(a[1])] = f(a[0]); par[f(a[2])] = f(a[0]); }
    const cajas = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = cajas.get(r); if (!c) cajas.set(r, (c = { mn: [9, 9, 9], mx: [-9, -9, -9] })); const v = [p.getX(i), p.getY(i), p.getZ(i)]; for (let k = 0; k < 3; k++) { c.mn[k] = Math.min(c.mn[k], v[k]); c.mx[k] = Math.max(c.mx[k], v[k]); } }
    const pernos = new Set(); for (const [r, c] of cajas) { const d = c.mx.map((v, k) => v - c.mn[k]); if ((d[0] < 0.035 && d[1] < 0.035 && d[2] > 0.08 && d[2] < 0.14) || (d[0] < 0.03 && d[1] < 0.03 && d[2] < 0.03)) pernos.add(r); }
    const resto = []; for (let t = 0; t < n; t++) { const a = [0, 1, 2].map((j) => ix.getX(t * 3 + j)); if (!pernos.has(f(a[0]))) resto.push(...a); }
    g.setIndex(resto); info.push([nombre, 'pernos quitados: ' + pernos.size]);
    const grupo = plata.parent;
    for (const x of [-0.43, 0.43]) {
      const A = new THREE.Vector3(x, -0.075, sg * 0.105), B = new THREE.Vector3(x * 0.93, 0.0, 0), d = B.clone().sub(A), largo = d.length();
      const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, largo, 8), plata.material); brazo.position.copy(A).addScaledVector(d, 0.5);
      brazo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); brazo.frustumCulled = false; brazo.name = 'tirante';
      const ojal = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.035, 12), plata.material); ojal.position.set(B.x, 0.028, 0); ojal.rotation.z = Math.PI / 2; ojal.frustumCulled = false; ojal.name = 'tirante';   // abrazadera sobre la carcasa
      grupo.add(brazo, ojal);
    }
  }
  window.__tirantes = info;
}
// ---- barras grises sueltas bajo el coche (el autor: «no pintan nada»): la del eje delantero (mesh_10_1) y una barra fina detrás del eje trasero (14 vértices dentro de la malla de acero de la carrocería)
const barras = { fijas: [], activa: true };
if (model) {
  model.root.traverse((o) => { if (o.name === 'mesh_10_1') barras.fijas.push({ o, ocultar: true }); });
  model.root.traverse((o) => {
    if (o.name !== 'mesh_0_7') return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, vistos = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (vistos.has(k)) par[f(i)] = f(vistos.get(k)); else vistos.set(k, i); }
    const n = (ix ? ix.count : p.count) / 3, tri = (t) => [0, 1, 2].map((j) => (ix ? ix.getX(t * 3 + j) : t * 3 + j));
    for (let t = 0; t < n; t++) { const a = tri(t); par[f(a[1])] = f(a[0]); par[f(a[2])] = f(a[0]); }
    const cajas = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = cajas.get(r); if (!c) cajas.set(r, (c = { n: 0, mn: [9, 9, 9], mx: [-9, -9, -9] })); c.n++; for (let k = 0; k < 3; k++) { const v = [p.getX(i), p.getY(i), p.getZ(i)][k]; c.mn[k] = Math.min(c.mn[k], v); c.mx[k] = Math.max(c.mx[k], v); } }
    const quitar = new Set(); for (const [r, c] of cajas) if (c.n === 14 && Math.max(...c.mx.map((v, k) => v - c.mn[k])) > 80) quitar.add(r);   // medidas en unidades del GLB: barra de ~104 u de largo
    if (!quitar.size) return;
    const completo = ix ? ix.array.slice() : null, resto = []; for (let t = 0; t < n; t++) { const a = tri(t); if (!quitar.has(f(a[0]))) resto.push(...a); }
    barras.fijas.push({ o, completo: ix.array.slice(), resto: Uint32Array.from(resto), idx: ix });
  });
}
// CHASIS ORIGINAL (solo visor): el modelo trae sus propios largueros laterales y un tubo central que ahora duplican a los nuevos (largueros, palieres).
const orig = { mesh: null, completo: null, resto: null, activa: false };
function prepararOriginal() {
  let mesh = null; model.root.traverse((o) => { if (o.isMesh && o.name === 'mesh_0' && o.parent && o.parent.name === 'carroceria') mesh = o; }); if (!mesh) return;
  const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = ix.count, par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
  for (let t = 0; t < n; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
  mesh.updateWorldMatrix(true, false); const inv = model.bodyGroup.matrixWorld.clone().invert(), M = mesh.matrixWorld.clone().premultiply(inv), v = new THREE.Vector3(), C = new Map();
  for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) C.set(r, c = { mn: [9, 9, 9], mx: [-9, -9, -9], nv: 0 }); v.fromBufferAttribute(p, i).applyMatrix4(M); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { c.mn[k] = Math.min(c.mn[k], a[k]); c.mx[k] = Math.max(c.mx[k], a[k]); } c.nv++; }
  const quitar = new Set(); for (const [r, c] of C) { const d = c.mx.map((x, k) => x - c.mn[k]);
    const larguero = c.mn[1] < 0.12 && d[0] < 0.14 && d[2] > 0.6 && Math.abs((c.mn[0] + c.mx[0]) / 2) > 0.24 && Math.abs((c.mn[0] + c.mx[0]) / 2) < 0.42;      // largueros laterales
    const tubo = c.mn[1] < 0.12 && d[0] < 0.2 && d[2] > 1.6 && Math.abs(c.mn[0] + c.mx[0]) < 0.06;      // tubo central (cardán)
    const corto = c.mn[1] < 0.12 && d[0] < 0.14 && d[2] < 0.1 && d[2] > 0.05 && Math.abs(c.mn[2] - 0.32) < 0.03 || (c.mn[1] < 0.12 && d[0] < 0.14 && d[2] < 0.1 && d[2] > 0.05 && Math.abs(c.mn[2] + 0.45) < 0.03);      // soportes cortos de los largueros
    if (larguero || tubo || corto) quitar.add(r); }
  const resto = []; for (let t = 0; t < n; t += 3) { const a = ix.getX(t); if (!quitar.has(f(a))) resto.push(a, ix.getX(t + 1), ix.getX(t + 2)); }
  orig.mesh = mesh; orig.completo = ix.array.slice(); orig.resto = new ix.array.constructor(resto); orig.n = quitar.size; window.__orig = { quitadas: quitar.size, trisQuitados: (n - resto.length) / 3 };
}
// INTERIOR SIMPLE (solo visor): asientos delanteros en 2 cajas, sin patas, sin asientos laterales de atrás, una sola palanca y volante más grueso.
const inte = { partes: [], nuevos: [], volanteViejo: null, activa: false };
function componentes(mesh) {
  if (!mesh.geometry.index) mesh.geometry.setIndex(Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i));
  const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = ix.count, par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
  for (let t = 0; t < n; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
  mesh.updateWorldMatrix(true, false); const inv = model.bodyGroup.matrixWorld.clone().invert(), M = mesh.matrixWorld.clone().premultiply(inv), v = new THREE.Vector3(), C = new Map();
  for (let t = 0; t < n; t += 3) { const r = f(ix.getX(t)); let c = C.get(r); if (!c) C.set(r, c = { mn: [9, 9, 9], mx: [-9, -9, -9], n: 0 }); c.n++; }
  for (let i = 0; i < p.count; i++) { const c = C.get(f(i)); if (!c) continue; v.fromBufferAttribute(p, i).applyMatrix4(M); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { c.mn[k] = Math.min(c.mn[k], a[k]); c.mx[k] = Math.max(c.mx[k], a[k]); } }
  return { f, C, ix, n };
}
// Caja con las esquinas y aristas redondeadas (2 divisiones por lado = 48 triángulos). r = radio del redondeo.
function cajaRedonda(w, h, d, r) {
  const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2), p = g.attributes.position, nrm = g.attributes.normal, H = [w / 2, h / 2, d / 2], I = H.map((x) => x - r), v = new THREE.Vector3(), c = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-I[0], Math.min(I[0], v.x)), Math.max(-I[1], Math.min(I[1], v.y)), Math.max(-I[2], Math.min(I[2], v.z))); dir.copy(v).sub(c);
    if (dir.lengthSq() > 1e-9) { dir.normalize(); v.copy(c).addScaledVector(dir, r); p.setXYZ(i, v.x, v.y, v.z); nrm.setXYZ(i, dir.x, dir.y, dir.z); } }
  g.parameters = { width: w, height: h, depth: d }; return g;
}
function prepararInterior() {
  const buscar = (nm) => { let q = null; model.root.traverse((o) => { if (o.isMesh && o.name === nm && o.parent && o.parent.name === 'carroceria') q = o; }); return q; };
  const E = (c, y0, y1, z0, z1) => c.mn[1] >= y0 && c.mx[1] <= y1 && c.mn[2] >= z0 && c.mx[2] <= z1;
  const reglas = {
    mesh_0: (c) => (c.n === 54 && E(c, 0.19, 0.38, -0.38, 0.01))                                  // patas de los asientos
      || (c.n === 118 && E(c, 0.35, 1.14, -0.65, 0.07) && Math.abs(c.mn[0] + c.mx[0]) / 2 > 0.2 && Math.abs(c.mn[0] + c.mx[0]) / 2 < 0.4)      // asientos delanteros (se rehacen con cajas)
      || (c.n === 40 && E(c, 0.45, 0.63, -1.15, -0.64))                                              // bancos laterales de atrás (tablero y patas)
      || (c.n === 12 && E(c, 0.6, 0.9, 0.0, 0.14) && c.mn[0] > 0.04 && c.mx[0] < 0.45)      // radios del volante original (se sustituyen por los nuevos)
      || (c.n === 86 && E(c, 0.0, 0.55, 0.83, 0.92) && Math.abs(c.mn[0] + c.mx[0]) / 2 > 0.35)      // placas grises que se meten en los neumáticos (delante)
      || (c.n === 86 && E(c, 0.6, 0.85, 0.08, 0.52) && c.mn[0] > 0.15 && c.mx[0] < 0.35)      // columna original con su cabezal gris (se rehace con un tubo centrado)
      || (c.n === 12 && E(c, 0.55, 0.95, -0.05, 0.35) && c.mn[0] > 0.0 && c.mx[0] < 0.5)      // placas grises planas alrededor del volante y la columna
      || (c.n === 60 && E(c, 0.31, 0.39, 0.11, 0.21)) || (c.n === 54 && E(c, 0.37, 0.49, 0.14, 0.3)),      // una de las dos palancas
    mesh_0_2: (c) => c.n === 26 && E(c, 0.41, 0.46, -1.21, -0.58)                                      // base del banco de atrás
  };
  for (const nm of Object.keys(reglas)) { const mesh = buscar(nm); if (!mesh) continue; const { f, C, ix, n } = componentes(mesh); const q = new Set(); for (const [r, c] of C) if (reglas[nm](c)) q.add(r);
    const resto = []; for (let t = 0; t < n; t += 3) { const a = ix.getX(t); if (!q.has(f(a))) resto.push(a, ix.getX(t + 1), ix.getX(t + 2)); }
    inte.partes.push({ mesh, completo: ix.array.slice(), resto: new ix.array.constructor(resto), quitadas: q.size, tris: (n - resto.length) / 3 }); }
  // asientos nuevos: cojín + respaldo
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ color: 0x9b5b3f, roughness: 0.85 })); mat.color.setHex(0x9b5b3f); mat.name = 'asiento';
  for (const x of [1]) {   // solo el asiento del conductor (x +); se quitó el del copiloto
    const cabeza = new THREE.Mesh(cajaRedonda(0.26, 0.2, 0.13, 0.05), mat); cabeza.position.set(x * 0.28, 1.12, -0.465); cabeza.rotation.x = -0.12;
    const cuello = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.05), mat); cuello.position.set(x * 0.28, 1.02, -0.44);
    for (const q of [cabeza, cuello]) { q.frustumCulled = false; q.name = 'chasis'; model.bodyGroup.add(q); inte.nuevos.push(q); }
    const cojin = new THREE.Mesh(cajaRedonda(0.38, 0.17, 0.44, 0.05), mat); cojin.position.set(x * 0.28, 0.405, -0.18);
    const resp = new THREE.Mesh(cajaRedonda(0.38, 0.55, 0.15, 0.055), mat); resp.position.set(x * 0.28, 0.735, -0.435); resp.rotation.x = -0.12;
    for (const q of [cojin, resp]) { q.frustumCulled = false; q.name = 'chasis'; model.bodyGroup.add(q); inte.nuevos.push(q); }
  }
  // extremos de la columna de dirección (cerca y lejos del conductor), en el marco del coche
  let col = null;
  { const mesh = buscar('mesh_0'); if (mesh) { const { f, C } = componentes(mesh); let rr = -1; for (const [r, c] of C) if (c.n === 86 && E(c, 0.6, 0.85, 0.08, 0.52) && c.mn[0] > 0.15 && c.mx[0] < 0.35) rr = r;
    if (rr >= 0) { const p = mesh.geometry.attributes.position, M = mesh.matrixWorld.clone().premultiply(model.bodyGroup.matrixWorld.clone().invert()), pts = [], v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) if (f(i) === rr) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(M).clone());
      pts.sort((a, b) => a.z - b.z); const k = Math.max(2, Math.floor(pts.length * 0.2)), media = (arr) => arr.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(arr.length); col = { P: media(pts.slice(0, k)), Q: media(pts.slice(-k)) }; window.__columna = { P: col.P.toArray(), Q: col.Q.toArray() }; } } }
  if (col) { const eje = col.Q.clone().sub(col.P), L = eje.length(), m2 = patchCurvature(new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.85 })); m2.color.setHex(0x2b2f35); m2.name = 'columna';
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, L, 4, 1, true), m2); tubo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eje.clone().normalize()); tubo.position.copy(col.P).addScaledVector(eje, 0.5); tubo.frustumCulled = false; tubo.name = 'chasis'; model.bodyGroup.add(tubo); inte.nuevos.push(tubo); }
  // volante más grueso: aro, buje y tres radios, en el mismo plano que el original
  const vol = model.root.getObjectByName('volante'), vm = vol && vol.children.find((c) => c.isMesh);
  if (vm) {
    const g = vm.geometry, p = g.attributes.position, c0 = new THREE.Vector3(), q = new THREE.Vector3(), pts = []; for (let i = 0; i < p.count; i++) { pts.push(new THREE.Vector3().fromBufferAttribute(p, i)); c0.add(pts[i]); } c0.divideScalar(p.count);
    // normal del plano: eje de menor variación (probamos 3 ejes de la covarianza con potencia inversa simple)
    const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const a of pts) { q.copy(a).sub(c0); const w = [q.x, q.y, q.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += w[i] * w[j]; }
    const M3 = new THREE.Matrix3().set(cov[0][0], cov[0][1], cov[0][2], cov[1][0], cov[1][1], cov[1][2], cov[2][0], cov[2][1], cov[2][2]);
    let best = null, bv = 1e30; for (let k = 0; k < 400; k++) { const d = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); const e = d.clone().applyMatrix3(M3).dot(d); if (e < bv) { bv = e; best = d; } }
    let R = 0; for (const a of pts) { q.copy(a).sub(c0); q.addScaledVector(best, -q.dot(best)); R += q.length(); } R /= pts.length;
    const grupo = new THREE.Group(); grupo.position.copy(c0); grupo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), best); vm.parent.add(grupo); grupo.scale.setScalar(0.01); grupo.position.multiplyScalar(0.01);
    if (col) { vol.updateWorldMatrix(true, false); const aV = (p) => vol.worldToLocal(model.bodyGroup.localToWorld(p.clone())), Pv = aV(col.P), Qv = aV(col.Q); grupo.position.copy(Pv); grupo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), Pv.clone().sub(Qv).normalize()); }      // centrado en la columna y perpendicular a ella
    // aro con más tramos en la mitad de arriba (la que se ve) y pocos abajo: parece redondo gastando casi lo mismo
    const arriba = new THREE.Vector3(0, 0, 1).applyQuaternion(grupo.quaternion.clone().invert()), a0 = Math.atan2(arriba.y, arriba.x), angs = [];
    for (let k = 0; k < 12; k++) angs.push(a0 + k * Math.PI / 6);
    const tubo = R * 0.105, V = [], I = [], NS = 3;
    for (const an of angs) for (let j = 0; j < NS; j++) { const ph = Math.PI / 2 + j * 2 * Math.PI / NS, rr = R + Math.cos(ph) * tubo, zz = Math.sin(ph) * tubo; V.push(Math.cos(an) * rr, Math.sin(an) * rr, zz); }
    for (let i = 0; i < angs.length; i++) { const n = (i + 1) % angs.length; for (let j = 0; j < NS; j++) { const j2 = (j + 1) % NS, p0 = i * NS + j, p1 = i * NS + j2, q0 = n * NS + j, q1 = n * NS + j2; I.push(p0, q0, p1, p1, q0, q1); } }
    const gAro = new THREE.BufferGeometry(); gAro.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); gAro.setIndex(I); const gPlano = gAro.toNonIndexed(); gPlano.computeVertexNormals();
    const mv = patchCurvature(new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.8 })); mv.color.setHex(0x1b1d22); mv.name = 'volante_nuevo';
    const aro = new THREE.Mesh(gPlano, mv); const buje = new THREE.Mesh(new THREE.BoxGeometry(R * 0.2, R * 0.2, R * 0.12), mv); grupo.add(aro, buje);
    for (const a of [a0 - Math.PI / 2, a0 + Math.PI / 6, a0 + Math.PI * 5 / 6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(R * 0.9, R * 0.1, R * 0.075), mv); r.position.set(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0); r.rotation.z = a; grupo.add(r); }
    for (const o of grupo.children) o.frustumCulled = false; inte.nuevos.push(grupo); inte.volanteViejo = vm; window.__volante = { R, normal: best.toArray(), centro: c0.toArray() };
  }
  { const mesh = buscar('mesh_0'); const { C } = componentes(mesh); window.__cerca2 = []; for (const [r, c] of C) if (Math.abs(c.mx[0] + c.mn[0]) / 2 > 0.3 && c.mx[1] > -0.1 && c.mn[1] < 0.55 && Math.abs((c.mn[2] + c.mx[2]) / 2) > 0.7 && Math.abs((c.mn[2] + c.mx[2]) / 2) < 1.35) window.__cerca2.push([c.n, c.mn.map(v => +v.toFixed(2)), c.mx.map(v => +v.toFixed(2))]); }
  { const mesh = buscar('mesh_0'); const { C } = componentes(mesh), ix = mesh.geometry.index; window.__cerca = []; for (const [r, c] of C) if (c.mx[0] > 0.0 && c.mn[0] < 0.5 && c.mx[1] > 0.55 && c.mn[1] < 0.95 && c.mn[2] < 0.6 && c.mx[2] > -0.1) window.__cerca.push([c.n, c.mn.map(v => +v.toFixed(2)), c.mx.map(v => +v.toFixed(2))]); }
  window.__interior = inte.partes.map((x) => [x.quitadas, x.tris]);
}
// CABINA MÁS ALTA (solo visor): de y 1,00 (bajo las ventanas) a y 1,40 (techo) los vértices se estiran hacia arriba; por encima (techo, baca, carga) sube todo igual y la baca queda pegada al techo.
// Las piezas pequeñas (espejos, tornillos, bisagras, luces, pies de baca) suben enteras, sin deformarse; cristales, marcos y carrocería se estiran. Solo cabina (z < 0,45). Botón "Cabina" = antes / después.
const CABINA_SUBE = 0.1, CABINA_Y0 = 1.0, CABINA_Y1 = 1.4; const cabinaGeos = []; let cabinaAlta = true;
function ponerCabina(alta) { cabinaAlta = alta; for (const c of cabinaGeos) { const p = c.g.attributes.position; p.array.set(alta ? c.despues : c.antes); p.needsUpdate = true; c.g.computeBoundingBox(); c.g.computeBoundingSphere(); } }
// PIES DE LA BACA: los 4 pies negros (y sus 2 tornillos cada uno) caían justo en la curva redondeada de las esquinas de la baca y quedaban sueltos en el aire.
// Se mueven a lo largo del coche hasta el tramo recto del lateral de la baca (delanteros 0,25 m atrás, traseros 0,20 m adelante).
// Alternativa aplicada: los pies se quedan donde estaban y solo se alarga su extremo interior (hacia el centro) para que toque la barra de la baca.
function alargarPies() {
  const inv = model.bodyGroup.matrixWorld.clone().invert(), v = new THREE.Vector3(); let n = 0; model.root.updateWorldMatrix(true, true);
  model.root.traverse((m) => { if (!m.isMesh || m.name !== 'mesh_4' || !m.parent || m.parent.name !== 'coche') return;
    const cc = componentes(m), p = m.geometry.attributes.position, M = inv.clone().multiply(m.matrixWorld), Mi = M.clone().invert();
    for (let i = 0; i < p.count; i++) { const c = cc.C.get(cc.f(i)); if (!c || c.n !== 18 || Math.abs((c.mn[0] + c.mx[0]) / 2) < 0.55) continue; v.fromBufferAttribute(p, i).applyMatrix4(M);
      if (Math.abs(v.x) < 0.63) { v.x -= Math.sign(v.x) * 0.1; v.applyMatrix4(Mi); p.setXYZ(i, v.x, v.y, v.z); n++; } }
    p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); });
  window.__piesAlargados = n;
}
function acercarPies() {
  const inv = model.bodyGroup.matrixWorld.clone().invert(), v = new THREE.Vector3(); let n = 0;
  model.root.updateWorldMatrix(true, true);
  model.root.traverse((m) => { if (!m.isMesh) return; const pie = m.name === 'mesh_4' && m.parent && m.parent.name === 'coche', tor = m.name === 'baca' && m.parent && m.parent.name === 'carroceria'; if (!pie && !tor) return;
    const cc = componentes(m), p = m.geometry.attributes.position, M = inv.clone().multiply(m.matrixWorld), Mi = M.clone().invert(), dz = new Map();
    for (const [r, c] of cc.C) { const cz = (c.mn[2] + c.mx[2]) / 2, cx = (c.mn[0] + c.mx[0]) / 2, cy = (c.mn[1] + c.mx[1]) / 2; if (Math.abs(cx) < 0.55 || cy < 1.35 || cy > 1.7 || cz > -0.1 || cz < -1.3) continue;
      if ((pie && c.n === 18) || (tor && c.n === 32)) dz.set(r, cz > -0.6 ? -0.25 : 0.2); }
    for (let i = 0; i < p.count; i++) { const d = dz.get(cc.f(i)); if (d === undefined) continue; v.fromBufferAttribute(p, i).applyMatrix4(M); v.z += d; v.applyMatrix4(Mi); p.setXYZ(i, v.x, v.y, v.z); n++; }
    p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); });
  window.__pies = n;
}
// JAULA ANTIVUELCO sencilla (roja, tubos de 5 lados sin tapas: 10 triángulos cada uno): arco trasero con cruz, arco delantero y tres barras de techo. Todo dentro de la cabina, a la vista por las ventanas.
let jaulaGrupo = null;
// Jaula de carrera: tubos GRUESOS de 5 lados con las esquinas redondeadas (curvas), todos en UNA sola malla. Arco trasero con cruz y barra, arco delantero,
// carriles de techo, barras de puerta y tirantes traseros. Las rectas son un solo tramo (2 anillos): los triángulos solo se gastan en las curvas.
function jaula() {
  const m = patchCurvature(new THREE.MeshStandardMaterial({ color: 0xc4281c, roughness: 0.22, metalness: 0.3 })); m.color.setHex(0xd02a18); m.name = 'jaula'; jaulaMat = m; colorJaula(); m.side = THREE.DoubleSide;
  const ref = [...pintura][0]; if (ref && ref.envMap) { m.envMap = ref.envMap; m.envMapIntensity = 1.8; }
  const X = 0.52, Y0 = 0.2, Y1 = 1.36, ZT = -0.6, ZD = 0.1, LADOS = 5, pos = [], idx = [];
  const redondear = (P, rc) => { const o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const p = P[i], d0 = P[i - 1].clone().sub(p), d1 = P[i + 1].clone().sub(p), r = Math.min(rc, d0.length() * 0.45, d1.length() * 0.45), a = p.clone().add(d0.normalize().multiplyScalar(r)), c = p.clone().add(d1.normalize().multiplyScalar(r)); o.push(a); for (const t of [0.25, 0.5, 0.75]) o.push(a.clone().multiplyScalar((1 - t) * (1 - t)).add(p.clone().multiplyScalar(2 * t * (1 - t))).add(c.clone().multiplyScalar(t * t))); o.push(c); } o.push(P[P.length - 1]); return o; };
  // tubo: sección de 5 lados que sigue la línea con un marco que NO se retuerce (transporte paralelo), así las esquinas no se pliegan.
  const tubo = (pts, r, rc = 0.11) => { const P = redondear(pts.map((q) => new THREE.Vector3(...q)), rc), N = P.length, base = pos.length / 3;
    const T = P.map((_, i) => P[Math.min(i + 1, N - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize());
    let n1 = new THREE.Vector3().crossVectors(T[0], Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    for (let i = 0; i < N; i++) { n1.sub(T[i].clone().multiplyScalar(n1.dot(T[i]))).normalize(); const n2 = new THREE.Vector3().crossVectors(T[i], n1).normalize();
      for (let k = 0; k < LADOS; k++) { const an = (k / LADOS) * Math.PI * 2, q = P[i].clone().add(n1.clone().multiplyScalar(Math.cos(an) * r)).add(n2.clone().multiplyScalar(Math.sin(an) * r)); pos.push(q.x, q.y, q.z); } }
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < LADOS; k++) { const a = base + i * LADOS + k, b = base + i * LADOS + (k + 1) % LADOS, c = a + LADOS, d = b + LADOS; idx.push(a, b, c, b, d, c); }
    for (const [i0, inv] of [[0, 0], [N - 1, 1]]) { const ci = pos.length / 3; pos.push(P[i0].x, P[i0].y, P[i0].z); for (let k = 0; k < LADOS; k++) { const a = base + i0 * LADOS + k, b = base + i0 * LADOS + (k + 1) % LADOS; if (inv) idx.push(ci, b, a); else idx.push(ci, a, b); } } };
  tubo([[-X, 0.47, ZT], [-X, Y1, ZT], [X, Y1, ZT], [X, 0.47, ZT]], 0.042, 0.14);   // los pies apoyan en el suelo de la carrocería (y 0,44-0,47 sobre el hueco de la rueda)                  // arco trasero
  tubo([[-X, Y0, ZD], [-X, Y1, ZD], [X, Y1, ZD], [X, Y0, ZD]], 0.04, 0.14);               // arco delantero
  for (const sg of [-1, 1]) {
    tubo([[sg * (X - 0.035), Y1 - 0.025, ZT], [sg * (X - 0.035), Y1 - 0.025, ZD]], 0.03);                                           // carril de techo
    tubo([[sg * X, 0.74, ZT], [sg * X, 0.74, ZD]], 0.03);                                        // barra de puerta
  }
  tubo([[0, Y1, ZT], [0, Y1, ZD]], 0.03);                                                        // barra central de techo
  tubo([[-X, 0.52, ZT], [X, Y1 - 0.1, ZT]], 0.032); tubo([[X, 0.52, ZT], [-X, Y1 - 0.1, ZT]], 0.032);   // cruz
  // tres tirantes: de la barra de arriba del arco trasero (izq, centro, dcha) en diagonal hacia atrás hasta el suelo, cerca de la puerta trasera
  for (const xx of [-X, 0, X]) { const xs = xx * (X - 0.035) / X; tubo([[xs, xx ? Y1 - 0.025 : Y1, ZT], [xx, 0.5, ZT - 0.7]], 0.03, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  jaulaGrupo = new THREE.Group(); jaulaGrupo.name = 'jaula'; const malla = new THREE.Mesh(g, m); jaulaGrupo.add(malla); model.bodyGroup.add(jaulaGrupo); window.__jaula = idx.length / 3;
}
function subirCabina() {
  const sinTocar = /^(antena|mesh_9|tapa_neumatico|amort|chasis|tirante|volante|muelle|bajo|neumatico|llanta|rueda)/;
  model.root.updateWorldMatrix(true, true); const inv = model.bodyGroup.matrixWorld.clone().invert(), hechas = new Set(); const v = new THREE.Vector3(); let tocadas = 0;
  model.root.traverse((o) => { if (!o.isMesh || hechas.has(o.geometry)) return; if (sinTocar.test(o.name) || sinTocar.test(o.parent && o.parent.name || '') || /^(neumatico|llanta|tapa)$/.test(o.material.name)) return;
    const M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert(), p = o.geometry.attributes.position, antes = p.array.slice(); let cambio = 0;
    const nm = o.material.name, estira = nm === 'glass', cc = componentes(o), peso = (y) => Math.min(1, Math.max(0, (y - CABINA_Y0) / (CABINA_Y1 - CABINA_Y0)));
    for (let i = 0; i < p.count; i++) { const c = cc.C.get(cc.f(i)); if (!c) continue; v.fromBufferAttribute(p, i).applyMatrix4(M);
      const pequena = !estira && c.n <= (nm === 'oscuro' ? 16 : 300) && (c.mx[1] - c.mn[1]) < 0.25;   // tornillos, bisagras, espejos, luces, patas...: se mueven ENTEROS (con lo que sube su sitio), sin deformarse
      const cy = (c.mn[1] + c.mx[1]) / 2, cz = (c.mn[2] + c.mx[2]) / 2, cx = (c.mn[0] + c.mx[0]) / 2;
      const dentro = pequena ? (cz < 0.45 && Math.abs(cx) < 0.8) : (v.z < 0.45 && Math.abs(v.x) < 0.8);
      const d = !dentro ? 0 : CABINA_SUBE * peso(pequena ? cy : v.y);
      if (d > 0) { v.y += d; v.applyMatrix4(Mi); p.setXYZ(i, v.x, v.y, v.z); cambio++; } }
    if (cambio) { cabinaGeos.push({ g: o.geometry, antes, despues: p.array.slice() }); p.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); hechas.add(o.geometry); tocadas++; } });
  window.__cabina = { mallas: tocadas };
}
// Restos del coche anterior que seguían bajo la carrocería (bandeja del suelo con nervios, travesaños y el forro oscuro de los pasos de rueda): se quitan de los índices de las mallas
// (piezas = trozos de malla conectados; se eligen por nº de vértices y por estar bajos). El GLB original no se toca.
function quitarViejos() {
  model.root.updateWorldMatrix(true, true); const v = new THREE.Vector3(), info = [];
  const sel = { mesh_0: (c) => (c.n === 390 || c.n === 258) && c.mn[1] < 0.7, mesh_0_2: (c) => c.n === 192 && c.mn[1] < 0.7 };
  for (const part of inte.partes) { const f0 = sel[part.mesh.name]; if (!f0) continue;
    const { geometry: g } = part.mesh, p = g.attributes.position, ix = g.index, par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
    for (let t = 0; t < ix.count; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) C.set(r, c = { mn: [9, 9, 9], mx: [-9, -9, -9], n: 0 }); v.fromBufferAttribute(p, i).applyMatrix4(part.mesh.matrixWorld); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { c.mn[k] = Math.min(c.mn[k], a[k]); c.mx[k] = Math.max(c.mx[k], a[k]); } c.n++; }
    const q = new Set(); for (const [r, c] of C) if (f0(c)) q.add(r);
    const filtra = (arr) => { const o = []; for (let t = 0; t < arr.length; t += 3) if (!q.has(f(arr[t]))) o.push(arr[t], arr[t + 1], arr[t + 2]); return new arr.constructor(o); };
    part.resto = filtra(part.resto); part.completo = filtra(part.completo); info.push(part.mesh.name + ': ' + q.size + ' piezas'); }
  window.__viejos = info;
}
function interiorPonerQuitar(on) {
  inte.activa = on; for (const x of inte.partes) x.mesh.geometry.setIndex(new THREE.BufferAttribute(on ? x.resto : x.completo, 1));
  for (const q of inte.nuevos) q.visible = on; if (inte.volanteViejo) inte.volanteViejo.visible = !on; 
}
function originalPonerQuitar(q) { if (!orig.mesh) return; orig.mesh.geometry.setIndex(new THREE.BufferAttribute(q ? orig.resto : orig.completo, 1)); orig.activa = !q; }
function barrasPonerQuitar(quitadas) {
  barras.activa = quitadas;
  for (const b of barras.fijas) { if (b.ocultar) b.o.visible = !quitadas; else b.o.geometry.setIndex(new THREE.BufferAttribute(quitadas ? b.resto : b.completo, 1)); }
}
// PARTE ROJA DE LA CAJA DE HERRAMIENTAS = siempre azul (como la jaula del coche rojo), en los tres colores del coche. Su rojo va pintado en la malla (color por vértice): se guardan esos vértices y se recolorean al cambiar el color del coche.
let cajaIdx = null, cajaMesh = null;
function colorCaja() {
  if (!model) return;
  if (!cajaIdx) {
    let h = null; model.root.traverse((o) => { if (o.name === 'carga_baca') o.traverse((q) => { if (q.isMesh && q.name === 'mesh_4' && q.geometry.attributes.color) h = q; }); }); if (!h) return;
    h.updateWorldMatrix(true, false); const g = h.geometry, p = g.attributes.position, ix = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i), ca = g.attributes.color.array, W = [];
    for (let i = 0; i < p.count; i++) W.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(h.matrixWorld));
    const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, key = new Map();
    for (let i = 0; i < p.count; i++) { const k = W[i].x.toFixed(3) + ',' + W[i].y.toFixed(3) + ',' + W[i].z.toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { par[f(ix[t + 1])] = f(ix[t]); par[f(ix[t + 2])] = f(ix[t]); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) { c = { v: [], mn: [9, 9, 9], mx: [-9, -9, -9] }; C.set(r, c); } c.v.push(i); ['x', 'y', 'z'].forEach((q, j) => { c.mn[j] = Math.min(c.mn[j], W[i][q]); c.mx[j] = Math.max(c.mx[j], W[i][q]); }); }
    cajaIdx = []; cajaMesh = h;
    for (const c of C.values()) { if (c.v.length !== 756 || c.mn[0] < 0.2 || c.mx[0] > 0.6) continue; for (const i of c.v) if (ca[i * 3] > 60 && ca[i * 3] > 3 * Math.max(ca[i * 3 + 1], ca[i * 3 + 2])) cajaIdx.push(i); }
    window.__caja = cajaIdx.length;
  }
  const ca = cajaMesh.geometry.attributes.color.array, c = [4, 24, 141];
  for (const i of cajaIdx) { ca[i * 3] = c[0]; ca[i * 3 + 1] = c[1]; ca[i * 3 + 2] = c[2]; } cajaMesh.geometry.attributes.color.needsUpdate = true;
}
// ESTERILLA ROJA (pieza larga de la baca, material 'rojo') en el amarillo de los muelles, siempre.
function esterillaAmarilla() {
  let mu = null; model.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.name === 'muelle') mu = m; });
  const col = mu ? (mu.userData.colorOrig || mu.color).clone() : new THREE.Color(0xe8a317); let n = 0, mat = null;
  model.root.traverse((o) => { if (o.name !== 'carga_baca') return; o.traverse((q) => { if (!q.isMesh) return; const ms = [].concat(q.material); if (!ms.some((m) => m.name === 'rojo')) return;
    if (!mat) { mat = ms.find((m) => m.name === 'rojo').clone(); mat.name = 'esterilla'; mat.color.copy(col); patchCurvature(mat); }
    q.material = Array.isArray(q.material) ? ms.map((m) => m.name === 'rojo' ? mat : m) : mat; n++; }); });
  window.__esterilla = n;
}
// CARGA DE LA BACA (solo visor): (1) las dos lamas negras de la baca (48 vértices, 1,13 m de ancho) venían DENTRO del nodo de la carga y se movían con ella: pasan a un
// mesh fijo del chasis; (2) la carga se reduce un 3 % (CARGA_ESC) alrededor del centro de su base para que no roce la baca al moverse.
const CARGA_ESC = 0.97, CARGA_SUBE_V = new THREE.Vector3(0, 0.056, 0);   // la base de la carga quedaba 5 cm hundida en las lamas y travesaños de la baca: se sube para que APOYE encima
function ajustarCarga() {
  const carga = model.root.getObjectByName('carga_baca'); if (!carga) return; model.root.updateMatrixWorld(true);
  let h = null; carga.traverse((q) => { if (q.isMesh && q.name === 'mesh_4' && q.geometry.attributes.color) h = q; }); let lamas = 0;
  if (h) {
    const g = h.geometry, p = g.attributes.position, ix = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i), W = [];
    for (let i = 0; i < p.count; i++) W.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(h.matrixWorld));
    const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, key = new Map();
    for (let i = 0; i < p.count; i++) { const k = W[i].x.toFixed(3) + ',' + W[i].y.toFixed(3) + ',' + W[i].z.toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { par[f(ix[t + 1])] = f(ix[t]); par[f(ix[t + 2])] = f(ix[t]); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) { c = { n: 0, mn: 9, mx: -9 }; C.set(r, c); } c.n++; c.mn = Math.min(c.mn, W[i].x); c.mx = Math.max(c.mx, W[i].x); }
    const sel = new Set(); for (const [r, c] of C) if (c.n === 48 && c.mx - c.mn > 1.0) sel.add(r);
    const quedan = [], pos = [], nor = [], cl = [], nrm = g.attributes.normal, ca = g.attributes.color;
    for (let t = 0; t < ix.length; t += 3) { if (sel.has(f(ix[t]))) { lamas++; for (let k = 0; k < 3; k++) { const i = ix[t + k]; pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i)); cl.push(ca.array[i * 3], ca.array[i * 3 + 1], ca.array[i * 3 + 2]); } } else quedan.push(ix[t], ix[t + 1], ix[t + 2]); }
    if (lamas) {
      g.setIndex(quedan); const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); ng.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(cl), 3, true));
      const nm = new THREE.Mesh(ng, h.material); nm.name = 'baca_lamas'; carga.parent.add(nm); carga.parent.updateMatrixWorld(true);
      nm.applyMatrix4(new THREE.Matrix4().copy(carga.parent.matrixWorld).invert().multiply(h.matrixWorld));
    }
  }
  // reducción: centro de la base de la carga (en el mundo: x,z centrados, y mínima), escala uniforme
  const meshes = []; carga.traverse((q) => { if (q.isMesh) meshes.push(q); }); const bb = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of meshes) { const pp = m.geometry.attributes.position, idx = m.geometry.index; const usados = idx ? new Set(idx.array) : null; for (let i = 0; i < pp.count; i++) if (!usados || usados.has(i)) bb.expandByPoint(v.fromBufferAttribute(pp, i).applyMatrix4(m.matrixWorld)); }
  const C0 = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2), ant = bb.getSize(new THREE.Vector3()).clone();
  for (const m of meshes) { const pp = m.geometry.attributes.position, Mi = new THREE.Matrix4().copy(m.matrixWorld).invert(); for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i).applyMatrix4(m.matrixWorld).sub(C0).multiplyScalar(CARGA_ESC).add(C0).add(CARGA_SUBE_V).applyMatrix4(Mi); pp.setXYZ(i, v.x, v.y, v.z); } pp.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
  window.__cargaAjuste = { lamas: lamas, ancho: +ant.x.toFixed(3), largo: +ant.z.toFixed(3), alto: +ant.y.toFixed(3) };
}
// BACA 5 % MÁS LARGA (solo visor): todas las piezas de la baca (marco, patas, lamas) se estiran BACA_K en z alrededor del centro del marco (hacia delante y hacia atrás a la vez);
// las luces de la barra y sus anclas se desplazan lo que se mueve su sitio (sin deformar las lentes).
const BACA_K = 1.05;
function alargarBaca() {
  model.root.updateMatrixWorld(true);
  const marco = model.root.getObjectByName('baca'); if (!marco) return;
  const bb = new THREE.Box3(), v = new THREE.Vector3(), pp = marco.geometry.attributes.position, usados = marco.geometry.index ? new Set(marco.geometry.index.array) : null; for (let i = 0; i < pp.count; i++) if (!usados || usados.has(i)) bb.expandByPoint(v.fromBufferAttribute(pp, i).applyMatrix4(marco.matrixWorld));
  const zc = (bb.min.z + bb.max.z) / 2, dzFrente = (bb.max.z - zc) * (BACA_K - 1), largoAntes = bb.max.z - bb.min.z;
  const mover = (m, f) => { const a = m.geometry.attributes.position, Mi = new THREE.Matrix4().copy(m.matrixWorld).invert(), usa = m.geometry.index ? new Set(m.geometry.index.array) : null; for (let i = 0; i < a.count; i++) { if (usa && !usa.has(i)) continue; v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); v.z = f(v.z); v.applyMatrix4(Mi); a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); };
  const estirar = (z) => zc + BACA_K * (z - zc); let n = 0;
  model.root.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const nombre = m.name, mat = [].concat(m.material).map((x) => x.name).join(',');
    const b = new THREE.Box3(), a = m.geometry.attributes.position, us = m.geometry.index ? new Set(m.geometry.index.array) : null; for (let i = 0; i < a.count; i++) if (!us || us.has(i)) b.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)); if (b.isEmpty()) return;
    const enBaca = b.min.y > 1.99 && b.max.y < 2.26;
    if (nombre === 'baca' || nombre === 'baca_lamas' || (nombre === 'mesh_4' && m.parent && m.parent.name === 'coche')) { mover(m, estirar); n++; }
    else if (enBaca && b.min.z > 0.0 && b.max.z < 0.15 && Math.abs(b.max.x) < 0.6 && (nombre === 'detalle' || /lente_antiniebla_baca/.test(mat) || (nombre === '' && mat === ''))) { mover(m, (z) => z + dzFrente); n++; }
  });
  model.root.traverse((o) => { if (/^ancla_antiniebla_baca/.test(o.name)) { const w = o.getWorldPosition(new THREE.Vector3()); w.z += dzFrente; o.parent.worldToLocal(w); o.position.copy(w); n++; } });
  model.root.updateMatrixWorld(true); window.__bacaLarga = { piezas: n, dzFrente: +dzFrente.toFixed(3), largoAntes: +largoAntes.toFixed(3) };
}
// Rojo muy brillante (laca con muchos reflejos) y llantas blancas mate, como la referencia. Se reaplica tras "Pintura brillante/mate", que reajusta los materiales.
let brilloRojo = true;
function vestirRojoYLlantas() {
  const llantas = new Set(); model.root.traverse((o) => { if (o.isMesh && o.material.name === 'llanta') llantas.add(o.material); });
  for (const m of pintura) { m.roughness = 0.1; m.metalness = 0.3; m.envMapIntensity = 1.9; }
  for (const m of llantas) { m.color.setHex(0xf1efe8); m.roughness = 0.9; m.metalness = 0; m.envMapIntensity = 0.15; }
}
// Espejos: el modelo deja la cara de atrás de la carcasa SIN triángulos (se ve el hueco). Se tapa con un octógono oscuro, a ras del borde (z 0,157), en los dos lados.
function tapaEspejos() {
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8 })); mat.color.setRGB(0.03, 0.03, 0.03); mat.name = 'espejo_tapa'; mat.side = THREE.DoubleSide;
  const oct = [[-0.74, 1.502], [-0.666, 1.502], [-0.654, 1.486], [-0.654, 1.313], [-0.666, 1.29], [-0.74, 1.29], [-0.751, 1.313], [-0.751, 1.486]];
  const z = 0.1575, body = model.bodyGroup; body.updateMatrixWorld(true);
  for (const sx of [-1, 1]) {
    const pts = oct.map(([x, y]) => body.worldToLocal(new THREE.Vector3(x * sx, y, z))), pos = [];
    for (let i = 1; i < 7; i++) pos.push(pts[0].x, pts[0].y, pts[0].z, pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const me = new THREE.Mesh(g, mat); me.name = 'espejo_tapa_' + (sx < 0 ? 'dcha' : 'izq'); body.add(me);
  }
  // el espejo derecho además tiene un triángulo suelto con la pintura del coche (rojo) en la muesca del brazo: se tapa por sus dos caras con otro oscuro
  const tri = []; for (const dx of [-0.0008, 0.0008]) for (const [y, zz] of [[1.43, 0.167], [1.362, 0.167], [1.383, 0.176]]) { const q = body.worldToLocal(new THREE.Vector3(-0.714 + dx, y, zz)); tri.push(q.x, q.y, q.z); }
  const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); gt.computeVertexNormals();
  const mt = new THREE.Mesh(gt, mat); mt.name = 'espejo_tapa_muesca'; body.add(mt);
}
// Antena: 8 tramos encadenados (cada uno una malla de 20 u en z). Se alarga ×1,35 estirando cada tramo y separando los nodos; la física solo gira los nodos, así que sigue igual. Material negro propio.
function alargarAntena() {
  const F = 1.35, raiz = model.root.getObjectByName('antena_0'); if (!raiz) return;
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.5, metalness: 0.2 })); mat.color.setHex(0x0c0c0e); mat.name = 'antena_negra';
  for (let n = raiz; n; n = n.children.find((c) => c.name && c.name.startsWith('antena_'))) {
    if (n.geometry) { n.geometry = n.geometry.clone(); n.geometry.scale(1, 1, F); n.material = mat; }
    if (n !== raiz) n.position.z *= F;
  }
}
// PIEZA NEGRA TRASERA A ROJO (solo visor): la viga negra de 0,94 m (z -1,38..-1,30) y sus 4 escuadras, entre los dos tubos plateados, pasan al rojo del gancho de remolque; los tubos plateados no se tocan.
function defensaTraseraRoja() {
  model.root.updateWorldMatrix(true, true); const v = new THREE.Vector3(); let n = 0;
  model.root.traverse((o) => { if (!o.isMesh || o.name !== 'mesh_0' || !o.parent || o.parent.name !== 'carroceria') return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, col = g.attributes.color; if (!ix || !col) return; const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
    for (let t = 0; t < ix.count; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
    const C = new Map(), used = new Set(); for (let t = 0; t < ix.count; t++) used.add(ix.getX(t));
    for (const i of used) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const r = f(i); let c = C.get(r); if (!c) C.set(r, c = { mnx: 9, mxx: -9, mny: 9, mxy: -9, mnz: 9, mxz: -9, vs: [] }); c.mnx = Math.min(c.mnx, v.x); c.mxx = Math.max(c.mxx, v.x); c.mny = Math.min(c.mny, v.y); c.mxy = Math.max(c.mxy, v.y); c.mnz = Math.min(c.mnz, v.z); c.mxz = Math.max(c.mxz, v.z); c.vs.push(i); }
    for (const c of C.values()) { if (c.mnz < -1.40 || c.mxz > -1.20 || c.mnx < -0.5 || c.mxx > 0.5 || c.mny < 0.55 || c.mxy > 0.8) continue; const oscuros = c.vs.filter((i) => col.getX(i) < 0.1 && col.getY(i) < 0.1); if (!oscuros.length) continue;
      for (const i of oscuros) col.setXYZ(i, 0.69, 0.02, 0.01); col.needsUpdate = true; n += oscuros.length; } });
  window.__defensaRoja = n;
}
// CROMO DE LOS BAJOS (solo visor): los metales plateados de los bajos y el bull bar tienen el aspecto del cromo de los faros; en pintura mate pasan al mismo gris apagado que los aros de las luces (0x9aa0a8) y sin reflejo, como ellos.
function cromoBajos() {
  const hechos = new Set(); model.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (!(m.name === 'bajo_plata' || m.name === 'tirante_acero' || m.name === 'cromo') || hechos.has(m)) continue; hechos.add(m);
    if (brilloRojo) { m.color.setHex(0xc8cbcc); m.roughness = 0.18; m.metalness = 0.75; m.envMapIntensity = 1.1; } else { m.color.setHex(0x9aa0a8); m.roughness = 0.89; m.metalness = 0; m.envMapIntensity = 0; } } });
  window.__bajosCromo = hechos.size;
}
// DIFERENCIALES ROJOS (solo visor): el aro metálico de cada cúpula roja (2 piezas de 264 triángulos, z ±0,93) y el bloque negro de detrás del eje trasero (40 triángulos, x ±0,10) pasan al material rojo de la cúpula; los tubos del eje siguen negros.
function diferencialesRojos() {
  let rojo = null; model.root.traverse((o) => { if (!rojo && o.isMesh && o.material.name === 'bajo_rojo') rojo = o.material; }); if (!rojo) { window.__difRojos = -1; return; }
  model.root.updateWorldMatrix(true, true); const v = new THREE.Vector3(); let n = 0;
  const lista = []; model.root.traverse((o) => { const aro = o.isMesh && o.name === 'bajo' && o.material.name === 'bajo_plata', eje = o.isMesh && (o.name === 'eje_trasero_malla' || (o.name === 'mesh_10' && o.parent && o.parent.name === 'eje_delantero_malla')); if (aro || eje) lista.push([o, aro]); });
  for (const [o, aro] of lista) {
    const g = o.geometry, p = g.attributes.position, nrm = g.attributes.normal, ix = g.index; if (!ix) continue; const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
    for (let t = 0; t < ix.count; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
    const C = new Map(); for (let t = 0; t < ix.count; t += 3) { const r = f(ix.getX(t)); let c = C.get(r); if (!c) C.set(r, c = { mnx: 9, mxx: -9, mnz: 9, mxz: -9, tris: [] }); c.tris.push(t); for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix.getX(t + k)).applyMatrix4(o.matrixWorld); c.mnx = Math.min(c.mnx, v.x); c.mxx = Math.max(c.mxx, v.x); c.mnz = Math.min(c.mnz, v.z); c.mxz = Math.max(c.mxz, v.z); } }
    const mover = new Set(); for (const c of C.values()) { const ancho = c.mxx - c.mnx, zc = (c.mnz + c.mxz) / 2;
      const esAro = aro && c.tris.length === 264 && ancho < 0.17 && ancho > 0.15 && Math.abs(Math.abs(zc) - 0.93) < 0.03, esBloque = !aro && c.tris.length === 40 && ancho < 0.21 && ancho > 0.19 && Math.abs(zc) > 0.8;
      if (esAro || esBloque) c.tris.forEach((t) => mover.add(t)); }
    if (!mover.size) continue; const pos = [], nor = [], quedan = [];
    for (let t = 0; t < ix.count; t += 3) { if (mover.has(t)) { for (let k = 0; k < 3; k++) { const j = ix.getX(t + k); pos.push(p.getX(j), p.getY(j), p.getZ(j)); if (nrm) nor.push(nrm.getX(j), nrm.getY(j), nrm.getZ(j)); } } else quedan.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nrm) ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const q = new THREE.Mesh(ng, rojo); q.name = 'bajo'; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.frustumCulled = false; o.parent.add(q); g.setIndex(quedan); n += mover.size;
  }
  window.__difRojos = n;
}
// BULL BAR PLATEADO (solo visor): el marco de tubo (468 vértices, x ±0,65, y 0,87-1,12) y sus dos montantes verticales (294 vértices cada uno, x ±0,27) se pasan a una malla nueva con el MISMO material cromado que los aros de los faros (cromo).
function frontalBlanco() { model.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.name === 'marco_parrilla') m.color.setHex(0xf2f0ea); }); }
// CALANDRA: faros (aro cromado, lente, cristal y sombra negra) y parrilla negra un poco más grandes (solo visor): se escalan en x/y alrededor de su centro, sin tocar la profundidad.
function agrandarCalandra(kLuz = 1.36, kRej = 1.12) {
  model.root.updateWorldMatrix(true, true); let faros = 0, rej = 0; const v = new THREE.Vector3();
  model.root.traverse((o) => { if (!o.isMesh || !o.geometry.index || o.name === 'mesh_0_7' || o.name === 'baca') return;
    const g = o.geometry, p = g.attributes.position, ix = g.index.array, M = o.matrixWorld, Mi = M.clone().invert(), W = [];
    for (let i = 0; i < p.count; i++) W.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(M));
    const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, key = new Map();
    for (let i = 0; i < p.count; i++) { const k = W[i].x.toFixed(3) + ',' + W[i].y.toFixed(3) + ',' + W[i].z.toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { par[f(ix[t + 1])] = f(ix[t]); par[f(ix[t + 2])] = f(ix[t]); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) { c = { v: [], mn: [9, 9, 9], mx: [-9, -9, -9] }; C.set(r, c); } c.v.push(i); ['x', 'y', 'z'].forEach((q, j) => { c.mn[j] = Math.min(c.mn[j], W[i][q]); c.mx[j] = Math.max(c.mx[j], W[i][q]); }); }
    let tocado = false;
    for (const c of C.values()) { const dx = c.mx[0] - c.mn[0], cx = (c.mn[0] + c.mx[0]) / 2, cy = (c.mn[1] + c.mx[1]) / 2;
      if (c.mn[2] < 1.31 || c.mx[2] > 1.34) { if (!(o.name === 'mesh_0_2' && c.mn[2] > 1.316 && c.mx[2] < 1.318) && o.name !== 'mesh_0_12') continue; }
      let k = 0, cxs = cx, cys = cy;
      if (Math.abs(cx) > 0.19 && Math.abs(cx) < 0.34 && dx > 0.1 && dx < 0.17 && c.mn[1] > 0.93 && c.mx[1] < 1.1 && c.v.length >= 20) { k = kLuz; cxs = Math.sign(cx) * 0.2655; cys = 1.016; faros++; }
      else if ((o.name === 'mesh_0_12' || (o.name === 'mesh_0_2' && Math.abs(c.mn[0]) <= 0.15 && Math.abs(c.mx[0]) <= 0.15)) && c.mn[1] > 0.95 && c.mx[1] < 1.08) { k = kRej; cxs = 0; cys = 1.016; rej++; }
      if (!k) continue;
      for (const i of c.v) { v.copy(W[i]); v.x = cxs + (v.x - cxs) * k; v.y = cys + (v.y - cys) * k; v.applyMatrix4(Mi); p.setXYZ(i, v.x, v.y, v.z); } tocado = true; }
    if (tocado) { p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); } });
  window.__calandra = { faros, rej };
}
// ARO GRIS DE LOS FAROS: el anillo exterior de cada faro (cromo del modelo, inclinado) se veía gris oscuro por el reflejo; se pasa al mismo material del aro cromado interior (el de las luces), que se ve claro y plateado y sigue el botón de pintura.
function aroFarosCromo() {
  let matAro = null; model.root.traverse((o) => { if (matAro || !o.isMesh || o.name !== 'detalle') return; for (const m of [].concat(o.material)) if (m.isMeshPhongMaterial && ['dfe4ea', '9aa0a8'].includes(m.color.getHexString())) matAro = m; });
  if (!matAro) { window.__aroFaros = -1; return; }
  model.root.updateWorldMatrix(true, true); let movidos = 0;
  model.root.traverse((o) => { if (!o.isMesh || o.name !== 'mesh_0_10' || !o.geometry.index) return;
    const g = o.geometry, p = g.attributes.position, nrm = g.attributes.normal, ix = g.index.array, M = o.matrixWorld, W = [];
    for (let i = 0; i < p.count; i++) W.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(M));
    const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, key = new Map();
    for (let i = 0; i < p.count; i++) { const k = W[i].x.toFixed(3) + ',' + W[i].y.toFixed(3) + ',' + W[i].z.toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { par[f(ix[t + 1])] = f(ix[t]); par[f(ix[t + 2])] = f(ix[t]); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) { c = { mn: [9, 9, 9], mx: [-9, -9, -9] }; C.set(r, c); } ['x', 'y', 'z'].forEach((q, j) => { c.mn[j] = Math.min(c.mn[j], W[i][q]); c.mx[j] = Math.max(c.mx[j], W[i][q]); }); }
    const sel = new Set(); for (const [r, c] of C) { const cx = (c.mn[0] + c.mx[0]) / 2, dx = c.mx[0] - c.mn[0]; if (Math.abs(cx) > 0.19 && Math.abs(cx) < 0.36 && dx > 0.1 && dx < 0.27 && c.mn[2] > 1.3 && c.mx[2] < 1.34 && c.mn[1] > 0.9 && c.mx[1] < 1.13) sel.add(r); }
    const quedan = [], pos = [], nor = [];
    for (let t = 0; t < ix.length; t += 3) { if (sel.has(f(ix[t]))) for (let k = 0; k < 3; k++) { const i = ix[t + k]; pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i)); } else quedan.push(ix[t], ix[t + 1], ix[t + 2]); }
    if (!pos.length) return; g.setIndex(quedan); movidos += pos.length / 9;
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    /* el anillo exterior se quita: no se añade malla nueva */ });
  window.__aroFaros = movidos;
}
function bullBarPlateado() {
  let plata = null; model.root.traverse((o) => { if (!plata && o.isMesh && o.material.name === 'cromo') plata = o.material; }); if (!plata) { window.__bullBar = -1; return; }
  model.root.updateWorldMatrix(true, true); const v = new THREE.Vector3(); let n = 0;
  model.root.traverse((o) => { if (!o.isMesh || o.name !== 'mesh_0' || !o.parent || o.parent.name !== 'carroceria' || n) return;
    const g = o.geometry, p = g.attributes.position, nrm = g.attributes.normal, ix = g.index; if (!ix) return; const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
    for (let t = 0; t < ix.count; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
    const C = new Map(); for (let t = 0; t < ix.count; t += 3) { const r = f(ix.getX(t)); let c = C.get(r); if (!c) C.set(r, c = { mnx: 9, mxx: -9, mny: 9, mxy: -9, mnz: 9, mxz: -9, tris: [], vs: new Set() }); c.tris.push(t); for (let k = 0; k < 3; k++) { const j = ix.getX(t + k); c.vs.add(j); v.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld); c.mnx = Math.min(c.mnx, v.x); c.mxx = Math.max(c.mxx, v.x); c.mny = Math.min(c.mny, v.y); c.mxy = Math.max(c.mxy, v.y); c.mnz = Math.min(c.mnz, v.z); c.mxz = Math.max(c.mxz, v.z); } }
    const mover = new Set(); for (const c of C.values()) { const nv = c.vs.size, marco = nv === 468 && c.mnx < -0.6 && c.mxx > 0.6 && c.mny > 0.85 && c.mxy < 1.15 && c.mnz > 1.3, poste = nv === 294 && Math.abs((c.mnx + c.mxx) / 2) > 0.2 && Math.abs((c.mnx + c.mxx) / 2) < 0.35 && c.mny > 0.65 && c.mxy < 1.2 && c.mnz > 1.35; if (marco || poste) c.tris.forEach((t) => mover.add(t)); }
    if (!mover.size) return; const pos = [], nor = [], quedan = [];
    for (let t = 0; t < ix.count; t += 3) { if (mover.has(t)) { for (let k = 0; k < 3; k++) { const j = ix.getX(t + k); pos.push(p.getX(j), p.getY(j), p.getZ(j)); if (nrm) nor.push(nrm.getX(j), nrm.getY(j), nrm.getZ(j)); } } else quedan.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nrm) ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const q = new THREE.Mesh(ng, plata); q.name = 'mesh_0'; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.frustumCulled = false; o.parent.add(q); g.setIndex(quedan); n = mover.size; });
  window.__bullBar = n;
}
// MARCOS DE PUERTA MÁS FINOS (solo visor): los dos tubos negros en U invertida junto a las puertas (mesh_0 plastico, x ±0,53..0,71, y 0,85..1,32, z -0,46..0,30) se afinan acercando cada vértice al eje del tubo (centro de los vértices vecinos a < R).
function afinarBordesPuerta(K = 0.55, R = 0.075) {
  model.root.updateWorldMatrix(true, true); let hechos = 0; const w = new THREE.Vector3();
  model.root.traverse((o) => { if (!o.isMesh || o.name !== 'mesh_0' || o.material.name !== 'plastico' || !o.geometry.index) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index.array, M = o.matrixWorld, Mi = M.clone().invert(), W = [];
    for (let i = 0; i < p.count; i++) W.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(M));
    const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, key = new Map();
    for (let i = 0; i < p.count; i++) { const k = W[i].x.toFixed(3) + ',' + W[i].y.toFixed(3) + ',' + W[i].z.toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { par[f(ix[t + 1])] = f(ix[t]); par[f(ix[t + 2])] = f(ix[t]); }
    const C = new Map(); for (let i = 0; i < p.count; i++) { const r = f(i); let c = C.get(r); if (!c) { c = { v: [], mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] }; C.set(r, c); } c.v.push(i); ['x', 'y', 'z'].forEach((q, j) => { c.mn[j] = Math.min(c.mn[j], W[i][q]); c.mx[j] = Math.max(c.mx[j], W[i][q]); }); }
    for (const c of C.values()) { const sx = c.mx[0] - c.mn[0], sy = c.mx[1] - c.mn[1], sz = c.mx[2] - c.mn[2];
      if (!(c.v.length > 150 && c.v.length < 400 && Math.abs((c.mn[0] + c.mx[0]) / 2) > 0.5 && sy > 0.4 && sz > 0.4 && sx < 0.35 && c.mx[1] < 1.5)) continue;
      const nuevo = c.v.map((i) => { let n = 0; w.set(0, 0, 0); for (const j of c.v) if (W[i].distanceTo(W[j]) < R) { w.add(W[j]); n++; } w.multiplyScalar(1 / n); return W[i].clone().sub(w).multiplyScalar(K).add(w); });
      c.v.forEach((i, k) => { const q = nuevo[k].applyMatrix4(Mi); p.setXYZ(i, q.x, q.y, q.z); }); hechos++; }
    p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); });
  window.__marcosPuerta = hechos;
}
// SOPORTES DEL CHASIS (solo visor): como en un crawler RC, la carrocería se sujeta al chasis con postes (4 postes de carrocería sobre los largueros, bajo el suelo de los pasos de rueda)
// y un travesaño alto bajo la bandeja central de delante y de atrás. Alturas medidas con rayos contra la carrocería ya sin el suelo viejo (tras quitar lo anterior), para que toquen sin atravesar.
function soportesChasis() {
  const body = model.bodyGroup; model.root.updateWorldMatrix(true, true);
  const sup = []; model.root.traverse((o) => { if (o.isMesh && o.parent && o.parent.name === 'carroceria') sup.push(o); });
  let negro = null; body.traverse((o) => { if (!negro && o.isMesh && o.material && o.material.name === 'chasis_negro') negro = o.material; }); if (!negro) return;
  const rc = new THREE.Raycaster(), TOPE = 0.689, bajoY = 0.639, v = new THREE.Vector3(); let n = 0;
  const suelo = (x, z) => { rc.set(new THREE.Vector3(x, TOPE + 0.005, z), new THREE.Vector3(0, 1, 0)); const h = rc.intersectObjects(sup, false)[0]; return h ? h.point.y : null; };
  const caja = (w, yMin, yMax, l, x, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, yMax - yMin, l), negro); v.set(x, (yMin + yMax) / 2, z); body.worldToLocal(v); q.position.copy(v); q.frustumCulled = false; q.name = 'chasis'; body.add(q); bajosVis.push(q); n++; };
  for (const sz of [-1, 1]) { const y = suelo(0, sz * 0.8); if (y) caja(0.24, bajoY, y - 0.002, 0.05, 0, sz * 0.8); }      // travesaño alto bajo la bandeja central
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const y = suelo(sx * 0.22, sz * 0.9); if (y && y < 1.1) caja(0.05, TOPE - 0.01, y - 0.002, 0.06, sx * 0.22, sz * 0.9); }      // poste de carrocería
  // BRAZOS DE LAS DEFENSAS: los largueros acaban a ±1,0 m y las defensas (delantera y trasera) quedaban sueltas porque se quitó el chasis viejo que las sujetaba;
  // se prolongan los largueros hasta la defensa (distancia medida con un rayo a lo largo del larguero).
  for (const sg of [-1, 1]) for (const sx of [-1, 1]) { rc.set(new THREE.Vector3(sx * 0.22, 0.68, sg * 0.99), new THREE.Vector3(0, 0, sg)); const h = rc.intersectObjects(sup, false)[0]; if (!h) continue;
    const z0 = sg * 0.99, z1 = h.point.z + sg * 0.004; const mid = (z0 + z1) / 2, len = Math.abs(z1 - z0); v.set(sx * 0.22, 0.654, mid); body.worldToLocal(v);
    const q = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, len), negro); q.position.copy(v); q.frustumCulled = false; q.name = 'chasis'; body.add(q); bajosVis.push(q); n++; }
  window.__soportes = n;
}
// PLATO GRIS DE ARRIBA DE CADA AMORTIGUADOR MÁS ALTO (solo visor): quedaba 2,3 cm por debajo del borde de arriba del cuerpo rojo; sube 2,1 cm (el rojo asoma 2 mm, sin coincidir las caras).
const PLATO_SUBE = 0.021;
function subirPlatoAmort() {
  model.root.updateWorldMatrix(true, true); const inv = model.bodyGroup.matrixWorld.clone().invert(); let n = 0;
  model.root.traverse((m) => { if (!m.isMesh || m.material.name !== 'bajo_plata') return; let a = m.parent, ok = false; while (a) { if (/^amort_sup_/.test(a.name)) { ok = true; break; } a = a.parent; } if (!ok) return;
    const A = inv.clone().multiply(m.matrixWorld), Ai = new THREE.Matrix4().extractRotation(A).invert(), sc = new THREE.Vector3().setFromMatrixScale(A), up = new THREE.Vector3(0, 1, 0).applyMatrix4(Ai).divide(sc).multiplyScalar(PLATO_SUBE);
    const g = m.geometry.clone(), p = g.attributes.position, v = new THREE.Vector3(), ys = []; for (let i = 0; i < p.count; i++) ys.push(v.fromBufferAttribute(p, i).applyMatrix4(A).y);
    const med = (Math.min(...ys) + Math.max(...ys)) / 2; for (let i = 0; i < p.count; i++) if (ys[i] > med) p.setXYZ(i, p.getX(i) + up.x, p.getY(i) + up.y, p.getZ(i) + up.z);
    p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); m.geometry = g; n++; });
  window.__platos = n;
}
// CILINDROS ROJOS SUELTOS DEL BAJO ORIGINAL (solo visor): 4 cilindros rojos (mesh 'bajo' bajo_rojo de 256 vértices) y sus 4 pies grises (bajo_plata), a x ±0,23 y z ±0,965, sin muelle ni unión a nada.
// Se quitan de los índices de la malla (el GLB original no se toca).
function quitarCilindrosViejos() {
  model.root.updateWorldMatrix(true, true); const v = new THREE.Vector3(); let n = 0;
  model.root.traverse((o) => { if (!o.isMesh || o.name !== 'bajo' || !/^bajo_(rojo|plata)$/.test(o.material.name)) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index; if (!ix) return; const par = Array.from({ length: p.count }, (_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
    for (let t = 0; t < ix.count; t += 3) { par[f(ix.getX(t + 1))] = f(ix.getX(t)); par[f(ix.getX(t + 2))] = f(ix.getX(t)); }
    const C = new Map(); for (let t = 0; t < ix.count; t++) { const i = ix.getX(t), r = f(i); let c = C.get(r); if (!c) C.set(r, c = { mn: [9, 9, 9], mx: [-9, -9, -9] }); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { c.mn[k] = Math.min(c.mn[k], a[k]); c.mx[k] = Math.max(c.mx[k], a[k]); } }
    const q = new Set(); for (const [r, c] of C) { const cx = Math.abs((c.mn[0] + c.mx[0]) / 2), cz = Math.abs((c.mn[2] + c.mx[2]) / 2); if (cx > 0.18 && cx < 0.3 && cz > 0.9 && cz < 1.03 && c.mn[1] > 0.45 && c.mx[1] < 0.72 && c.mx[0] - c.mn[0] < 0.09) q.add(r); }
    if (!q.size) return; const res = []; for (let t = 0; t < ix.count; t += 3) if (!q.has(f(ix.getX(t)))) res.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2));
    g.setIndex(new THREE.BufferAttribute(new ix.array.constructor(res), 1)); n += q.size; });
  window.__cilindrosViejos = n;
}

// ---- orquesta: en el mismo orden que el visor
const falso = {      // «coche» quieto, solo para colocar las ruedas y los ejes en reposo
  steer: 0, rear: 0, speed: 0,
  body: { linvel: () => ({ x: 0, y: 0, z: 0 }), rotation: () => ({ x: 0, y: 0, z: 0, w: 1 }) },
  wheelLocal: (i) => ({ x: (i % 2 ? -1 : 1) * SPEC.wheelX, y: SPEC.modelY, z: (i < 2 ? 1 : -1) * SPEC.wheelZ }),
  wheelSteer: () => 0, vc: { wheelRotation: () => 0 },
};
// Piezas sueltas de la baca que el equipo no conoce (lamas, tiras oscuras...): se esconden con «sin baca». 12-dic
let bacaExtra = [];
function recogerBacaExtra() {
  model.root.updateMatrixWorld(true); const out = [], v = new THREE.Vector3();
  model.root.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    for (let a = m; a; a = a.parent) if (/^(antena|carga)/.test(a.name)) return;
    if ([].concat(m.material).some((x) => x.name === 'techo')) return;
    const b = new THREE.Box3(), a = m.geometry.attributes.position, us = m.geometry.index ? new Set(m.geometry.index.array) : null;
    for (let i = 0; i < a.count; i++) if (!us || us.has(i)) b.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld));
    if (b.min.y > 1.99 && b.max.y < 2.26) out.push(m);
  });
  return out;
}
const raiz = model.root, pos0 = raiz.position.clone(), quat0 = raiz.quaternion.clone(), k0 = pivotes[0] ? pivotes[0].scale.x : 1;
ligerosMuelles(); tirantes(); chasis();
pivotes.forEach((p) => p.scale.setScalar(1));
raiz.position.set(0, 0, 0); raiz.quaternion.identity();
model.elevar(0.025); model.sync(falso, 0); asentar();
vestirRojoYLlantas();
model.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (m.name === 'techo') m.color.setHex(0xf2f0ea); if (m.name === 'glass') { m.color.setHex(0x1b2a30); m.opacity = 0.4; } } });
colorAmortiguadores(); colorCaja();
barrasPonerQuitar(true); prepararOriginal(); originalPonerQuitar(true); prepararInterior(); quitarViejos(); interiorPonerQuitar(true); jaula(); alargarPies(); subirCabina(); alargarAntena(); tapaEspejos(); quitarCilindrosViejos(); subirPlatoAmort(); soportesChasis(); defensaTraseraRoja(); diferencialesRojos(); bullBarPlateado(); cromoBajos(); afinarBordesPuerta(); frontalBlanco(); agrandarCalandra(); aroFarosCromo(); esterillaAmarilla(); ajustarCarga(); alargarBaca(); bacaExtra = recogerBacaExtra();
// el coche vuelve a donde estaba y con sus neumáticos
if (alAsentar) alAsentar();   // rayitas, trazos y arcos: se miden con el coche asentado
pivotes.forEach((p) => p.scale.setScalar(k0)); model.elevar(0.025 + SPEC.radii[0] * (k0 - 1) * 0.35);
raiz.position.copy(pos0); raiz.quaternion.copy(quat0); raiz.updateMatrixWorld(true);
model.sync(falso, 0);

return {
  bacaExtra,
  // llamar después de model.sync(car, dt)
  actualizar(car, nombre) {
    dir = car.wheelSteer(0) / 0.6; actualizarTirantes();
    if (equipo) { const v = equipo.nivel >= 2; for (const o of bacaExtra) o.visible = v; }
    if (nombre && nombre !== nombreColor) { nombreColor = nombre; colorJaula(); colorAmortiguadores(); }
  },
};
}

// MENOS ÓRDENES DE DIBUJO DEL COCHE (12-dic): las piezas quietas con el mismo material se juntan en una sola malla. No cambia lo que se ve.
// Las originales se quedan donde estaban (las rayitas, la pintura y las medidas las siguen leyendo); solo dejan de dibujarse (capa 31).
// Se llama al final del montaje, cuando ya están puestos equipo, acabados y sombras. ?unir=0 lo apaga, para comparar.
import * as THREE from 'three';

const MOVILES = /^(capot|bateria|volante|carga_baca|eje_|amort_)/;      // nodos que se mueven: dentro solo se juntan hermanas
const FUERA = /^(antena|trazos_lapiz|rueda_(delantera|trasera))/;      // antena flexible, líneas y ruedas: no se tocan

export function unirCoche({ model, sueltas = [] }) {
  const body = model.bodyGroup, no = new Set(sueltas), grupos = new Map();      // sueltas: piezas que el equipo enseña y esconde
  body.updateWorldMatrix(true, true);
  body.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(m) || m.transparent || !m.visible || no.has(o) || o.name === 'tirante' || o.layers.mask !== 1) return;
    let dueno = body;
    for (let a = o; a && a !== body; a = a.parent) {
      if (!a.visible || FUERA.test(a.name)) return;
      if (a !== o && MOVILES.test(a.name)) dueno = o.parent;
    }
    if (dueno === body && MOVILES.test(o.name)) return;
    const clave = [dueno.uuid, m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(o.geometry.attributes).sort().join()].join('|');
    let g = grupos.get(clave); if (!g) grupos.set(clave, (g = { dueno, piezas: [] }));
    g.piezas.push(o);
  });

  let unidas = 0, nuevas = 0;
  const v = new THREE.Vector3(), rel = new THREE.Matrix4(), mn = new THREE.Matrix3(), escala = new THREE.Vector3();
  for (const { dueno, piezas } of grupos.values()) {
    if (piezas.length < 2) continue;
    const nombres = Object.keys(piezas[0].geometry.attributes), datos = Object.fromEntries([...nombres, 'aPintP', 'aPintN', 'aPintOn'].map((n) => [n, []])), indices = [];
    let base = 0;
    for (const o of piezas) {
      const geo = o.geometry, ix = geo.index, total = ix ? ix.count : geo.attributes.position.count, nuevo = new Map(), orden = [], lista = [];
      for (let i = 0; i < total; i++) { const k = ix ? ix.getX(i) : i; let j = nuevo.get(k); if (j === undefined) { nuevo.set(k, (j = orden.length)); orden.push(k); } lista.push(j); }      // solo los vértices que se usan
      rel.copy(dueno.matrixWorld).invert().multiply(o.matrixWorld); mn.getNormalMatrix(rel);
      o.getWorldScale(escala);
      const espejo = rel.determinant() < 0;      // una pieza en espejo necesita los triángulos al revés
      for (let t = 0; t < lista.length; t += 3) indices.push(base + lista[t], base + lista[t + (espejo ? 2 : 1)], base + lista[t + (espejo ? 1 : 2)]);
      for (const k of orden) {
        for (const n of nombres) {
          const a = geo.attributes[n];
          if (n === 'position') v.fromBufferAttribute(a, k).applyMatrix4(rel).toArray(datos[n], datos[n].length);
          else if (n === 'normal') v.fromBufferAttribute(a, k).applyMatrix3(mn).normalize().toArray(datos[n], datos[n].length);
          else for (let c = 0; c < a.itemSize; c++) datos[n].push(a.getComponent(k, c));
        }
        // la pintura a brochazos va pegada a cada pieza original: se guardan sus coordenadas
        const p = geo.attributes.position, nn = geo.attributes.normal;
        datos.aPintP.push(p.getX(k) * Math.abs(escala.x), p.getY(k) * Math.abs(escala.x), p.getZ(k) * Math.abs(escala.x));
        if (nn) datos.aPintN.push(nn.getX(k), nn.getY(k), nn.getZ(k)); else datos.aPintN.push(0, 1, 0);
        datos.aPintOn.push(1);
      }
      base += orden.length;
    }
    const unida = new THREE.BufferGeometry();
    for (const n of Object.keys(datos)) unida.setAttribute(n, new THREE.Float32BufferAttribute(datos[n], n === 'aPintP' || n === 'aPintN' ? 3 : n === 'aPintOn' ? 1 : piezas[0].geometry.attributes[n].itemSize));
    unida.setIndex(indices); unida.computeBoundingBox(); unida.computeBoundingSphere();
    const o0 = piezas[0], malla = new THREE.Mesh(unida, o0.material);
    malla.name = 'unida'; malla.castShadow = o0.castShadow; malla.receiveShadow = o0.receiveShadow; malla.renderOrder = o0.renderOrder; malla.frustumCulled = false;
    dueno.add(malla);
    for (const o of piezas) { o.layers.set(31); o.userData.unida = dueno; }
    unidas += piezas.length; nuevas++;
  }
  return { unidas, nuevas, sombras: unirSombras(model, no) };
}

// LA SOMBRA del coche dibuja cada pieza otra vez, y ahí el color da igual: todo lo que va junto proyecta con una sola forma,
// que no pinta nada en la imagen.
function unirSombras(model, no) {
  const body = model.bodyGroup, grupos = new Map();
  model.root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || !o.castShadow || Array.isArray(m) || m.transparent || !m.visible || no.has(o) || o.name === 'tirante' || o.name === 'unida') return;
    if (o.layers.mask !== 1 && !o.userData.unida) return;
    let dueno = null, enCuerpo = false;
    for (let a = o; a && a !== model.root; a = a.parent) {
      if (!a.visible || /^(antena|trazos_lapiz)/.test(a.name)) return;
      if (a === body) enCuerpo = true;
      else if (a !== o && MOVILES.test(a.name)) dueno = o.parent;
    }
    if (!enCuerpo) dueno = o.parent;      // ruedas
    else if (!dueno) { if (MOVILES.test(o.name)) return; dueno = body; }
    const clave = dueno.uuid + '|' + m.side;
    let g = grupos.get(clave); if (!g) grupos.set(clave, (g = { dueno, lado: m.side, piezas: [] }));
    g.piezas.push(o);
  });
  let antes = 0, despues = 0;
  const v = new THREE.Vector3(), rel = new THREE.Matrix4();
  for (const { dueno, lado, piezas } of grupos.values()) {
    if (piezas.length < 2) continue;
    const pos = [], indices = [];
    for (const o of piezas) {
      const p = o.geometry.attributes.position, ix = o.geometry.index, total = ix ? ix.count : p.count, nuevo = new Map();
      rel.copy(dueno.matrixWorld).invert().multiply(o.matrixWorld);
      const espejo = rel.determinant() < 0, lista = [];
      for (let i = 0; i < total; i++) { const k = ix ? ix.getX(i) : i; let j = nuevo.get(k); if (j === undefined) { nuevo.set(k, (j = pos.length / 3)); v.fromBufferAttribute(p, k).applyMatrix4(rel); pos.push(v.x, v.y, v.z); } lista.push(j); }
      for (let t = 0; t < lista.length; t += 3) indices.push(lista[t], lista[t + (espejo ? 2 : 1)], lista[t + (espejo ? 1 : 2)]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(indices); geo.computeBoundingSphere();
    geo.setDrawRange(0, 0);      // en la imagen no dibuja ningún triángulo; solo al hacer las sombras
    const sombra = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: lado }));
    sombra.name = 'sombra_unida'; sombra.castShadow = true; sombra.receiveShadow = false; sombra.frustumCulled = false;
    sombra.onBeforeShadow = () => geo.setDrawRange(0, Infinity); sombra.onAfterShadow = () => geo.setDrawRange(0, 0);
    dueno.add(sombra);
    for (const o of piezas) { o.castShadow = false; o.userData.sombraUnida = dueno; }
    antes += piezas.length; despues++;
  }
  body.traverse((o) => { if (o.name === 'unida') o.castShadow = false; });      // su sombra ya va en la forma común
  return { antes, despues };
}

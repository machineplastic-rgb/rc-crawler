// EQUIPO DEL COCHE por fases (5-dic, el autor): sin baca → baca con sus luces → además la carga (la brújula vendrá al final).
// Solo cambia lo que se ve. La escalera y las antinieblas redondas del parachoques se quedan siempre.
import * as THREE from 'three';

export const EQUIPOS = ['sin baca', 'baca y luces', 'baca, luces y carga'];

// lucesBaca: las piezas que se añadieron sobre las lámparas del techo
export function crearEquipo({ model, lucesBaca = [] }) {
  const body = model.bodyGroup;
  body.updateWorldMatrix(true, true);
  const inv = body.matrixWorld.clone().invert(), baca = [], mallas = [], carga = [];
  body.traverse((o) => {
    if (o.name === 'carga_baca') carga.push(o);
    if (!o.isMesh || o.name === 'detalle' || o.name === 'bajo') return;
    for (let a = o; a && a !== body; a = a.parent) if (a.name === 'carga_baca') return;
    if (o.material.name === 'lente_antiniebla_baca') baca.push(o);
    else if (o.material.name === 'plastico') mallas.push(o);
  });
  // la baca y las carcasas vienen fundidas con el resto del plástico: se separan las piezas sueltas que están sobre el techo
  for (const o of mallas) {
    const g = o.geometry, p = g.attributes.position, ix = g.index, m = inv.clone().multiply(o.matrixWorld);
    const padre = Array.from({ length: p.count }, (_, i) => i), raiz = (i) => { while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i]; } return i; };
    const unir = (a, b) => { padre[raiz(a)] = raiz(b); }, visto = new Map(), cajas = new Map(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(2) + ',' + p.getY(i).toFixed(2) + ',' + p.getZ(i).toFixed(2); if (visto.has(k)) unir(i, visto.get(k)); else visto.set(k, i); }
    const n = (ix ? ix.count : p.count) / 3, tri = (t) => [0, 1, 2].map((j) => (ix ? ix.getX(t * 3 + j) : t * 3 + j));
    for (let t = 0; t < n; t++) { const k = tri(t); unir(k[1], k[0]); unir(k[2], k[0]); }
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); const r = raiz(i); let c = cajas.get(r); if (!c) cajas.set(r, (c = new THREE.Box3())); c.expandByPoint(v); }
    const esBaca = (c) => c.min.y >= 1.515 || (c.min.y >= 1.415 && Math.min(Math.abs(c.min.x), Math.abs(c.max.x)) >= 0.575);      // barras y lámparas | patas
    const dentro = [], resto = [];
    for (let t = 0; t < n; t++) { const k = tri(t); (esBaca(cajas.get(raiz(k[0]))) ? dentro : resto).push(...k); }
    if (!dentro.length) continue;
    if (!resto.length) { baca.push(o); continue; }
    const parte = (lista) => { const h = new THREE.BufferGeometry(); for (const [nombre, a] of Object.entries(g.attributes)) h.setAttribute(nombre, a); h.setIndex(lista); return h; };
    const arriba = new THREE.Mesh(parte(dentro), o.material);
    arriba.position.copy(o.position); arriba.quaternion.copy(o.quaternion); arriba.scale.copy(o.scale);
    arriba.castShadow = o.castShadow; arriba.receiveShadow = o.receiveShadow; arriba.frustumCulled = false; arriba.name = 'baca';
    o.geometry = parte(resto); o.parent.add(arriba); baca.push(arriba);
  }
  const halos = model.halos.filter((h) => h.tipo === 'baca').map((h) => h.sp);

  let nivel = Math.min(3, Math.max(1, +(localStorage.getItem('rc_equipo') || 3)));
  function vestir() {
    for (const o of [...baca, ...halos, ...lucesBaca]) o.visible = nivel >= 2;
    for (const o of carga) o.visible = nivel >= 3;
  }
  vestir();
  return {
    get nivel() { return nivel; },
    piezas: [...baca, ...lucesBaca],      // las que se enseñan y esconden
    texto: () => 'Equipo: ' + EQUIPOS[nivel - 1],
    poner(n) { nivel = n; localStorage.setItem('rc_equipo', n); vestir(); },
    siguiente() { this.poner((nivel % 3) + 1); },
  };
}

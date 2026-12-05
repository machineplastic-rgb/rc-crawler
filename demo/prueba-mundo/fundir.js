// Junta piezas quietas que comparten padre y material en una sola malla: se ven igual y cuestan una orden de dibujo en vez de muchas.
import * as THREE from 'three';

export function fundir(padre, piezas) {
  const grupos = new Map();
  for (const m of piezas) {
    const clave = m.material.uuid + '|' + m.renderOrder;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(m);
  }
  return [...grupos.values()].map((lista) => {
    const datos = { position: [], normal: [], uv: [] }, indices = [];
    let base = 0;
    for (const m of lista) {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(m.matrix);
      for (const [nombre, destino] of Object.entries(datos)) for (const v of g.attributes[nombre].array) destino.push(v);
      const n = g.attributes.position.count;
      if (g.index) for (const i of g.index.array) indices.push(base + i); else for (let i = 0; i < n; i++) indices.push(base + i);
      base += n;
      padre.remove(m);
    }
    const g = new THREE.BufferGeometry();
    for (const [nombre, v] of Object.entries(datos)) g.setAttribute(nombre, new THREE.Float32BufferAttribute(v, nombre === 'uv' ? 2 : 3));
    g.setIndex(indices);
    const una = new THREE.Mesh(g, lista[0].material), primera = lista[0];
    Object.assign(una, { name: primera.name, renderOrder: primera.renderOrder, castShadow: primera.castShadow, receiveShadow: primera.receiveShadow, frustumCulled: false });
    padre.add(una);
    return una;
  });
}

// NEUMÁTICO GIGANTE medio enterrado (de tractor): carcasa por revolución + tacos en espiga. Una sola malla, solo color por vértice (sin textura).
// Origen en el suelo, bajo el eje; se ve de frente mirando desde +Z. La parte enterrada queda bajo y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R = 1.65, CENTRO = 1.05, TACOS = 17;
const azar = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
function pintar(g, color) {      // goma oscura con polvo de tierra subiendo desde el suelo
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const p = g.attributes.position, col = new Float32Array(p.count * 3), goma = new THREE.Color(color), polvo = new THREE.Color(0x8a6444), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.max(0, 1 - Math.max(0, p.getY(i)) / 0.9);
    c.copy(goma).lerp(polvo, 0.75 * k * k); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function neumatico() {
  const partes = [];
  // sección del neumático (radio, ancho): flancos redondeados y hueco en el centro
  const perfil = [[1.0, -0.34], [1.1, -0.44], [1.3, -0.48], [1.5, -0.46], [1.62, -0.36], [R, -0.18], [R, 0.18], [1.62, 0.36], [1.5, 0.46], [1.3, 0.48], [1.1, 0.44], [1.0, 0.34], [0.97, 0], [1.0, -0.34]];
  const carcasa = new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2).translate(0, CENTRO, 0);
  partes.push(pintar(carcasa, 0x45424a));
  // aro en relieve en los dos flancos
  for (const z of [-0.485, 0.485]) partes.push(pintar(new THREE.TorusGeometry(1.3, 0.035, 3, 24).translate(0, CENTRO, z), 0x565259));
  // tacos en espiga: dos filas cruzadas, algo desgastados
  for (let i = 0; i < TACOS; i++) for (const lado of [-1, 1]) {
    const a = (i + (lado > 0 ? 0.5 : 0)) / TACOS * Math.PI * 2, alto = 0.15 + 0.05 * azar(i * 2 + lado);
    const g = new THREE.BoxGeometry(0.25, alto, 0.55);
    const v = g.attributes.position;
    for (let k = 0; k < v.count; k++) if (v.getY(k) > 0) { v.setX(k, v.getX(k) * 0.72); v.setZ(k, v.getZ(k) * 0.86); }      // cantos en chaflán
    g.computeVertexNormals();
    g.rotateY(lado * 0.5).translate(0, R + alto / 2 - 0.03, lado * 0.24).rotateZ(a).translate(0, CENTRO, 0);
    partes.push(pintar(g, 0x4e4a52));
  }
  const malla = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshLambertMaterial({ vertexColors: true }));
  malla.userData.mapa = null; malla.userData.sitio = { x: -2.6, z: -1.2, giro: 0.35 }; malla.castShadow = malla.receiveShadow = true;
  return malla;
}

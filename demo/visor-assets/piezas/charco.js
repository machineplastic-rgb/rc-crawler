// BARRO con piedras y una PIÑA caída. Una sola malla, color por vértice + textura de barro en gris (se apaga con el botón de textura).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const azar = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

// textura de barro: gris casi blanco que multiplica el color (de la imagen de ChatGPT, tex/originales/barro_chatgpt.png)
let tex = null;
function grumos() {
  if (tex) return tex;
  tex = new THREE.TextureLoader().load("../visor-assets/tex/barro.png");
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function pintar(g, color, plano = false) {      // color(x, y, z) o número; plano = uv según el suelo, si no un punto fijo de la textura
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2).fill(0.5), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color); col.set([c.r, c.g, c.b], i * 3);
    if (plano) uv.set([p.getX(i) * 0.55, -p.getZ(i) * 0.55], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function barro() {      // mancha irregular: centro húmedo y oscuro, borde que se funde con la tierra
  const N = 18, pos = [], col = [], anillos = [[0, 0x5a3a28], [0.62, 0x6b452e], [1, 0xa06e4c]], c = new THREE.Color();
  const pon = (i, k) => { const [f0, hex] = anillos[k], a = i / N * Math.PI * 2, f = f0 * (1 + 0.28 * (azar(3 + i % N) - 0.5)); pos.push(Math.cos(a) * 1.9 * f, 0.012, -Math.sin(a) * 1.25 * f); c.set(hex); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { pon(i, k); pon(i, k + 1); pon(i + 1, k + 1); if (k) { pon(i, k); pon(i + 1, k + 1); pon(i + 1, k); } }
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.55, -pos[i + 2] * 0.55);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
function piedra(x, z, r, semilla) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  g.scale(1.15, 0.55, 0.9).rotateY(azar(semilla) * 6.28).translate(x, r * 0.18, z);
  g.computeVertexNormals();
  return pintar(g, (px, py) => new THREE.Color(0xa6988f).multiplyScalar(0.82 + 0.3 * Math.min(1, py / (r * 0.7))));
}
function pina() {      // como la de la hoja de referencia: de pie, ovalada, con filas de escamas que montan unas sobre otras
  const perfil = (h) => 0.25 * Math.sqrt(Math.max(0, 1 - ((h - 0.34) / 0.4) ** 2)) * (h > 0.34 ? 1 - 0.3 * (h - 0.34) / 0.4 : 1);      // radio según la altura
  const huso = new THREE.LatheGeometry([0.02, 0.1, 0.22, 0.34, 0.48, 0.6, 0.72].map((h) => new THREE.Vector2(perfil(h) * 0.85, h)), 9);
  const partes = [pintar(huso, 0x6b4324)];
  [[0.08, 7], [0.18, 9], [0.29, 9], [0.40, 9], [0.50, 8], [0.59, 6], [0.67, 5], [0.73, 3]].forEach(([h, n], fila) => {
    for (let k = 0; k < n; k++) {
      const a = (k + (fila % 2) * 0.5) / n * Math.PI * 2, fuera = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      // escama plana de punta redonda: nace pegada al cuerpo y el borde de abajo se separa un poco (3 triángulos)
      const lado = new THREE.Vector3(-fuera.z, 0, fuera.x), w = 0.085 - 0.003 * fila, r = perfil(h) * 0.86;
      const p = (u, baja, sale) => fuera.clone().multiplyScalar(r + sale).addScaledVector(lado, u * w).setY(h + 0.075 - baja);
      const A = p(-0.8, 0, 0), B = p(0.8, 0, 0), C = p(1, 0.11, 0.07), D = p(0, 0.15, 0.085), E = p(-1, 0.11, 0.07);
      const e = new THREE.BufferGeometry().setFromPoints([A, B, D, B, C, D, A, D, E]);
      const luz = fuera.clone().setY(0.5).normalize();      // luz como si fuera un cuerpo redondo: si no, las escamas salen negras
      e.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [luz.x, luz.y, luz.z]).flat(), 3));
      partes.push(pintar(e, (px, py) => (py > h + 0.04 ? 0x6e4526 : 0xbd8a5a)));
    }
  });
  return mergeGeometries(partes).rotateZ(-0.12).translate(1.75, 0.02, 0.95);
}

export function charco() {
  const partes = [barro(), pina()];
  [[-1.75, 0.35, 0.34], [-1.35, -0.85, 0.22], [-0.2, -1.2, 0.42], [1.5, -0.65, 0.3], [0.55, 1.2, 0.2], [0.35, -0.2, 0.14]]
    .forEach(([x, z, r], i) => partes.push(piedra(x, z, r, i + 40)));
  const mapa = grumos(), malla = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshLambertMaterial({ vertexColors: true, map: mapa, side: THREE.DoubleSide }));
  malla.userData.mapa = mapa; malla.userData.sitio = { x: -2, z: 1.2, giro: 0.1 }; malla.castShadow = malla.receiveShadow = true;
  return malla;
}

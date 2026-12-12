// BLOQUES DE ROCA REDONDEADOS (4-dic, el autor): piezas anchas y simples (160 triángulos) que SON el terreno.
// Cada una se puede vestir de roca (azul anime) o con la misma pintura del suelo (hierba arriba, tierra o roca en los lados).
// Todas las de una misma piel se funden en una sola malla: casi no cuestan órdenes de dibujo.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// bloque de ancho w, alto h, fondo d, con el origen en el centro de la base
export function bloque(w, h, d, semilla = 1, { redondo = 5, estrecha = 0.14, ruido = 0.13 } = {}) {
  const g = new THREE.BoxGeometry(2, 2, 2, 4, 3, 4), p = g.getAttribute('position');
  const apretar = (v) => Math.sign(v) * Math.abs(v) ** 0.62;      // más puntos cerca de los cantos: así se redondean
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const clave = Math.round(x * 6) + Math.round(y * 6) * 31 + Math.round(z * 6) * 961 + semilla * 7919;      // mismo punto, mismo empujón: sin grietas
    x = apretar(x); y = apretar(y); z = apretar(z);
    const n = (Math.abs(x) ** redondo + Math.abs(y) ** redondo + Math.abs(z) ** redondo) ** (1 / redondo);
    x /= n; y /= n; z /= n;
    const t = 1 - estrecha * (y + 1) / 2;
    x = x * t + (azar(clave) - 0.5) * ruido * 2; z = z * t + (azar(clave + 1) - 0.5) * ruido * 2;
    if (y > -0.7) y += (azar(clave + 2) - 0.5) * ruido * (y > 0.5 ? 1.1 : 1.7);
    p.setXYZ(i, x * w / 2, (y + 1) * h / 2, z * d / 2);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return toCreasedNormals(g, 48 * Math.PI / 180);
}

// PIELES: 'roca' usa el azul de las rocas del juego; las demás, la pintura del suelo [hierba, tierra, roca] arriba y en los lados
const AZUL = { lado: [0.228, 0.234, 0.404], alto: [0.37, 0.355, 0.54] };
const PIEL = { verde: { arriba: [1, 0, 0], lado: [0, 1, 0] }, verderoca: { arriba: [1, 0, 0], lado: [0, 0, 1] }, tierra: { arriba: [0, 1, 0], lado: [0, 1, 0] } };

export const tierraCols = new Set();      // colisiones de los bloques de tierra y piedra del suelo (para el polvo de las ruedas)
export function crearBloques({ scene, world, RAPIER, matSuelo, celda = 0 }) {      // celda > 0: se funde por trozos (lo lejano se apaga)
  const lotes = new Map(), techos = [];
  const matRoca = new THREE.MeshLambertMaterial({ vertexColors: true });
  // las piezas pintadas usan la pintura del suelo; el color de la hierba solo en la CARA DE ARRIBA y donde crece (en los lados las dejaba planas)
  const matPintado = matSuelo.clone();
  matPintado.onBeforeCompile = (shader, r) => { matSuelo.onBeforeCompile(shader, r); shader.fragmentShader = shader.fragmentShader.replace('* ( 1.0 - vWts.z );', '* smoothstep( 0.4, 0.85, vWts.x ) * 0.92;'); };
  matPintado.customProgramCacheKey = () => 'curved-splat-pieza2';
  matPintado.userData.sinCurva = true;      // la pintura del suelo ya viene curvada: curvarEscena no debe tocar este material
  function vestir(g, piel) {
    const p = g.getAttribute('position'), nor = g.getAttribute('normal'), n = p.count;
    if (piel === 'roca') {
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const t = suave(0.35, 0.9, nor.getY(i)), k = 0.94 + 0.12 * azar(Math.floor(i / 3) + p.getX(i)); for (let c = 0; c < 3; c++) col[i * 3 + c] = (AZUL.lado[c] + (AZUL.alto[c] - AZUL.lado[c]) * t) * k; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return;
    }
    const wts = new Float32Array(n * 3), uv = new Float32Array(n * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const cara = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), plana = Math.abs(cara.y) > 0.55;
      [a, b, c].forEach((v, k) => {
        const j = i + k, t = suave(0.55, 0.85, nor.getY(j)), s = PIEL[piel];
        for (let m = 0; m < 3; m++) wts[j * 3 + m] = s.lado[m] + (s.arriba[m] - s.lado[m]) * t;
        uv[j * 2] = plana ? v.x / 10 : (v.x + v.z) * 0.07; uv[j * 2 + 1] = plana ? v.z / 10 : v.y / 10;
      });
    }
    g.setAttribute('wts', new THREE.BufferAttribute(wts, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  // poner una pieza: la geometría (con origen en su base) se lleva a su sitio, se viste, choca y apunta su techo
  function poner(geo, { x, y, z, giro = 0, vuelco = 0, cabeceo = 0, piel = 'roca', fina = false, grande = false }) {
    const g = geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(cabeceo, giro, vuelco, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    vestir(g, piel);
    const clave = celda ? `${piel}|${Math.floor(x / celda)}|${Math.floor(z / celda)}` : piel;
    (lotes.get(clave) || lotes.set(clave, []).get(clave)).push(g);
    const forma = RAPIER.ColliderDesc.convexHull(new Float32Array(g.getAttribute('position').array));
    if (forma) tierraCols.add(world.createCollider(forma.setFriction(1.2)).handle);
    if (!fina) techos.push({ g, piel, grande });
  }
  function terminar() {
    const mallas = [];
    for (const [clave, geos] of lotes) {
      const piel = clave.split('|')[0];
      const unida = mergeGeometries(geos), m = new THREE.Mesh(unida, piel === 'roca' ? matRoca : matPintado);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.piel = piel; scene.add(m); mallas.push(m);
    }
    return mallas;
  }
  // qué bloque queda encima en cada punto (para decidir dónde nace la hierba): devuelve { y, piel, grande } o null
  function encima(x0, z0, lado) {
    const paso = 0.35, n = Math.ceil(lado / paso), rej = new Float32Array(n * n).fill(-1e9), quien = new Int16Array(n * n).fill(-1), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    techos.forEach((t, num) => {
      const p = t.g.getAttribute('position');
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(d) < 1e-6) continue;
        const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - x0) / paso)), i1 = Math.min(n - 1, Math.ceil((Math.max(a.x, b.x, c.x) - x0) / paso));
        const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - z0) / paso)), j1 = Math.min(n - 1, Math.ceil((Math.max(a.z, b.z, c.z) - z0) / paso));
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
          const x = x0 + k * paso, z = z0 + j * paso, u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
          if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
          const y = u * a.y + v * b.y + (1 - u - v) * c.y; if (y > rej[j * n + k]) { rej[j * n + k] = y; quien[j * n + k] = num; }
        }
      }
    });
    return (x, z) => { const k = Math.round((x - x0) / paso), j = Math.round((z - z0) / paso); if (k < 0 || j < 0 || k >= n || j >= n || quien[j * n + k] < 0) return null; const t = techos[quien[j * n + k]]; return { y: rej[j * n + k], piel: t.piel, grande: t.grande }; };
  }
  return { poner, terminar, encima };
}

// PINTADO (14-dic): pone las texturas pintadas sobre piezas de color por vértice, sin tocar su forma ni su colisión.
// Una textura por material, compartida por todas las piezas (tex/alta en PC, tex/baja en móvil). Ni un dibujo más.
//   pintar(objeto, 'madera' | 'tablas' | 'corteza' | 'cuerda' | 'plastico' | 'goma', { clavos: n })
// En 'madera', lo rojo y lo blanco se reconoce solo y lleva pintura saltada (asoma la madera); el metal se queda igual.
import * as THREE from 'three';

export const MOVIL = /[?&]tex=baja/.test(location.search) || (!/[?&]tex=alta/.test(location.search) && matchMedia('(pointer: coarse)').matches);
const RUTA = '../visor-assets/tex/' + (MOVIL ? 'baja/' : 'alta/');
export const SIN_PINTAR = /[?&]pintado=0/.test(location.search);      // para comparar antes y después

const guardadas = {};
export function textura(nombre, ext = 'jpg') {
  if (!guardadas[nombre]) {
    const t = new THREE.TextureLoader().load(RUTA + nombre + '.' + ext);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MOVIL ? 2 : 4;
    guardadas[nombre] = t;
  }
  return guardadas[nombre];
}
const azar = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

// agrupa los triángulos que comparten vértices: cada grupo es una tabla, un poste, una vuelta de cuerda...
export function grupos(p) {
  const n = p.count / 3, padre = Array.from({ length: n }, (_, i) => i), visto = new Map();
  const raiz = (i) => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  for (let v = 0; v < p.count; v++) {
    const k = Math.round(p.getX(v) * 500) + ',' + Math.round(p.getY(v) * 500) + ',' + Math.round(p.getZ(v) * 500), t = Math.floor(v / 3);
    if (visto.has(k)) padre[raiz(t)] = raiz(visto.get(k)); else visto.set(k, t);
  }
  const g = new Map();
  for (let t = 0; t < n; t++) { const r = raiz(t); if (!g.has(r)) g.set(r, []); g.get(r).push(t); }
  return [...g.values()];
}
// dirección en la que el grupo es más largo, su centro y su largo
export function eje(p, tris) {
  const m = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Matrix3();
  for (const t of tris) for (let k = 0; k < 3; k++) m.add(v.fromBufferAttribute(p, t * 3 + k));
  m.divideScalar(tris.length * 3);
  const s = [0, 0, 0, 0, 0, 0];
  for (const t of tris) for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, t * 3 + k).sub(m); s[0] += v.x * v.x; s[1] += v.y * v.y; s[2] += v.z * v.z; s[3] += v.x * v.y; s[4] += v.x * v.z; s[5] += v.y * v.z; }
  c.set(s[0], s[3], s[4], s[3], s[1], s[5], s[4], s[5], s[2]);
  const e = new THREE.Vector3(0.6, 0.62, 0.5);
  for (let i = 0; i < 30; i++) e.applyMatrix3(c).normalize();
  let a = 1e9, b = -1e9;
  for (const t of tris) for (let k = 0; k < 3; k++) { const d = v.fromBufferAttribute(p, t * 3 + k).sub(m).dot(e); a = Math.min(a, d); b = Math.max(b, d); }
  return { dir: e, centro: m, largo: b - a, desde: a, hasta: b };
}

// clase de cada color (los colores de vértice van en lineal): 0 madera, 1 pintado, 2 metal
function clase(r, g, b) {
  if (b > r * 1.04 && r < 0.3) return 2;
  if (r > g * 4) return 1;                    // rojos y naranjas vivos
  if (g > 0.55 && b > 0.42) return 1;         // blancos
  return 0;
}
const TONOS = [[1, 1, 1], [1.14, 1.0, 0.86], [0.86, 0.87, 0.9], [0.76, 0.72, 0.7], [1.12, 1.07, 0.95], [1, 0.95, 0.88]];

// coordenadas de la imagen: la veta (V) corre a lo largo de cada pieza; en 'caja', según hacia dónde mira cada cara
function coordenadas(g, modo, repite) {
  const p = g.attributes.position, col = g.attributes.color, vuela = g.attributes.aVuelo, soga = g.userData.soga, uv = new Float32Array(p.count * 2), tipo = new Float32Array(p.count * 4);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  const lista = modo === 'veta' ? grupos(p) : [Array.from({ length: p.count / 3 }, (_, i) => i)];
  lista.forEach((tris, i) => {
    const largo = modo === 'veta' ? eje(p, tris).dir : null, du = (i * 0.37) % 1, dv = (i * 0.61) % 1, tono = TONOS[Math.floor(azar(i + 3) * TONOS.length)];
    for (const t of tris) {
      a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); d.fromBufferAttribute(p, t * 3 + 2);
      n.subVectors(b, a).cross(w.subVectors(d, a)).normalize();
      if (largo) {
        w.copy(largo);
        if (Math.abs(n.dot(w)) > 0.8) w.set(Math.abs(largo.y) > 0.7 ? 1 : 0, Math.abs(largo.y) > 0.7 ? 0 : 1, 0);      // las testas, de través
      } else w.set(0, Math.abs(n.y) > 0.75 ? 0 : 1, Math.abs(n.y) > 0.75 ? 1 : 0);
      u.crossVectors(w, n).normalize(); w.crossVectors(n, u);
      let cl = col ? clase(col.getX(t * 3), col.getY(t * 3), col.getZ(t * 3)) : 0;
      if (vuela && (vuela.getX(t * 3) > 0 || vuela.getX(t * 3 + 1) > 0)) cl = 2;      // tela de bandera: ni veta ni desconchones
      else if (soga && soga.has(t * 3)) cl = 3;
      const k = cl === 0 ? tono : [1, 1, 1];
      [a, b, d].forEach((q, j) => {
        uv[(t * 3 + j) * 2] = q.dot(u) / repite + du; uv[(t * 3 + j) * 2 + 1] = q.dot(w) / repite + dv;
        tipo.set([k[0], k[1], k[2], cl], (t * 3 + j) * 4);
      });
    }
  });
  g.setAttribute('aPint', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTipo', new THREE.BufferAttribute(tipo, 4));
}

// ---------- MADERAS pintadas en Blender (14-dic): un atlas con 7 franjas (8:1) y una fila de testas.
// Cada tabla o viga coge la franja que más se parece a su color; la veta corre a lo largo y las puntas llevan los anillos.
const FRANJAS_HEX = [0xc8894a, 0xa9603a, 0xdca96a, 0xa07e60];      // miel, rojizo, claro, pardo (4 oscuro, 5 musgo, 6 viga)
const REF = FRANJAS_HEX.map((h) => new THREE.Color(h));
function coordenadasAtlas(g, mezcla) {
  const p = g.attributes.position, col = g.attributes.color, vuela = g.attributes.aVuelo, soga = g.userData.soga, uv = new Float32Array(p.count * 2), tipo = new Float32Array(p.count * 4);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3();
  grupos(p).forEach((tris, i) => {
    const e = eje(p, tris), largo = e.dir, x = new THREE.Vector3(Math.abs(largo.y) > 0.9 ? 1 : 0, Math.abs(largo.y) > 0.9 ? 0 : 1, 0).cross(largo).normalize(), z = largo.clone().cross(x);
    // medidas de la sección: viga (cuadrada) o tabla (plana)
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const t of tris) for (let k = 0; k < 3; k++) { q.fromBufferAttribute(p, t * 3 + k).sub(e.centro); const s = q.dot(x), r = q.dot(z); x0 = Math.min(x0, s); x1 = Math.max(x1, s); z0 = Math.min(z0, r); z1 = Math.max(z1, r); }
    const gordo = Math.min(x1 - x0, z1 - z0), ancho2 = Math.max(x1 - x0, z1 - z0), esViga = tris.length <= 16 && gordo > 0.17 && gordo > ancho2 * 0.65 && ancho2 < 0.75;
    // color del grupo: media de sus caras de madera
    let rr = 0, gg = 0, bb = 0, m = 0;
    for (const t of tris) { const cr = col.getX(t * 3), cg = col.getY(t * 3), cb = col.getZ(t * 3); if (cr < 0.07 || cr > 0.66 || clase(cr, cg, cb) !== 0) continue; rr += cr; gg += cg; bb += cb; m++; }
    let franja = 0, mejor = 1e9;
    if (m) REF.forEach((c, j) => { const dd = Math.hypot(c.r - rr / m, c.g - gg / m, c.b - bb / m); if (dd < mejor) { mejor = dd; franja = j; } });
    if (mezcla && !esViga && azar(i * 7 + 3) < mezcla.cuanto) franja = mezcla.franjas[Math.floor(azar(i * 11 + 5) * mezcla.franjas.length)];
    if (esViga) franja = franja === 1 ? 1 : franja === 3 ? 4 : 6;
    const anchos = new Map(), medir = (dir) => {
      const k = Math.round(dir.x * 8) + ',' + Math.round(dir.y * 8) + ',' + Math.round(dir.z * 8);
      if (!anchos.has(k)) {
        let lo = 1e9, hi = -1e9;
        for (const t of tris) for (let j = 0; j < 3; j++) { const h = q.fromBufferAttribute(p, t * 3 + j).sub(e.centro).dot(dir); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        anchos.set(k, [(lo + hi) / 2, Math.max(hi - lo, 0.05)]);
      }
      return anchos.get(k);
    };
    const dv = azar(i + 1), testa = Math.floor(azar(i + 9) * 8), media = e.largo / 2 || 1;
    for (const t of tris) {
      a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); d.fromBufferAttribute(p, t * 3 + 2);
      n.subVectors(b, a).cross(w.subVectors(d, a)).normalize();
      const cr = col.getX(t * 3), cg = col.getY(t * 3), cb = col.getZ(t * 3);
      let cl = clase(cr, cg, cb);
      if (vuela && (vuela.getX(t * 3) > 0 || vuela.getX(t * 3 + 1) > 0)) cl = 2;
      else if (soga && soga.has(t * 3)) cl = 3;
      else if (cl === 0 && cr < 0.07) cl = 4;      // las vetas dibujadas de antes: sobran, la veta va pintada
      const punta = Math.abs(n.dot(largo)) > 0.8;
      // eje ancho de la cara
      u.crossVectors(n, largo).normalize();
      const [medio, ancho] = medir(u);
      [a, b, d].forEach((v, j) => {
        q.subVectors(v, e.centro);
        let s, r;
        if (punta) { s = (testa + 0.5 + THREE.MathUtils.clamp(q.dot(x) / Math.max(x1 - x0, 0.05), -0.5, 0.5) * 0.96) / 8; r = (7.5 + THREE.MathUtils.clamp(q.dot(z) / Math.max(z1 - z0, 0.05), -0.5, 0.5) * 0.96) / 8; }
        else {
          // a lo largo: una pieza de 4 m gasta media franja (las cortas no salen estiradas)
          const trozo = Math.min(1, e.largo / 6);
          s = azar(i + 17) * (1 - trozo) + (q.dot(largo) / (2 * media) + 0.5) * trozo;
          r = (franja + 0.5 + THREE.MathUtils.clamp((q.dot(u) - medio) / ancho, -0.5, 0.5) * 0.94) / 8;
          if (cl === 3) { s = q.dot(largo) / 0.7 + dv; r = q.dot(u) / 0.7; }
          else if (cl !== 0 && cl !== 4) { s = q.dot(largo) / 3 + dv; r = q.dot(u) / 3; }
        }
        uv[(t * 3 + j) * 2] = s; uv[(t * 3 + j) * 2 + 1] = r;
        tipo.set([1, 1, 1, cl], (t * 3 + j) * 4);
      });
    }
  });
  g.setAttribute('aPint', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTipo', new THREE.BufferAttribute(tipo, 4));
}

function envolver(m, clave, uniforms, frag) {
  const antes = m.onBeforeCompile.bind(m), k0 = m.customProgramCacheKey.bind(m);
  const k = k0();      // antes de cambiar nada: la clave por defecto sale del código de onBeforeCompile
  m.onBeforeCompile = (sh, r) => {
    antes(sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'attribute vec2 aPint; attribute vec4 aTipo;\nvarying vec2 vPint; varying vec4 vTipo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPint = aPint; vTipo = aTipo;');
    sh.fragmentShader = Object.keys(uniforms).map((u) => 'uniform sampler2D ' + u + ';').join('\n') + '\nvarying vec2 vPint; varying vec4 vTipo;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
  };
  m.customProgramCacheKey = () => k + '_pint_' + clave;
}

const MATERIALES = {
  tablas: { atlas: true, uniforms: () => ({ uAtlas: { value: textura('maderas') }, uBase: { value: textura('madera') }, uPintura: { value: textura('pintura', 'png') }, uCuerda: { value: textura('cuerda') } }), frag: `
    {
      if (vTipo.a > 3.5) discard;
      else if (vTipo.a > 2.5) diffuseColor.rgb *= texture2D(uCuerda, vPint * 4.0).rgb * 2.0;
      else if (vTipo.a < 0.5) diffuseColor.rgb = diffuse * texture2D(uAtlas, vPint).rgb * 1.12;
      else if (vTipo.a < 1.5) {
        vec4 capa = texture2D(uPintura, vPint);
        diffuseColor.rgb = capa.a > 0.5 ? diffuseColor.rgb * capa.rgb * 2.0 : vec3(0.36, 0.19, 0.085) * texture2D(uBase, vPint).rgb * 2.0;
      }
    }` },
  madera: { modo: 'veta', repite: 3.0, uniforms: () => ({ uBase: { value: textura('madera') }, uPintura: { value: textura('pintura', 'png') }, uCuerda: { value: textura('cuerda') } }), frag: `
    {
      vec3 veta = texture2D(uBase, vPint).rgb * 2.0;
      if (vTipo.a > 2.5) diffuseColor.rgb *= texture2D(uCuerda, vPint * 4.0).rgb * 2.0;
      else if (vTipo.a < 0.5) diffuseColor.rgb *= veta * vTipo.rgb;
      else if (vTipo.a < 1.5) {
        vec4 capa = texture2D(uPintura, vPint);
        diffuseColor.rgb = capa.a > 0.5 ? diffuseColor.rgb * capa.rgb * 2.0 : vec3(0.36, 0.19, 0.085) * veta;
      }
    }` },
  corteza: { modo: 'veta', repite: 2.6, uniforms: () => ({ uBase: { value: textura('corteza') } }), frag: `
    { vec3 t = texture2D(uBase, vPint).rgb * 2.0; diffuseColor.rgb *= (vTipo.a > 1.5 || vColor.r > 0.45) ? vec3(1.0) : t; }` },
  cuerda: { modo: 'veta', repite: 0.7, uniforms: () => ({ uBase: { value: textura('cuerda') } }), frag: `
    diffuseColor.rgb *= texture2D(uBase, vPint).rgb * 2.0;` },
  plastico: { modo: 'caja', repite: 3.2, uniforms: () => ({ uBase: { value: textura('plastico') }, uPintura: { value: textura('pintura', 'png') } }), frag: `
    {
      diffuseColor.rgb *= texture2D(uBase, vPint).rgb * 2.0;
      // roces grandes: donde la pintura salta, asoma el plástico claro
      if (texture2D(uPintura, vPint * 0.8).a < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.40), 0.4);
    }` },
  goma: { modo: 'caja', repite: 1.8, uniforms: () => ({ uBase: { value: textura('goma') } }), frag: `
    diffuseColor.rgb *= texture2D(uBase, vPint).rgb * 2.0;` },
};

// ---------- CLAVOS: rectos, torcidos, doblados o a medio salir; van dentro de la misma malla
const METAL = new THREE.Color(0x8a8f96), OXIDO = new THREE.Color(0x7a5138);
function clavo(pos, col, p, n, k, t) {
  const lado = new THREE.Vector3(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(), otro = n.clone().cross(lado);
  const forma = Math.floor(azar(k + 1) * 4), color = azar(k + 2) > 0.7 ? OXIDO : METAL;
  const sale = t * (forma === 0 ? 0.6 : forma === 3 ? 2.6 : 1.7);
  const inclina = lado.clone().multiplyScalar(Math.cos(k * 2.3)).addScaledVector(otro, Math.sin(k * 2.3));
  const tallo = [p.clone().addScaledVector(n, -0.02), p.clone().addScaledVector(n, sale).addScaledVector(inclina, sale * (forma === 1 ? 0.5 : 0.15))];
  if (forma === 2) tallo.push(tallo[1].clone().addScaledVector(inclina, t * 2.0).addScaledVector(n, t * 0.15));      // doblado
  const anillo = (c, eje, r) => { const x = new THREE.Vector3(Math.abs(eje.y) > 0.9 ? 1 : 0, Math.abs(eje.y) > 0.9 ? 0 : 1, 0).cross(eje).normalize(), y = eje.clone().cross(x); return [0, 1, 2, 3, 4].map((i) => c.clone().addScaledVector(x, Math.cos(i * 1.2566) * r).addScaledVector(y, Math.sin(i * 1.2566) * r)); };
  const tri = (a, b, c, f) => { for (const q of [a, b, c]) { pos.push(q.x, q.y, q.z); col.push(color.r * f, color.g * f, color.b * f); } };
  let ejeFin = n;
  for (let s = 0; s < tallo.length - 1; s++) {
    ejeFin = tallo[s + 1].clone().sub(tallo[s]).normalize();
    const A = anillo(tallo[s], ejeFin, t * 0.42), B = anillo(tallo[s + 1], ejeFin, t * 0.4);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(A[i], A[j], B[j], 0.8 + 0.05 * i); tri(A[i], B[j], B[i], 0.8 + 0.05 * i); }
  }
  const C = tallo[tallo.length - 1], cabeza = anillo(C.clone().addScaledVector(ejeFin, t * 0.1), ejeFin, t), cima = C.clone().addScaledVector(ejeFin, t * 0.55), cuello = anillo(C.clone().addScaledVector(ejeFin, -t * 0.2), ejeFin, t * 0.75);
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(cabeza[i], cabeza[j], cima, 1.15 + 0.08 * i); tri(cuello[i], cuello[j], cabeza[j], 0.7); tri(cuello[i], cabeza[j], cabeza[i], 0.7); }
}
// reparte «cuantos» clavos cerca de la punta de las piezas largas de madera, en su cara más grande que mire hacia fuera
function clavar(g, cuantos, semilla, t) {
  const p = g.attributes.position, col = g.attributes.color, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  const sitios = [];
  grupos(p).forEach((tris, i) => {
    const e = eje(p, tris);
    if (e.largo < 0.9 || clase(col.getX(tris[0] * 3), col.getY(tris[0] * 3), col.getZ(tris[0] * 3)) === 2) return;
    let mejor = null, area = 0;
    for (const tr of tris) {
      a.fromBufferAttribute(p, tr * 3); b.fromBufferAttribute(p, tr * 3 + 1); c.fromBufferAttribute(p, tr * 3 + 2);
      n.subVectors(b, a).cross(q.subVectors(c, a));
      const s = n.length() / 2; n.normalize();
      const mira = n.y < -0.3 ? 0 : n.z > 0.7 ? 2.2 : n.y > 0.7 ? 1.3 : n.z < -0.7 ? 1.0 : 0.6;
      if (s * mira > area && Math.abs(n.dot(e.dir)) < 0.5) { area = s * mira; mejor = { n: n.clone(), cara: a.clone().add(b).add(c).divideScalar(3) }; }
    }
    if (!mejor) return;
    const punta = azar(i + semilla) > 0.5 ? e.hasta : e.desde;
    const sobre = e.centro.clone().addScaledVector(e.dir, punta * 0.82);
    sobre.addScaledVector(mejor.n, mejor.cara.clone().sub(sobre).dot(mejor.n));      // sobre el plano de la cara
    // solo si ahí hay madera de verdad (si no, quedaría flotando: cuerdas, piezas huecas)
    const hay = tris.some((tr) => {
      a.fromBufferAttribute(p, tr * 3); b.fromBufferAttribute(p, tr * 3 + 1); c.fromBufferAttribute(p, tr * 3 + 2);
      const nt = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (nt.dot(mejor.n) < 0.9 || Math.abs(sobre.clone().sub(a).dot(nt)) > 0.04) return false;
      return new THREE.Triangle(a, b, c).containsPoint(sobre.clone().addScaledVector(nt, -sobre.clone().sub(a).dot(nt)));
    });
    if (!hay) return;
    sitios.push({ p: sobre, n: mejor.n, orden: azar(i * 3 + semilla) });
  });
  sitios.sort((x, y) => x.orden - y.orden);
  const pos = [], cc = [];
  sitios.slice(0, cuantos).forEach((s, i) => clavo(pos, cc, s.p, s.n, i * 5 + semilla, t));
  if (!pos.length) return g;
  const nuevo = new THREE.BufferGeometry(), extra = pos.length / 3;
  const normales = (() => { const x = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); x.computeVertexNormals(); return x.attributes.normal.array; })();
  for (const [nombre, at] of Object.entries(g.attributes)) {
    const tam = at.itemSize, todo = new Float32Array((at.count + extra) * tam);
    for (let i = 0; i < at.count; i++) for (let k = 0; k < tam; k++) todo[i * tam + k] = at.getComponent(i, k);
    const mio = nombre === 'position' ? pos : nombre === 'color' ? cc : nombre === 'normal' ? normales : null;
    if (mio) todo.set(mio, at.count * tam);
    nuevo.setAttribute(nombre, new THREE.BufferAttribute(todo, tam));
  }
  nuevo.userData = g.userData;      // (los vértices viejos conservan su número)
  return nuevo;
}

// objeto = malla o grupo; solo toca las mallas con color por vértice
export function pintar(objeto, material = 'madera', { clavos = 0, tamClavo = 0.055, semilla = 7, repite, mezcla } = {}) {
  if (SIN_PINTAR) return objeto;
  const M = MATERIALES[material];
  objeto.traverse((q) => {
    if (!q.isMesh || q.isInstancedMesh || !q.geometry.attributes.color || q.userData.pintado || q.userData.sinColision) return;
    q.userData.pintado = true;
    let g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry;
    if (clavos) g = clavar(g, clavos, semilla, tamClavo);
    if (M.atlas) coordenadasAtlas(g, mezcla); else coordenadas(g, M.modo, repite ?? M.repite);
    q.geometry = g;
    q.material = q.material.clone ? Object.assign(q.material.clone(), { onBeforeCompile: q.material.onBeforeCompile, customProgramCacheKey: q.material.customProgramCacheKey }) : q.material;
    if (q.material.map) { q.material.map = null; q.userData.mapa = null; }
    envolver(q.material, material, M.uniforms(), M.frag);
  });
  return objeto;
}

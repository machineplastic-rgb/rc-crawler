// PIEZAS DE ESCALA v2 (4-dic): cosas pequeñas que en el juego se ven enormes al lado del coche (3,2 de largo, rueda 0,72).
// Correcciones de el autor a la v1: nada de caras a la vista ni cel shading. Sombreado SUAVE y color PINTADO (degradados por vértice
// o dibujos hechos por código en un lienzo). Todo es propio. Origen en la base.
import * as THREE from 'three';
import { toCreasedNormals } from '../../public/lib/jsm/utils/BufferGeometryUtils.js';

let semilla = 7;
export const reinicia = (s) => { semilla = s; };
const azar = (a = 0, b = 1) => { const s = Math.sin(semilla++ * 91.731) * 47453.5453; return a + (b - a) * (s - Math.floor(s)); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const mezcla = (a, b, t) => C(a).lerp(C(b), THREE.MathUtils.clamp(t, 0, 1));
const paso = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

// ---------------------------------------- constructor de mallas. El color puede ser fijo o una función del punto (degradado suave)
function obra() {
  const pos = [], col = [];
  const tri = (a, b, c, k) => { for (const p of [a, b, c]) { const q = typeof k === 'function' ? k(p) : k.isColor ? k : C(k); pos.push(p.x, p.y, p.z); col.push(q.r, q.g, q.b); } };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  // tubo por una lista de puntos; radio fijo o función de t (0..1); color fijo o función de t
  function tubo(puntos, radio, lados, color, tapa = true) {
    const R = typeof radio === 'function' ? radio : () => radio, K = typeof color === 'function' ? color : () => color, anillos = [];
    let normal = null;
    puntos.forEach((p, i) => {
      const t = puntos.length > 1 ? i / (puntos.length - 1) : 0;
      const tang = V().subVectors(puntos[Math.min(puntos.length - 1, i + 1)], puntos[Math.max(0, i - 1)]).normalize();
      if (!normal) normal = Math.abs(tang.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
      normal = normal.clone().sub(tang.clone().multiplyScalar(normal.dot(tang))).normalize();
      const otra = V().crossVectors(tang, normal);
      anillos.push(Array.from({ length: lados }, (_, k) => { const a = k / lados * Math.PI * 2; return p.clone().addScaledVector(normal, Math.cos(a) * R(t)).addScaledVector(otra, Math.sin(a) * R(t)); }));
    });
    const n = anillos.length - 1;
    for (let i = 0; i < n; i++) for (let k = 0; k < lados; k++) {
      const j = (k + 1) % lados, a = K(i / n), b = K((i + 1) / n), A = C(a), B = C(b);
      const kk = (p) => (p === anillos[i][k] || p === anillos[i][j] ? A : B);
      quad(anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k], kk);
    }
    if (tapa) for (let k = 1; k < lados - 1; k++) { const u = anillos[n]; tri(u[0], u[k], u[k + 1], K(1)); const z = anillos[0]; tri(z[0], z[k + 1], z[k], K(0)); }
  }
  // pieza torneada: perfil [[radio, altura], ...] de abajo arriba
  function torno(perfil, lados, color, centro = V()) {
    const anillos = perfil.map(([r, y]) => Array.from({ length: lados }, (_, k) => { const a = k / lados * Math.PI * 2; return V(centro.x + Math.cos(a) * r, centro.y + y, centro.z - Math.sin(a) * r); }));
    for (let i = 0; i < perfil.length - 1; i++) for (let k = 0; k < lados; k++) { const j = (k + 1) % lados; quad(anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k], color); }
  }
  // elipsoide; el color se calcula en cada vértice según su dirección
  function bola(centro, rx, ry, rz, color, nu = 16, nv = 11) {
    const p = (u, v) => { const a = u / nu * Math.PI * 2, b = v / nv * Math.PI - Math.PI / 2; return V(centro.x + rx * Math.cos(b) * Math.cos(a), centro.y + ry * Math.sin(b), centro.z - rz * Math.cos(b) * Math.sin(a)); };
    const k = typeof color === 'function' ? (q) => color(V((q.x - centro.x) / rx, (q.y - centro.y) / ry, (q.z - centro.z) / rz), q) : color;
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
      if (v === 0) tri(p(u, 0), p(u + 1, 1), p(u, 1), k);
      else if (v === nv - 1) tri(p(u, v), p(u + 1, v), p(u, nv), k);
      else quad(p(u, v), p(u + 1, v), p(u + 1, v + 1), p(u, v + 1), k);
    }
  }
  // geometría con normales suaves: solo quedan aristas vivas donde el ángulo es grande
  const geo = (angulo = 55) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return toCreasedNormals(g, angulo * Math.PI / 180); };
  return { tri, quad, tubo, torno, bola, geo };
}

// ---------------------------------------- materiales (los mismos que el resto del juego: sin línea de tinta ni tonos secos)
const matColor = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0b1428 });
const matBrillo = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.34, metalness: 0.05, emissive: 0x0a1020 });
const matMetal = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.35, emissive: 0x141a2a });
const matViejo = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.66, metalness: 0.08, emissive: 0x2a180c });
const malla = (o, mat = matColor, angulo) => { const m = new THREE.Mesh(o.geo(angulo), mat); m.castShadow = m.receiveShadow = true; return m; };

// ---------------------------------------- texturas pintadas por código
function lienzo(an, al, pintar) {
  const c = document.createElement('canvas'); c.width = an; c.height = al; pintar(c.getContext('2d'), an, al);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const pintado = (mapa, extra = {}) => new THREE.MeshLambertMaterial({ map: mapa, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.07, ...extra });
const conTextura = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
const mancha = (x, cx, cy, r, color, alfa = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = alfa; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.globalAlpha = 1; };
// coordenadas de textura vistas desde arriba, o alrededor del eje vertical
function uvArriba(g, radio, cx = 0, cz = 0) { const p = g.getAttribute('position'), uv = []; for (let i = 0; i < p.count; i++) uv.push((p.getX(i) - cx) / (2 * radio) + 0.5, 0.5 - (p.getZ(i) - cz) / (2 * radio)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
// torno con textura envolvente: u = vuelta, v = recorrido del perfil
function tornoTex(perfil, lados, vueltasU = 1) {
  const pos = [], uv = [], largos = [0];
  for (let i = 1; i < perfil.length; i++) largos.push(largos[i - 1] + Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1]));
  const total = largos[largos.length - 1];
  const P = (i, k) => { const a = k / lados * Math.PI * 2; return [Math.cos(a) * perfil[i][0], perfil[i][1], -Math.sin(a) * perfil[i][0]]; };
  for (let i = 0; i < perfil.length - 1; i++) for (let k = 0; k < lados; k++) {
    const q = [[i, k], [i, k + 1], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i + 1, k]];
    for (const [a, b] of q) { pos.push(...P(a, b)); uv.push(b / lados * vueltasU, largos[a] / total); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return toCreasedNormals(g, 50 * Math.PI / 180);
}

// ================================================= HELECHOS: láminas curvas con una fronda entera dibujada (sin huecos en el centro)
const VERDES = { clasico: ['#2f6b2c', '#5ea83a', '#a6d65a', '#c9e27a'], dentado: ['#155c46', '#2c9466', '#6cc78a', '#a8dfa0'], ancho: ['#2a5c36', '#4a8c46', '#86b856', '#b4d070'] };
function texFronda(tipo) {
  const [osc, medio, claro, nervio] = VERDES[tipo];
  return lienzo(512, 768, (x, W, H) => {
    const cx = W / 2, n = tipo === 'ancho' ? 8 : tipo === 'dentado' ? 11 : 13;
    const Y = (t) => H * (0.955 - 0.93 * t);      // t = 0 base, 1 punta
    // una hojuela: silueta lanceolada con el borde en lóbulos
    function hojuela(t, s, largo, ancho) {
      const y0 = Y(t), ang = (tipo === 'ancho' ? 0.5 : 0.34), dx = Math.cos(ang) * s, dy = -Math.sin(ang);
      const P = (a, b) => [cx + dx * largo * a - dy * s * b, y0 + dy * largo * a + dx * s * b];
      const lobulos = tipo === 'dentado' ? 6 : tipo === 'ancho' ? 4 : 7, borde = [];
      for (const lado of [1, -1]) {
        const tramo = [];
        for (let i = 0; i <= 48; i++) {
          const a = i / 48, perfil = Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + a * 0.78)), tipo === 'ancho' ? 0.6 : 0.65);
          const f = (a * lobulos) % 1, onda = tipo === 'dentado' ? 0.7 + 0.45 * (1 - f) : tipo === 'ancho' ? 0.93 + 0.07 * Math.sin(f * Math.PI) : 0.68 + 0.32 * Math.sqrt(Math.sin(f * Math.PI));
          tramo.push(P(a, lado * ancho * 0.5 * perfil * onda * (1 - paso(0.9, 1, a))));
        }
        borde.push(...(lado > 0 ? tramo : tramo.reverse()));
      }
      const g = x.createLinearGradient(cx, y0, ...P(1, 0)); g.addColorStop(0, osc); g.addColorStop(0.45, medio); g.addColorStop(1, claro);
      x.fillStyle = g; x.beginPath(); borde.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
      x.strokeStyle = nervio; x.globalAlpha = 0.75; x.lineWidth = 2.4; x.beginPath(); x.moveTo(...P(0, 0)); x.lineTo(...P(0.86, 0)); x.stroke();
      x.globalAlpha = 0.35; x.lineWidth = 1.4;
      for (let i = 1; i < lobulos; i++) for (const l of [-1, 1]) { x.beginPath(); x.moveTo(...P(i / lobulos - 0.07, 0)); x.lineTo(...P(i / lobulos + 0.03, l * ancho * 0.28 * Math.sin(Math.PI * (0.12 + 0.88 * i / lobulos)))); x.stroke(); }
      x.globalAlpha = 1;
    }
    const alto = H * 0.93 / n;
    for (let i = 0; i < n; i++) {
      const t = 0.06 + 0.86 * i / n, forma = Math.sin(Math.PI * (0.2 + 0.74 * (i / n)));
      const largo = W * 0.505 * forma + W * 0.03, ancho = alto * (tipo === 'ancho' ? 1.02 : tipo === 'dentado' ? 0.92 : 0.9) * (0.72 + 0.28 * forma);
      hojuela(t, -1, largo, ancho); hojuela(t + 0.012, 1, largo, ancho);
    }
    // punta y tallo central
    x.fillStyle = medio; x.beginPath(); x.moveTo(cx - W * 0.05, Y(0.9)); x.quadraticCurveTo(cx - W * 0.035, Y(0.95), cx, Y(0.985)); x.quadraticCurveTo(cx + W * 0.035, Y(0.95), cx + W * 0.05, Y(0.9)); x.closePath(); x.fill();
    x.strokeStyle = nervio; x.lineCap = 'round';
    for (let i = 0; i < 10; i++) { x.lineWidth = 11 - i; x.beginPath(); x.moveTo(cx, Y(i / 10 - (i ? 0 : 0.05))); x.lineTo(cx, Y((i + 1) / 10)); x.stroke(); }
  });
}
const matFronda = {};
const materialFronda = (tipo) => (matFronda[tipo] ||= pintado(texFronda(tipo), { alphaTest: 0.42, emissiveIntensity: 0.12 }));
export function helecho(tipo = 'clasico', tam = 1.6, nFrondas = 9) {
  const pos = [], uv = [], N = 10;
  const total = nFrondas + 3;      // las de fuera caen en arco; las del centro suben y tapan el corazón
  for (let f = 0; f < total; f++) {
    const dentro = f >= nFrondas;
    const giro = dentro ? (f - nFrondas) * Math.PI * 2 / 3 + 0.6 + azar(-0.3, 0.3) : f / nFrondas * Math.PI * 2 + azar(-0.2, 0.2);
    const largo = tam * (dentro ? 0.68 : 1) * azar(0.88, 1.12), alto = tam * (dentro ? 0.78 : 0.52) * azar(0.85, 1.15), ancho = largo * 0.46;
    const dir = V(Math.cos(giro), 0, -Math.sin(giro)), lat = V(Math.sin(giro), 0, Math.cos(giro));
    const eje = (t) => dir.clone().multiplyScalar(largo * (dentro ? 0.62 : 0.94) * t).setY(alto * Math.sin(t * Math.PI * (dentro ? 0.6 : 0.74)) * 1.1 + 0.02 * tam);
    const P = (t, s) => eje(t).addScaledVector(lat, s * ancho / 2).add(V(0, Math.abs(s) * ancho * 0.09, 0));      // un poco en V
    for (let i = 0; i < N; i++) for (const [a, b] of [[-1, 0], [0, 1]]) {
      const t0 = i / N, t1 = (i + 1) / N, q = [[t0, a], [t0, b], [t1, b], [t0, a], [t1, b], [t1, a]];
      for (const [t, s] of q) { const p = P(t, s); pos.push(p.x, p.y, p.z); uv.push((s + 1) / 2, t); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return conTextura(toCreasedNormals(g, Math.PI / 3), materialFronda(tipo));
}
// brotes enroscados (warabi / zenmai)
export function brotes(tam = 1, n = 4) {
  const o = obra();
  for (let i = 0; i < n; i++) {
    const giro = i / n * Math.PI * 2 + azar(-0.4, 0.4), h = tam * azar(0.65, 1.15), r = h * 0.17, base = V(Math.cos(giro) * tam * 0.12, 0, Math.sin(giro) * tam * 0.12), dir = V(Math.cos(giro), 0, Math.sin(giro));
    const pts = [base];
    for (let k = 1; k <= 8; k++) { const t = k / 8; pts.push(base.clone().addScaledVector(dir, h * 0.1 * t * t).setY(h * t * 0.85)); }
    const eje = pts[pts.length - 1].clone().addScaledVector(dir, r);
    for (let k = 1; k <= 30; k++) { const a = k / 30 * Math.PI * 3.1, rr = r * (1 - 0.72 * k / 30); pts.push(eje.clone().addScaledVector(dir, -Math.cos(a) * rr).add(V(0, Math.sin(a) * rr, 0))); }
    o.tubo(pts, (t) => tam * 0.046 * (1 - 0.55 * t), 9, (t) => mezcla(0x4a6a2a, 0xa8d452, t * 1.2));
  }
  return malla(o);
}

// ================================================= HOJAS GRANDES
export function hojaFuki(radio = 1.3, altura = 2.2) {
  const g = new THREE.Group(), o = obra(), cx = radio * 0.25;
  g.userData.fuki = { radio, altura, cx };
  const tallo = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return V(cx * t * t, altura * t, 0); });
  o.tubo(tallo, (t) => radio * 0.075 * (1 - 0.4 * t), 10, (t) => mezcla(0x8a5f62, 0x8fba62, t * 1.3)); g.add(malla(o));
  const N = 64, M = 7;
  const P = (i, j) => {
    const a = i / N * Math.PI * 2, k = j / M, muesca = Math.max(0, 1 - Math.abs(a - Math.PI) / 0.4), r = radio * k * (1 + 0.045 * Math.sin(a * 9) * k) * (1 - 0.72 * muesca * muesca);
    return V(cx + Math.cos(a) * r, altura + radio * (0.3 * k * k - 0.1 * k) + 0.07 * radio * Math.sin(a * 3) * k * k, Math.sin(a) * r);
  };
  const hoja = obra();
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { if (j === 0) hoja.tri(P(i, 0), P(i, 1), P(i + 1, 1), 0xffffff); else hoja.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), 0xffffff); }
  const tex = lienzo(1024, 1024, (x, W) => {
    const c = W / 2, gr = x.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, '#c4e070'); gr.addColorStop(0.3, '#74b448'); gr.addColorStop(0.72, '#458e3a'); gr.addColorStop(0.93, '#37793a'); gr.addColorStop(1, '#6e8a30'); x.fillStyle = gr; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 90; i++) mancha(x, azar(0, W), azar(0, W), azar(30, 120), i % 2 ? '#9ccc58' : '#245a2c', 0.3);
    // red fina de nervios: celdillas cortas por toda la hoja
    x.lineCap = 'round'; x.strokeStyle = 'rgba(200,232,140,.3)'; x.lineWidth = 2;
    for (let i = 0; i < 1500; i++) { let px = azar(0, W), py = azar(0, W); const g0 = Math.atan2(py - c, px - c) + (i % 2 ? 1.2 : -1.2); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { px += Math.cos(g0 + azar(-0.8, 0.8)) * 11; py += Math.sin(g0 + azar(-0.8, 0.8)) * 11; x.lineTo(px, py); } x.stroke(); }
    // nervios principales: gruesos en el centro, se afinan y se ramifican
    const nervio = (px, py, ang, largo, grueso, nivel) => {
      const N = 6; let qx = px, qy = py, g = ang;
      for (let k = 0; k < N; k++) {
        const nx = qx + Math.cos(g) * largo / N, ny = qy + Math.sin(g) * largo / N, w = grueso * (1 - 0.75 * k / N);
        x.strokeStyle = 'rgba(26,72,28,.35)'; x.lineWidth = w + 5; x.beginPath(); x.moveTo(qx + 3, qy + 4); x.lineTo(nx + 3, ny + 4); x.stroke();
        x.strokeStyle = '#cfe88c'; x.lineWidth = w; x.beginPath(); x.moveTo(qx, qy); x.lineTo(nx, ny); x.stroke();
        if (nivel && k > 0 && k < N - 1) for (const l of [k % 2 ? 1 : -1]) nervio(nx, ny, g + l * azar(0.55, 0.85), largo * 0.34 * (1 - k / N * 0.4), w * 0.55, nivel - 1);
        qx = nx; qy = ny; g += azar(-0.09, 0.09);
      }
    };
    for (let i = 0; i < 11; i++) nervio(c, c, i / 11 * Math.PI * 2 + 0.2 + azar(-0.08, 0.08), c * 0.94, 17, 2);
    mancha(x, c, c, 60, '#eaf6b0', 0.9);
    // borde reseco y mordiscos de bicho
    for (let i = 0; i < 46; i++) { const a = azar(0, 6.3); mancha(x, c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95, azar(12, 46), i % 3 ? '#a8862c' : '#6a4a1c', azar(0.4, 0.85)); }
    for (const [a, d, r] of [[0.8, 0.62, 20], [2.4, 0.78, 13], [4.1, 0.5, 9], [5.2, 0.97, 44]]) {
      const hx = c + Math.cos(a) * c * d, hy = c + Math.sin(a) * c * d;
      x.fillStyle = '#7a5a20'; x.beginPath(); x.ellipse(hx, hy, r + 7, r * 0.8 + 7, a, 0, 7); x.fill();
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(hx, hy, r, r * 0.8, a, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
    }
    // gotas de rocío
    for (const [a, d, r] of [[1.7, 0.45, 13], [3.5, 0.66, 9], [5.7, 0.35, 7]]) { const gx = c + Math.cos(a) * c * d, gy = c + Math.sin(a) * c * d; mancha(x, gx + 5, gy + 6, r * 1.5, '#1c4a24', 0.8); x.fillStyle = 'rgba(190,235,215,.85)'; x.beginPath(); x.arc(gx, gy, r, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(gx - r * 0.35, gy - r * 0.4, r * 0.3, 0, 7); x.fill(); }
  });
  g.add(conTextura(uvArriba(hoja.geo(), radio * 1.05, cx, 0), pintado(tex, { alphaTest: 0.5, emissiveIntensity: 0.24 })));      // que no se apague vista por debajo
  return g;
}
// ROBLE SECO: contorno de lóbulos redondos, ondulado y con los bordes quemados
function robleSeco(radio, color) {
  const ancho = (t, s) => Math.sin(Math.PI * Math.pow(t, 0.85)) * (0.34 + 0.2 * Math.pow(Math.abs(Math.sin(t * Math.PI * 4.6 + s)), 0.55)) + 0.025;
  const pts = [], N = 40;
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push([ancho(t, 0.3), -0.9 + 1.9 * t]); }
  for (let i = N - 1; i >= 1; i--) { const t = i / N; pts.push([-ancho(t, 0.75), -0.9 + 1.9 * t]); }
  const alza = (a, b) => 0.06 * radio + radio * (0.17 * a * a + 0.05 * Math.max(0, b) ** 2 + 0.03 * Math.sin(b * 6) * Math.abs(a));
  const P = ([a, b]) => V(a * radio, alza(a, b), -b * radio);
  const hoja = obra(), M = 4;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], en = (q, k) => P([q[0] * k, q[1] * k]);
    for (let j = 0; j < M; j++) { if (j === 0) hoja.tri(en(a, 0), en(a, 1 / M), en(b, 1 / M), 0xffffff); else hoja.quad(en(a, j / M), en(a, (j + 1) / M), en(b, (j + 1) / M), en(b, j / M), 0xffffff); }
  }
  const css = (k) => '#' + k.getHexString();
  const tex = lienzo(768, 768, (x, W) => {
    const E = W / 2.2, Q = ([a, b]) => [W / 2 + a * E, W / 2 - b * E];
    const gr = x.createLinearGradient(W * 0.25, W, W * 0.7, 0); gr.addColorStop(0, css(mezcla(color, 0x7a3c14, 0.5))); gr.addColorStop(0.45, css(C(color))); gr.addColorStop(1, css(mezcla(color, 0xf0cc6a, 0.6))); x.fillStyle = gr; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 70; i++) mancha(x, azar(0, W), azar(0, W), azar(22, 90), css(mezcla(color, i % 2 ? 0x5a2808 : 0xf4d678, 0.75)), 0.5);
    for (let i = 0; i < 900; i++) { x.globalAlpha = azar(0.2, 0.65); x.fillStyle = i % 4 ? '#4a240a' : '#f6dc94'; x.beginPath(); x.arc(azar(0, W), azar(0, W), azar(1, 4), 0, 7); x.fill(); }
    x.globalAlpha = 1; x.lineCap = 'round'; x.lineJoin = 'round';
    // borde quemado siguiendo el contorno
    for (const [w, tinta] of [[64, 'rgba(110,50,14,.2)'], [34, 'rgba(100,42,12,.25)'], [10, 'rgba(90,38,10,.3)']]) { x.strokeStyle = tinta; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...Q(p))); x.closePath(); x.stroke(); }
    const linea = (de, hasta, w) => { const m = [(de[0] + hasta[0]) * 0.5, (de[1] + hasta[1]) * 0.5 + 0.04]; for (const [dx, tinta, k] of [[4, 'rgba(60,24,6,.6)', 1.2], [0, css(mezcla(color, 0xf0cc80, 0.42)), 0.8]]) { x.strokeStyle = tinta; x.lineWidth = w * k; x.beginPath(); x.moveTo(Q(de)[0] + dx, Q(de)[1] + dx); x.quadraticCurveTo(...Q(m), ...Q(hasta)); x.stroke(); } };
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const b = -0.62 + i * 0.25 + (s > 0 ? 0.05 : 0), fin = [s * ancho((b + 1.14) / 1.9, 0.3) * 0.82, b + 0.2];
      linea([0, b], fin, 7 - i * 0.6);
      for (const k of [0.4, 0.68]) linea([fin[0] * k, b + 0.2 * k], [fin[0] * (k + 0.16), b + 0.2 * k - 0.07], 2.4);
    }
    linea([0, -0.9], [0, 0.9], 13);
    for (const [a, b, r] of [[0.2, 0.28, 15], [-0.24, -0.3, 11], [0.1, -0.55, 7]]) {
      const [hx, hy] = Q([a, b]);
      mancha(x, hx, hy, r * 2.4, '#3a1604', 1);
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(hx, hy, r, r * 0.7, a * 5, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
    }
  });
  const g = conTextura(uvArriba(hoja.geo(), radio * 1.1), pintado(tex, { alphaTest: 0.5 }));
  const o = obra();
  o.tubo([P([0, -0.82]), P([0.02, -0.98]), P([0.07, -1.12]), P([0.15, -1.22])], radio * 0.032, 6, mezcla(color, 0x5a2a10, 0.65));
  g.add(malla(o));
  return g;
}
// hoja caída: 'arce' o 'roble'
export function hojaCaida(tipo = 'arce', radio = 0.8, color = 0x6fae3e) {
  if (tipo === 'roble') return robleSeco(radio, color);
  const pts = [];
  if (tipo === 'arce') {
    const puntas = [[90, 1], [38, 0.86], [-8, 0.58], [-90, 0.16], [-172, 0.58], [-218, 0.86]];
    puntas.forEach(([a, r], i) => {
      const [b, s] = puntas[(i + 1) % puntas.length], A = a * Math.PI / 180, B = (b - (b > a ? 360 : 0)) * Math.PI / 180;
      pts.push([Math.cos(A) * r, Math.sin(A) * r]);
      const m = A + (B - A) / 2;
      pts.push([Math.cos(A + (B - A) * 0.18) * r * 0.7, Math.sin(A + (B - A) * 0.18) * r * 0.7], [Math.cos(m) * 0.3, Math.sin(m) * 0.3], [Math.cos(A + (B - A) * 0.82) * s * 0.7, Math.sin(A + (B - A) * 0.82) * s * 0.7]);
    });
  } else {
    for (let i = 0; i <= 28; i++) { const t = i / 28, w = Math.sin(Math.PI * t) * (0.4 + 0.12 * Math.sin(t * Math.PI * 11)) + 0.02; pts.push([w, -0.9 + 1.9 * t]); }
    for (let i = 27; i >= 1; i--) { const t = i / 28, w = Math.sin(Math.PI * t) * (0.4 + 0.12 * Math.sin(t * Math.PI * 11)) + 0.02; pts.push([-w, -0.9 + 1.9 * t]); }
  }
  const alza = (x, z) => 0.05 * radio + radio * (0.2 * x * x + 0.12 * Math.max(0, z) ** 2);
  const P = ([x, z]) => V(x * radio, alza(x, z), -z * radio), medio = [0, 0];
  const hoja = obra(), M = 4;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], en = (q, k) => P([medio[0] + (q[0] - medio[0]) * k, medio[1] + (q[1] - medio[1]) * k]);
    for (let j = 0; j < M; j++) { if (j === 0) hoja.tri(en(a, 0), en(a, 1 / M), en(b, 1 / M), 0xffffff); else hoja.quad(en(a, j / M), en(a, (j + 1) / M), en(b, (j + 1) / M), en(b, j / M), 0xffffff); }
  }
  const css = (c) => '#' + c.getHexString();
  const tex = lienzo(512, 512, (x, W) => {
    const E = W / 2.2, Q = ([a, b]) => [W / 2 + a * E, W / 2 - b * E];
    const gr = x.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W * 0.48); gr.addColorStop(0, css(mezcla(color, 0xf2ee90, 0.4))); gr.addColorStop(0.45, css(C(color))); gr.addColorStop(1, css(mezcla(color, 0x5a2a18, 0.42))); x.fillStyle = gr; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 26; i++) mancha(x, azar(80, W - 80), azar(80, W - 80), azar(10, 45), i % 2 ? css(mezcla(color, 0x6a3a14, 0.7)) : css(mezcla(color, 0xfff0a0, 0.6)), 0.4);
    x.strokeStyle = css(mezcla(color, 0xf8f2b8, 0.55)); x.lineCap = 'round';
    for (const fin of tipo === 'arce' ? [[0, 0.92], [0.7, 0.5], [-0.7, 0.5], [0.52, -0.07], [-0.52, -0.07]] : [[0, 0.88], [0.4, 0.45], [-0.4, 0.3], [0.38, 0], [-0.38, -0.15], [0.3, -0.4], [-0.28, -0.55]]) {
      const de = tipo === 'arce' ? [0, -0.12] : [0, fin[1] - 0.26];
      x.lineWidth = 6; x.beginPath(); x.moveTo(...Q(de)); x.quadraticCurveTo(...Q([(de[0] + fin[0]) * 0.45, (de[1] + fin[1]) * 0.55]), ...Q(fin)); x.stroke();
    }
    x.lineWidth = 9; x.beginPath(); x.moveTo(...Q([0, -0.9])); x.lineTo(...Q([0, tipo === 'arce' ? -0.1 : 0.9])); x.stroke();
  });
  const g = conTextura(uvArriba(hoja.geo(), radio * 1.1), pintado(tex));
  const o = obra();
  o.tubo([P([0, -0.1]), P([0.02, -0.4]), P([0.05, -0.72]), P([0.14, -1.0])], radio * 0.03, 7, mezcla(color, 0x7a3a1c, 0.6));
  g.add(malla(o));
  return g;
}

// ================================================= ZARZAS: tallos que suben y se enroscan sobre sí mismos
export function zarza(alto = 2.4, ancho = 3.4, tallos = 4, ligera = false) {      // ligera: la mitad de triángulos, para el mapa
  const g = new THREE.Group(), o = obra(), nudos = [];
  for (let r = 0; r < tallos; r++) {
    const a = r / tallos * Math.PI * 2 + azar(-0.5, 0.5), dir = V(Math.cos(a), 0, Math.sin(a)), lado = V(-dir.z, 0, dir.x);
    const h = alto * (r % 3 === 2 ? azar(0.25, 0.4) : azar(0.5, 0.95)), rr = Math.min(h * 0.6, ancho * azar(0.12, 0.22)), fuera = ancho * azar(0.16, 0.42), vuelta = Math.PI * azar(1.1, 1.9), fase = azar(0, 6), sesgo = azar(-0.9, 0.9);
    const pie = dir.clone().multiplyScalar(ancho * azar(-0.12, 0.06)).addScaledVector(lado, ancho * azar(-0.1, 0.1)), pts = [], centro = dir.clone().multiplyScalar(fuera);
    const N = ligera ? 30 : 56;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      if (t < 0.45) { const u = t / 0.45; pts.push(pie.clone().lerp(dir.clone().multiplyScalar(fuera - rr), u * u).addScaledVector(lado, Math.sin(u * Math.PI) * Math.sin(fase) * 0.16 * ancho).setY(h * Math.sin(u * Math.PI / 2))); }
      else {      // rizo en un plano vertical, cada vez más cerrado
        const u = (t - 0.45) / 0.55, b = u * vuelta, k = rr * (1 - 0.55 * u);
        pts.push(centro.clone().addScaledVector(dir, -Math.cos(b) * k).addScaledVector(lado, sesgo * rr * (Math.sin(b) * 0.7 + u)).setY(Math.max(0.04, h + Math.sin(b) * k * 0.9 - u * h * 0.12)));
      }
    }
    const grosor = alto * 0.026;
    (g.userData.tallos ||= []).push({ pts, grosor });      // por dónde va cada tallo: el juego lo hace sólido
    o.tubo(pts, (t) => grosor * (1 - 0.7 * t), ligera ? 5 : 7, (t) => mezcla(0x4c3028, 0x7a8a3c, t));
    for (let i = 3; i < pts.length - 2; i += ligera ? 2 : 3) {
      const p = pts[i], tang = V().subVectors(pts[i + 1], pts[i - 1]).normalize(), sale = V().crossVectors(tang, V(azar(-1, 1), azar(-1, 1), azar(-1, 1))).normalize(), gr = grosor * (1 - 0.7 * i / N);
      o.tubo([p.clone().addScaledVector(sale, gr * 0.6), p.clone().addScaledVector(sale, gr * 3).addScaledVector(tang, -gr * 0.9)], (t) => gr * 0.7 * (1 - t) + 0.002, ligera ? 3 : 5, (t) => mezcla(0x7c3a38, 0xd8a090, t), false);
      if (i % (ligera ? 6 : 9) === 3) nudos.push([p, sale.negate(), tang]);
    }
  }
  g.add(malla(o));
  const tex = lienzo(128, 192, (x, W, H) => {
    const gr = x.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, '#2c5a2a'); gr.addColorStop(1, '#78ac44'); x.fillStyle = gr;
    x.beginPath(); x.moveTo(W / 2, H - 4);
    for (const s of [1, -1]) for (let i = 1; i <= 14; i++) { const t = s > 0 ? i / 14 : 1 - i / 14, w = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) * W * 0.46 * (i % 2 ? 1 : 0.8); x.lineTo(W / 2 + s * w, H - 4 - t * (H - 8)); }
    x.closePath(); x.fill();
    x.strokeStyle = '#b4d878'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, H - 6); x.lineTo(W / 2, 18); x.stroke(); x.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2, H - i * 28); x.lineTo(W / 2 + s * 38, H - i * 28 - 26); x.stroke(); }
  });
  const pos = [], uv = [];
  for (const [p, sale, tang] of nudos) for (const giro of [-0.9, 0, 0.9]) {
    const d = sale.clone().applyAxisAngle(tang, giro).add(V(0, 0.35, 0)).normalize(), l = alto * 0.15 * (giro ? 0.8 : 1), s = V().crossVectors(d, V(0, 1, 0)).normalize().multiplyScalar(l * 0.33);
    const q = (u, v) => p.clone().addScaledVector(d, l * u).addScaledVector(s, v);
    for (const [u, v] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) { const w = q(u, v); pos.push(w.x, w.y, w.z); uv.push((v + 1) / 2, u); }
  }
  const hojas = new THREE.BufferGeometry(); hojas.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hojas.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hojas.computeVertexNormals();
  g.add(conTextura(hojas, pintado(tex, { alphaTest: 0.4 })));
  return g;
}

// ================================================= TORNILLERÍA: cuerpo liso con la rosca marcada; la cruz va hundida y pintada en la cabeza
const METALES = { acero: [0xb4bfd2, 0x66708a], oxido: [0xc4784a, 0x6e3626], laton: [0xe8bc60, 0x926a2c], viejo: [0xa89a86, 0x6e5a4a] };      // viejo = acero con algo de óxido
export function tornillo(tipo = 'hex', largo = 0.7, metal = 'acero') {
  const matM = metal === 'viejo' ? matViejo : matMetal;
  const g = new THREE.Group(), o = obra(), [claro, osc] = METALES[metal], r = largo * 0.14, lados = 32;
  const manchado = (p) => { const n = Math.sin(p.x * 61 / largo) * Math.sin(p.y * 47 / largo + 2) * Math.sin(p.z * 53 / largo + 1); if (metal === 'viejo') { const m = Math.sin(p.x * 19 / largo + 1) * Math.sin(p.y * 13 / largo) + 0.5 * Math.sin(p.z * 23 / largo + p.y * 7 / largo); return mezcla(claro, osc, 0.25 + n * 0.4).lerp(mezcla(0xb4602c, 0x6a2e18, 0.5 + n), paso(-0.45, 0.35, m)); }
    return metal === 'oxido' ? mezcla(claro, osc, 0.45 + n * 1.2) : mezcla(claro, osc, 0.18 + n * 0.35); };
  if (tipo === 'tuerca' || tipo === 'arandela') {
    const R = largo * (tipo === 'tuerca' ? 0.34 : 0.36), h = largo * (tipo === 'tuerca' ? 0.22 : 0.06), dentro = R * 0.48, n = tipo === 'tuerca' ? 6 : 40;
    o.torno([[dentro, h * 0.1], [dentro * 1.12, 0], [R * 0.9, 0], [R, h * 0.2], [R, h * 0.8], [R * 0.9, h], [dentro * 1.12, h], [dentro, h * 0.9], [dentro, h * 0.1]], n, manchado);
    g.add(malla(o, matM, 40));
    return g;
  }
  const cuello = largo * 0.8, paso0 = largo * 0.095;
  // rosca en espiral continua
  const N = 64, K = 22, P = (i, k) => { const y = cuello * i / N, a = k / K * Math.PI * 2, f = ((y / paso0 + k / K) % 1 + 1) % 1, diente = 1 - Math.abs(f * 2 - 1); const rr = (r * (0.9 + 0.2 * diente)) * (0.55 + 0.45 * paso(0, largo * 0.08, y)); return V(Math.cos(a) * rr, y, -Math.sin(a) * rr); };
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) {
    const col = (p) => { const rad = Math.hypot(p.x, p.z) / r; return mezcla(manchado(p), rad > 1 ? (metal === 'viejo' ? claro : 0xffffff) : osc, Math.abs(rad - 1) * (rad > 1 ? 2.2 : metal === 'viejo' ? 2.4 : 5)); };
    o.quad(P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), col);
  }
  o.torno([[0, 0], [r * 0.52, 0.001]], K, manchado);
  if (tipo === 'hex') {
    o.torno([[r * 0.9, cuello], [r * 2.05, cuello], [r * 2.15, cuello + largo * 0.015], [r * 2.15, cuello + largo * 0.035], [r * 1.95, cuello + largo * 0.05]], 32, manchado);
    const h = obra(), y = cuello + largo * 0.05;
    h.torno([[r * 1.75, y], [r * 1.85, y + largo * 0.015], [r * 1.85, y + largo * 0.135], [r * 1.6, y + largo * 0.165], [0, y + largo * 0.17]], 6, manchado);
    g.add(malla(o, matM), malla(h, matM, 35));
    return g;
  }
  const R = r * 2.2;
  o.torno([[r * 0.9, cuello], [R * 0.96, cuello], [R, cuello + largo * 0.025]], 40, manchado); g.add(malla(o, matM));
  const cabeza = obra(), perfil = [[R, 0.025], [R * 0.97, 0.07], [R * 0.86, 0.115], [R * 0.66, 0.15], [R * 0.4, 0.172], [0, 0.18]].map(([a, b]) => [a, cuello + b * largo]);
  cabeza.torno(perfil, 40, 0xffffff);
  const css = (c) => '#' + C(c).getHexString();
  const tex = lienzo(256, 256, (x, W) => {
    const c = W / 2, gr = x.createRadialGradient(c * 0.72, c * 0.72, 0, c, c, c); gr.addColorStop(0, css(mezcla(claro, 0xffffff, 0.45))); gr.addColorStop(0.45, css(claro)); gr.addColorStop(1, css(mezcla(claro, osc, 0.7))); x.fillStyle = gr; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 30; i++) mancha(x, azar(30, W - 30), azar(30, W - 30), azar(6, 22), css(osc), metal === 'oxido' ? 0.8 : 0.22);
    if (metal === 'viejo') for (let i = 0; i < 42; i++) { const a = azar(0, 6.3), d = c * (i < 28 ? azar(0.55, 1) : azar(0, 0.6)); mancha(x, c + Math.cos(a) * d, c + Math.sin(a) * d, azar(8, 30), i % 3 ? '#a8581e' : '#5a2810', azar(0.5, 0.9)); }
    const cruz = (dx, dy, color) => { x.save(); x.translate(c + dx, c + dy); x.rotate(0.35); x.strokeStyle = color; x.lineCap = 'round'; x.lineWidth = 26; x.beginPath(); x.moveTo(-52, 0); x.lineTo(52, 0); x.moveTo(0, -52); x.lineTo(0, 52); x.stroke(); x.restore(); };
    cruz(3, 4, css(mezcla(claro, 0xffffff, 0.6))); cruz(0, 0, css(mezcla(osc, 0x101420, 0.65)));
  });
  g.add(conTextura(uvArriba(cabeza.geo(), R), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.3, emissive: 0x141a2a })));
  return g;
}

// ================================================= SETAS Y BELLOTA
export function setas(clase = 'roja', alto = 1, n = 4) {
  const g = new THREE.Group(), pies = obra();
  const P = { roja: ['#ff8a5a', '#e0442e', '#9c2028', 0xf6ead0], parda: ['#e8b072', '#a8653a', '#6a3a28', 0xead7b4], blanca: ['#ffffff', '#ece6d8', '#bfb4b8', 0xf2eee2] }[clase];
  const tex = lienzo(256, 256, (x, W) => {
    const c = W / 2, gr = x.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, P[0]); gr.addColorStop(0.5, P[1]); gr.addColorStop(1, P[2]); x.fillStyle = gr; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 30; i++) mancha(x, azar(0, W), azar(0, W), azar(14, 40), i % 2 ? P[0] : P[2], 0.32);
    // brillo pintado, en media luna
    x.fillStyle = 'rgba(255,240,220,.4)'; x.beginPath(); x.ellipse(c * 0.66, c * 0.72, 30, 17, -0.7, 0, Math.PI * 2); x.fill();
    if (clase === 'roja') for (let k = 0; k < 15; k++) { const a = k * 2.4, d = c * 0.7 * Math.sqrt((k + 0.7) / 15), rr = 7 + 10 * ((k * 0.61) % 1); x.fillStyle = '#fbf1dc'; x.beginPath(); x.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, rr, rr * 0.82, a, 0, Math.PI * 2); x.fill(); }
  });
  const sombrero = pintado(tex);
  for (let i = 0; i < n; i++) {
    const h = alto * (i === 0 ? 1 : azar(0.38, 0.74)), a = i * 2.4, d = i === 0 ? 0 : alto * azar(0.14, 0.2), pie = V(Math.cos(a) * d, 0, Math.sin(a) * d), inc = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(i === 0 ? 0.06 : azar(0.3, 0.48));
    const pts = Array.from({ length: 10 }, (_, k) => { const t = k / 9; return pie.clone().addScaledVector(inc, h * t * t).setY(h * 0.76 * t); });
    pies.tubo(pts, (t) => h * (0.095 - 0.045 * t + 0.03 * Math.max(0, 1 - t * 5)), 14, (t) => mezcla(mezcla(P[3], 0x8a6a5a, 0.35), P[3], t * 2.5));
    const c = pts[9], R = h * (clase === 'blanca' ? 0.25 : 0.34), y = clase === 'parda' ? 0.82 : 1;
    const copa = obra();
    copa.torno([[R * 0.9, -R * 0.14], [R * 1.0, -R * 0.08], [R * 1.01, R * 0.03], [R * 0.95, R * 0.2 * y], [R * 0.82, R * 0.42 * y], [R * 0.62, R * 0.6 * y], [R * 0.36, R * 0.73 * y], [0, R * 0.79 * y]], 30, 0xffffff, c);
    const geo = uvArriba(copa.geo(70), R * 1.02, c.x, c.z); g.add(conTextura(geo, sombrero));
    const bajo = obra(), centro = c.clone().add(V(0, R * 0.08, 0));
    for (let k = 0; k < 60; k++) {      // láminas de debajo
      const q = (j, rad, yy) => { const b = j / 60 * Math.PI * 2; return V(c.x + Math.cos(b) * rad, c.y + yy, c.z - Math.sin(b) * rad); };
      const tono = mezcla(P[3], 0x7a5460, k % 2 ? 0.55 : 0.25);
      bajo.tri(centro, q(k + 1, R * 0.9, -R * 0.14), q(k, R * 0.9, -R * 0.14), tono);
    }
    g.add(malla(bajo));
  }
  g.add(malla(pies, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2e24 })));
  return g;
}
export function bellota(tam = 0.45, verde = false, largo = 1) {      // largo > 1 alarga el fruto sin tocar la cúpula
  const g = new THREE.Group(), r = tam * 0.38, sube = tam * 0.66 * (largo - 1);
  const T = verde ? ['#d8ec88', '#9cbc42', '#5f7e2c'] : ['#f0b868', '#b86e32', '#74401e'];
  const piel = lienzo(256, 256, (x, W, H) => {
    const gr = x.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, T[2]); gr.addColorStop(0.5, T[1]); gr.addColorStop(1, T[2]); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.strokeStyle = T[2]; x.globalAlpha = 0.35; x.lineWidth = 2; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(i * W / 18, 0); x.lineTo(i * W / 18 + 4, H); x.stroke(); } x.globalAlpha = 1;
    mancha(x, W * 0.72, H * 0.5, W * 0.24, T[0], 1); mancha(x, W * 0.25, H * 0.55, W * 0.18, T[0], 0.55);
  });
  const escamas = lienzo(256, 256, (x, W, H) => {
    x.fillStyle = '#5a3620'; x.fillRect(0, 0, W, H);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 13; i++) { const cx = (i + (j % 2) * 0.5) * W / 12, cy = j * H / 7; x.fillStyle = (i + j) % 3 ? '#9a6838' : '#b07c44'; x.beginPath(); x.ellipse(cx, cy, 9, 13, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = 'rgba(255,220,160,.35)'; x.beginPath(); x.ellipse(cx - 2, cy + 4, 4, 6, 0, 0, Math.PI * 2); x.fill(); }
  });
  g.add(conTextura(tornoTex([[0, 0], [r * 0.14, tam * 0.012], [r * 0.45, tam * 0.07], [r * 0.7, tam * 0.15], [r * 0.87, tam * 0.26], [r * 0.96, tam * 0.4], [r * 0.97, tam * 0.52], [r * 0.9, tam * 0.66]].map(([a, b]) => [a, b * largo]), 28), pintado(piel)));
  g.add(conTextura(tornoTex([[r * 0.88, tam * 0.61], [r * 1.1, tam * 0.605], [r * 1.16, tam * 0.66], [r * 1.1, tam * 0.74], [r * 0.9, tam * 0.83], [r * 0.58, tam * 0.89], [r * 0.2, tam * 0.915], [0, tam * 0.915]].map(([a, b]) => [a, b + sube]), 28), pintado(escamas)));
  const o = obra(); o.tubo([V(0, tam * 0.9 + sube, 0), V(tam * 0.01, tam * 0.97 + sube, 0), V(tam * 0.04, tam * 1.02 + sube, 0), V(tam * 0.09, tam * 1.06 + sube, 0)], tam * 0.045, 9, 0x5a3520); g.add(malla(o));
  return g;
}

// ================================================= ESCARABAJOS (cuernos muy marcados, caparazón brillante). clase: 'kuwagata' | 'kabuto'
// Construcción estudiada en la referencia de el autor: cuerpo alargado y plano con reborde, pecho en escudo ancho y alto, cabeza pequeña,
// cuernos de sección plana que suben, patas con muslo ancho, espinas, pie en rosario y dos uñas, color difuminado y con grano.
const suave = (puntos, n = 24) => new THREE.CatmullRomCurve3(puntos.map(([x, y, z]) => V(x, y, z))).getPoints(n);
// interpola una tabla [[x, a, b, c], ...] por filas
function enTabla(tabla, t) {
  const f = t * (tabla.length - 1), i = Math.min(tabla.length - 2, Math.floor(f)), u = f - i;
  const p0 = tabla[Math.max(0, i - 1)], p1 = tabla[i], p2 = tabla[i + 1], p3 = tabla[Math.min(tabla.length - 1, i + 2)];
  return p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * u * u + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
// caparazón por secciones: filas [x, medioAncho, alturaArriba, alturaAbajo]. La cara de arriba lleva textura (vista desde arriba)
function coraza(tabla, anchoUV, matArriba, colorAbajo, reborde, anillos = 0, NX = 20, NA = 18) {
  const x0 = tabla[0][0], x1 = tabla[tabla.length - 1][0], g = new THREE.Group();
  const P = (i, a) => {
    const [x, w, arriba, abajo] = enTabla(tabla, i / NX), medio = abajo + (arriba - abajo) * 0.26, c = Math.cos(a), s = Math.sin(a), W = Math.max(0.002, w);
    return V(x, s >= 0 ? medio + (arriba - medio) * Math.pow(s, 0.8) : medio - (medio - abajo) * Math.pow(-s, 0.8), W * Math.sign(c) * Math.pow(Math.abs(c), 0.72));
  };
  const pos = [], uv = [], bajo = obra();
  for (let i = 0; i < NX; i++) {
    for (let k = 0; k < NA; k++) {
      const a = k / NA * Math.PI, b = (k + 1) / NA * Math.PI;
      for (const p of [P(i, a), P(i + 1, a), P(i + 1, b), P(i, a), P(i + 1, b), P(i, b)]) { pos.push(p.x, p.y, p.z); uv.push(0, (p.x - x0) / (x1 - x0)); }      // u sigue la curva de la coraza, para que el dibujo no se estire en los lados
      for (const [j, ang] of [a, a, b, a, b, b].entries()) uv[uv.length - 12 + j * 2] = 1 - ang / Math.PI;
    }
    for (let k = 0; k < NA / 2; k++) {
      const a = Math.PI + k / (NA / 2) * Math.PI, b = Math.PI + (k + 1) / (NA / 2) * Math.PI;
      const franja = anillos && Math.floor(i / NX * anillos * 2) % 2;
      bajo.quad(P(i, a), P(i + 1, a), P(i + 1, b), P(i, b), mezcla(colorAbajo, 0x08060c, franja ? 0.45 : 0));
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.add(conTextura(toCreasedNormals(geo, 70 * Math.PI / 180), matArriba));
  const canto = obra();
  for (const l of [-1, 1]) {
    const linea = Array.from({ length: NX - 1 }, (_, i) => { const p = P(i + 1, 0); return V(p.x, p.y, p.z * l); });
    canto.tubo(linea, (t) => 0.004 + 0.011 * Math.sin(Math.PI * (0.06 + 0.88 * t)), 4, reborde);
  }
  g.add(malla(bajo, matBrillo), malla(canto, matBrillo));
  return g;
}
// barrido de sección plana a lo largo de un camino (cuernos, mandíbulas, muslos). ancho/alto/color son funciones de t
function cinta3d(o, camino, ancho, alto, color, lados = 12, eje = null) {
  const n = camino.length - 1, anillos = camino.map((p, i) => {
    const t = i / n, tang = V().subVectors(camino[Math.min(n, i + 1)], camino[Math.max(0, i - 1)]).normalize();
    const lat = V().crossVectors(tang, eje || V(0, 1, 0)).normalize(), nor = V().crossVectors(lat, tang).normalize();
    return Array.from({ length: lados }, (_, k) => { const a = k / lados * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return p.clone().addScaledVector(lat, Math.sign(c) * Math.pow(Math.abs(c), 0.65) * ancho(t)).addScaledVector(nor, Math.sign(s) * Math.pow(Math.abs(s), 0.65) * alto(t)); });
  });
  for (let i = 0; i < n; i++) for (let k = 0; k < lados; k++) { const j = (k + 1) % lados; o.quad(anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k], color((i + 0.5) / n)); }
  for (let k = 1; k < lados - 1; k++) { const u = anillos[n], z = anillos[0]; o.tri(u[0], u[k], u[k + 1], color(1)); o.tri(z[0], z[k + 1], z[k], color(0)); }
}
const pincho = (o, de, a, r, color) => o.tubo([de, de.clone().lerp(a, 0.5), a], (t) => r * (1 - t) + 0.0015, 5, color, false);
// grano y manchas suaves (acabado de aerógrafo)
function grano(x, W, H, n, tonos) { for (let i = 0; i < n; i++) { x.globalAlpha = azar(0.05, 0.22); x.fillStyle = tonos[i % tonos.length]; const r = azar(1, 3.2); x.beginPath(); x.arc(azar(0, W), azar(0, H), r, 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
const trazo = (x, puntos, r, color, alfa) => { for (let i = 0; i < puntos.length - 1; i++) for (let k = 0; k < 28; k++) { const u = k / 28; mancha(x, puntos[i][0] + (puntos[i + 1][0] - puntos[i][0]) * u, puntos[i][1] + (puntos[i + 1][1] - puntos[i][1]) * u, r, color, alfa * 0.34); } };
function pintaAlas(kuwa) {
  return lienzo(384, 640, (x, W, H) => {
    x.fillStyle = kuwa ? '#3f8a2c' : '#5e1c12'; x.fillRect(0, 0, W, H);
    for (const s of [0, 1]) {
      const U = (u) => (s ? 1 - u : u) * W, linea = (u0, u1, u2) => [[U(u0), H * 0.1], [U(u1), H * 0.45], [U(u2), H * 0.84]];
      trazo(x, linea(0.12, 0.08, 0.2), 38, kuwa ? '#e8d23c' : '#a83a1c', 0.75);                 // filo dorado
      trazo(x, linea(0.27, 0.25, 0.33), 76, kuwa ? '#c4104e' : '#8e2a16', 0.95);               // banda granate
      trazo(x, linea(0.28, 0.27, 0.34), 38, kuwa ? '#ee1c58' : '#c0562a', 0.7);
      trazo(x, linea(0.03, 0.01, 0.1), 22, kuwa ? '#1f5a22' : '#2a0c08', 0.6);
    }
    trazo(x, [[W / 2, 0], [W / 2, H * 0.5], [W / 2, H]], kuwa ? 40 : 30, kuwa ? '#0f4a2a' : '#2c0a06', 0.55);
    for (let i = 0; i < 5; i++) mancha(x, W * (i % 2 ? 0.35 : 0.65), H * 0.02, 70, kuwa ? '#d8d040' : '#8a2c14', 0.8);      // hombros
    grano(x, W, H, 2600, kuwa ? ['#ffe890', '#0a2a14', '#7ee070'] : ['#ffb080', '#200604']);
    x.strokeStyle = 'rgba(10,8,6,.85)'; x.lineWidth = 4; x.beginPath(); x.moveTo(W / 2, H * 0.09); x.lineTo(W / 2, H); x.stroke();
    x.strokeStyle = 'rgba(255,245,180,.28)'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 + 4, H * 0.09); x.lineTo(W / 2 + 4, H * 0.96); x.stroke();
    // escudito entre las alas
    x.fillStyle = kuwa ? '#c8b438' : '#6a2010'; x.strokeStyle = 'rgba(30,20,4,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 34, 0); x.lineTo(W / 2 + 34, 0); x.lineTo(W / 2 + 26, 34); x.lineTo(W / 2, 62); x.lineTo(W / 2 - 26, 34); x.closePath(); x.fill(); x.stroke();
  });
}
function pintaPecho(kuwa) {
  return lienzo(384, 256, (x, W, H) => {
    const g = x.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, W * 0.52);
    for (const [t, c] of kuwa ? [[0, '#c87a24'], [0.5, '#d8942c'], [0.72, '#c8bc34'], [0.9, '#4f8a2c'], [1, '#1f4a1c']] : [[0, '#7a2412'], [0.55, '#8c3018'], [0.85, '#4a140c'], [1, '#240a06']]) g.addColorStop(t, c);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) mancha(x, azar(70, W - 70), azar(40, H - 40), azar(18, 48), kuwa ? (i % 2 ? '#a8501c' : '#f0b440') : (i % 2 ? '#4c140a' : '#b44a24'), 0.38);
    grano(x, W, H, 2200, kuwa ? ['#ffe0a0', '#5a2a08'] : ['#ffa070', '#1c0502']);
    x.strokeStyle = 'rgba(20,10,4,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, 20); x.lineTo(W / 2, H - 20); x.stroke();
    trazo(x, [[W * 0.2, 6], [W * 0.5, 14], [W * 0.8, 6]], 18, '#120804', 0.7);
  });
}
const brillante = (mapa) => new THREE.MeshStandardMaterial({ map: mapa, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.18, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.1 });
export function escarabajo(clase = 'kuwagata', largo = 1.2) {
  const todo = new THREE.Group(), g = new THREE.Group(), kuwa = clase === 'kuwagata';
  todo.add(g); g.scale.setScalar(largo / 1.75); g.position.x = -0.1 * largo / 1.75;
  const NEGRO = kuwa ? 0x1b1a22 : 0x1e1216, ROJO = kuwa ? 0x6a1830 : 0x5a1c12, VERDE = kuwa ? 0x2f5a24 : 0x34160e;
  // alas (élitros), pecho y cabeza
  g.add(coraza([[-0.82, 0.02, 0.33, 0.3], [-0.76, 0.17, 0.41, 0.24], [-0.62, 0.28, 0.49, 0.21], [-0.4, 0.34, 0.545, 0.2], [-0.18, 0.355, 0.55, 0.2], [-0.02, 0.345, 0.53, 0.21], [0.08, 0.28, 0.48, 0.24]], 0.37, brillante(pintaAlas(kuwa)), kuwa ? 0x241418 : 0x1c0c08, kuwa ? 0x6a8a28 : 0x3a140c, 5));
  g.add(coraza([[0.06, 0.2, 0.46, 0.24], [0.11, 0.33, 0.57, 0.22], [0.2, 0.37, 0.615, 0.21], [0.3, 0.39, 0.62, 0.22], [0.39, 0.34, 0.58, 0.24], [0.47, 0.27, 0.52, 0.26], [0.52, 0.17, 0.44, 0.29]], 0.4, brillante(pintaPecho(kuwa)), 0x201414, kuwa ? 0x8a8a24 : 0x4a180c));
  g.add(coraza([[0.47, 0.11, 0.45, 0.28], [0.53, 0.15, 0.49, 0.27], [0.61, 0.145, 0.475, 0.28], [0.67, 0.1, 0.43, 0.3], [0.7, 0.03, 0.39, 0.33]], 0.17, brillante(pintaPecho(kuwa)), 0x201010, kuwa ? 0x7a5a1c : 0x3a140c, 0, 10, 12));
  const o = obra();
  for (const l of [-1, 1]) {
    o.bola(V(0.585, 0.385, 0.152 * l), 0.052, 0.052, 0.045, 0x07070c, 10, 7);      // ojos
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff8e8 })); luz.position.set(0.61, 0.42, 0.183 * l); g.add(luz);
    // antena acodada con peine en la punta
    o.tubo(suave([[0.66, 0.4, 0.1 * l], [0.73, 0.44, 0.2 * l], [0.79, 0.45, 0.29 * l]], 10), (t) => 0.015 - 0.005 * t, 7, NEGRO);
    const peine = suave([[0.79, 0.45, 0.29 * l], [0.89, 0.44, 0.315 * l], [0.98, 0.41, 0.3 * l]], 6);
    o.tubo(peine, 0.007, 6, NEGRO);
    peine.slice(1).forEach((p, i) => o.bola(p, 0.015, 0.01 + i * 0.0015, 0.026 + i * 0.003, kuwa ? 0x3a2018 : 0xb8662a, 6, 4));
    // palpos
    o.tubo(suave([[0.68, 0.33, 0.05 * l], [0.76, 0.3, 0.09 * l], [0.8, 0.25, 0.085 * l]], 8), (t) => 0.011 + 0.004 * Math.max(0, Math.sin(t * 9)), 6, NEGRO);
  }
  g.add(malla(o, matBrillo));
  const pinzas = [];
  const tinte = (a, b, corte = 0.35) => (t) => mezcla(a, b, t / corte);
  if (kuwa) for (const l of [-1, 1]) {      // dos mandíbulas planas que avanzan, suben y se cierran en gancho
    const m = obra(), cam = suave([[0, 0, 0], [0.15, 0.015, 0.1 * l], [0.32, 0.075, 0.19 * l], [0.46, 0.19, 0.2 * l], [0.55, 0.33, 0.12 * l]], 26);
    cinta3d(m, cam, (t) => (0.064 - 0.03 * t) * (1 - 0.6 * paso(0.85, 1, t)), (t) => (0.048 - 0.02 * t) * (1 - 0.55 * paso(0.85, 1, t)), tinte(0xb49a28, 0x4a1c28, 0.72), 10);
    const fin = cam[cam.length - 1];
    pincho(m, fin.clone().add(V(-0.01, -0.005, 0)), fin.clone().add(V(0.095, 0.08, -0.12 * l)), 0.032, 0x2a1018);      // gancho
    pincho(m, fin.clone().add(V(-0.015, 0.012, 0)), fin.clone().add(V(0.005, 0.13, 0.01 * l)), 0.024, 0x2a1018);
    pincho(m, cam[6].clone(), cam[6].clone().add(V(0.065, 0.02, -0.12 * l)), 0.038, 0x4a2a1c);                          // diente de la base
    for (const i of [12, 15, 18]) pincho(m, cam[i].clone(), cam[i].clone().add(V(0.025, -0.002, -0.085 * l)), 0.021, 0x2a1018);
    const q = malla(m, matBrillo, 45); q.position.set(0.65, 0.375, 0.062 * l); g.add(q); pinzas.push({ q, l });
  } else {      // cuerno de la cabeza en horquilla doble y cuerno del pecho
    const h = obra(), negro = tinte(0x4a1a10, 0x1a0e12);
    const cam = suave([[0.64, 0.37, 0], [0.84, 0.42, 0], [0.98, 0.58, 0], [1.02, 0.78, 0], [1.0, 0.9, 0]], 26);
    cinta3d(h, cam, (t) => 0.05 - 0.024 * t + 0.02 * paso(0.8, 1, t), (t) => 0.055 - 0.03 * t, negro, 12, V(-1, 0.4, 0).normalize());
    for (const l of [-1, 1]) {
      const rama = suave([[1.0, 0.885, 0.012 * l], [1.01, 0.97, 0.07 * l], [1.01, 1.01, 0.13 * l]], 8);
      cinta3d(h, rama, (t) => 0.028 - 0.01 * t, (t) => 0.026 - 0.01 * t, () => 0x1a0e12, 8, V(-1, 0, 0));
      for (const x of [-0.065, 0.08]) pincho(h, V(1.01, 1.0, 0.125 * l), V(1.01 + x, 1.11, 0.165 * l), 0.025, 0x1a0e12);
    }
    const torax = suave([[0.34, 0.6, 0], [0.45, 0.72, 0], [0.59, 0.77, 0]], 14);
    cinta3d(h, torax, (t) => 0.055 - 0.03 * t, (t) => 0.05 - 0.028 * t, negro, 10);
    for (const l of [-1, 1]) pincho(h, V(0.575, 0.768, 0), V(0.665, 0.8, 0.07 * l), 0.026, 0x1a0e12);
    g.add(malla(h, matBrillo, 45));
  }
  // patas: [enganche, rodilla, tobillo, punta] del lado izquierdo
  const PATAS = [
    [[0.34, 0.25, 0.17], [0.52, 0.33, 0.42], [0.73, 0.075, 0.54], [0.99, 0.015, 0.61], true],
    [[0.03, 0.23, 0.18], [-0.02, 0.33, 0.52], [-0.15, 0.07, 0.7], [-0.29, 0.015, 0.9], false],
    [[-0.24, 0.23, 0.17], [-0.42, 0.32, 0.43], [-0.72, 0.07, 0.54], [-0.98, 0.015, 0.64], false],
  ];
  const patas = [];
  for (const l of [-1, 1]) PATAS.forEach(([a, b, c, d, delantera], i) => {
    const p = obra(), o0 = V(a[0], a[1], a[2] * l), rel = (q) => V(q[0], q[1], q[2] * l).sub(o0);
    const R = rel(a), K = rel(b), T = rel(c), F = rel(d);
    p.bola(R, 0.058, 0.05, 0.058, kuwa ? 0x3a3018 : 0x2a100a, 8, 6);
    cinta3d(p, suave([[R.x, R.y, R.z], [(R.x + K.x) / 2, (R.y + K.y) / 2 + 0.015, (R.z + K.z) / 2], [K.x, K.y, K.z]], 12), (t) => 0.026 + 0.022 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)), (t) => 0.022 + 0.012 * t, (t) => (t < 0.45 ? mezcla(VERDE, ROJO, t * 2.2) : mezcla(ROJO, NEGRO, (t - 0.45) * 1.8)), 10);
    p.bola(K, 0.036, 0.036, 0.036, NEGRO, 7, 5);
    const tibia = suave([[K.x, K.y, K.z], [(K.x + T.x) / 2, (K.y + T.y) / 2 + 0.025, (K.z + T.z) / 2], [T.x, T.y, T.z]], 12);
    cinta3d(p, tibia, (t) => 0.018 + 0.009 * t, (t) => 0.016 + 0.004 * t, (t) => mezcla(ROJO, NEGRO, t * 1.5), 8);
    for (let k = 3; k <= 11; k += delantera ? 2 : 4) pincho(p, tibia[k], tibia[k].clone().add(V(0.018, delantera ? 0.028 : 0.018, (delantera ? 0.05 : 0.03) * l)), delantera ? 0.014 : 0.009, NEGRO);
    const pie = Array.from({ length: 21 }, (_, k) => T.clone().lerp(F, k / 20).add(V(0, Math.sin(Math.PI * k / 20) * 0.012, 0)));
    p.tubo(pie, (t) => (t < 0.62 ? 0.006 + 0.011 * Math.pow(Math.abs(Math.sin(t / 0.62 * Math.PI * 3.5)), 0.6) : 0.007 + 0.012 * Math.sin(Math.PI * (t - 0.62) / 0.38)), 5, NEGRO);
    const dir = F.clone().sub(T).normalize(), lat = V(-dir.z, 0, dir.x).normalize();
    for (const s of [-1, 1]) p.tubo([F, F.clone().addScaledVector(dir, 0.028).addScaledVector(lat, 0.022 * s).add(V(0, 0.014, 0)), F.clone().addScaledVector(dir, 0.05).addScaledVector(lat, 0.032 * s).add(V(0, -0.008, 0))], (t) => 0.008 * (1 - 0.75 * t), 4, NEGRO);
    const q = malla(p, matBrillo, 50); q.position.copy(o0); g.add(q); patas.push({ q, l, fase: (i + (l > 0 ? 1 : 0)) % 2 });
  });
  todo.userData.animar = (t, andando = true) => {
    for (const p of patas) { const f = t * 7 + p.fase * Math.PI; p.q.rotation.y = andando ? Math.sin(f) * 0.17 : 0; p.q.rotation.x = andando ? -p.l * Math.max(0, Math.cos(f)) * 0.1 : 0; }
    for (const { q, l } of pinzas) q.rotation.y = l * 0.09 * Math.max(0, Math.sin(t * 1.7));
  };
  return todo;
}

// ================================================= CUERVO (karasu): silueta casi negra, pico grueso, ojos como puntos de luz
export function cuervo(alto = 2) {
  const g = new THREE.Group(), s = alto / 1.7, negro = 0x141a30, azul = 0x2a3c68, pico = 0x0d1020;
  const curva = (puntos, n = 20) => new THREE.CatmullRomCurve3(puntos.map(([x, y, z]) => V(x * s, y * s, z * s))).getPoints(n);
  const tronco = obra();
  const radios = [0.07, 0.22, 0.31, 0.27, 0.18, 0.13];
  tronco.tubo(curva([[-0.44, 0.67, 0], [-0.22, 0.74, 0], [0.02, 0.84, 0], [0.22, 0.98, 0], [0.34, 1.14, 0], [0.4, 1.27, 0]], 26), (t) => { const i = Math.min(4.999, t * 5), a = Math.floor(i); return (radios[a] + (radios[a + 1] - radios[a]) * (i - a)) * s; }, 18, (t) => mezcla(azul, negro, Math.sin(t * 3.14)));
  // cola: plumas largas y redondeadas
  for (const [z, largoP] of [[-0.16, 0.9], [-0.08, 0.98], [0, 1.04], [0.08, 0.98], [0.16, 0.9]]) tronco.bola(V((-0.34 - largoP) / 2 * s, (0.66 - Math.abs(z) * 0.1) * s, z * s), (largoP - 0.34) / 2 * s, 0.025 * s, 0.065 * s, (d) => mezcla(negro, azul, d.y), 14, 8);
  const cuerpo = new THREE.Group(); g.add(cuerpo); cuerpo.add(malla(tronco, matBrillo, 70));
  const cabeza = new THREE.Group(); cabeza.position.set(0.4 * s, 1.27 * s, 0); cuerpo.add(cabeza);
  const c = obra();
  c.bola(V(0.04 * s, 0.1 * s, 0), 0.2 * s, 0.19 * s, 0.17 * s, (d) => mezcla(0x0e1224, azul, paso(-0.4, 1, d.y)), 24, 16);
  c.tubo(curva([[0.17, 0.12, 0], [0.36, 0.11, 0], [0.49, 0.065, 0], [0.57, -0.005, 0]]), (t) => (0.088 * (1 - t * t) + 0.006) * s, 12, pico);
  c.tubo(curva([[0.17, 0.035, 0], [0.34, 0.025, 0], [0.47, 0.012, 0]], 12), (t) => (0.046 * (1 - t) + 0.005) * s, 10, pico);
  for (const k of [0, 1, 2]) c.tubo(curva([[-0.04 - k * 0.04, 0.25 - k * 0.035, 0], [-0.13 - k * 0.06, 0.27 - k * 0.06, 0.01], [-0.2 - k * 0.06, 0.25 - k * 0.08, 0.02]], 8), (t) => (0.03 * (1 - t) + 0.002) * s, 6, negro);
  cabeza.add(malla(c, matBrillo, 70));
  const halo = lienzo(64, 64, (x) => { const r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(0.3, 'rgba(255,236,150,.55)'); r.addColorStop(1, 'rgba(255,220,100,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); });
  const ojos = [];
  for (const l of [-1, 1]) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.036 * s, 12, 9), new THREE.MeshBasicMaterial({ color: 0xfffbe6, toneMapped: false })); ojo.position.set(0.15 * s, 0.15 * s, 0.14 * l * s); cabeza.add(ojo);
    const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); luz.position.set(0.165 * s, 0.15 * s, 0.17 * l * s); luz.scale.setScalar(0.2 * s); cabeza.add(luz); ojos.push(ojo, luz);
  }
  const alas = [];
  for (const l of [-1, 1]) {
    const a = obra();
    // ala plegada: una masa redondeada y tres plumas largas hacia la cola
    a.bola(V(-0.18 * s, -0.04 * s, 0.01 * l * s), 0.34 * s, 0.17 * s, 0.055 * s, (d) => mezcla(negro, azul, paso(-0.3, 1, d.y)), 22, 14);
    for (const [y, x1, y1] of [[0.03, -0.92, -0.2], [-0.06, -0.82, -0.28], [-0.13, -0.64, -0.32]]) a.tubo(curva([[-0.2, y, 0.02 * l], [(x1 - 0.2) / 2, (y + y1) / 2 + 0.03, -0.02 * l], [x1, y1, -0.1 * l]], 12), (t) => (0.065 * (1 - t) + 0.004) * s, 8, (t) => mezcla(negro, azul, t));
    const q = malla(a, matBrillo, 70); q.position.set(0.08 * s, 0.92 * s, 0.27 * l * s); cuerpo.add(q); alas.push({ q, l });
  }
  const pies = obra();
  for (const l of [-1, 1]) {
    pies.tubo(curva([[-0.06, 0.62, 0.11 * l], [0.04, 0.34, 0.13 * l], [0, 0.05, 0.14 * l]], 10), 0.032 * s, 9, 0x2a3048);
    for (const [x, z] of [[0.2, 0.09], [0.23, 0], [0.18, -0.08], [-0.14, 0]]) pies.tubo(curva([[0, 0.05, 0.14 * l], [x * 0.6, 0.04, 0.14 * l + z * 0.6], [x, 0.008, 0.14 * l + z]], 8), (t) => 0.024 * s * (1 - 0.7 * t), 7, 0x2a3048);
  }
  g.add(malla(pies));
  g.userData.animar = (t) => {
    const paso0 = Math.floor(t / 1.3), r = Math.abs(Math.sin(paso0 * 12.9898) * 43758.5453) % 1, u = Math.min(1, (t / 1.3 - paso0) * 5);      // la cabeza se mueve a golpes, como un pájaro
    const r0 = Math.abs(Math.sin((paso0 - 1) * 12.9898) * 43758.5453) % 1;
    cabeza.rotation.y = ((r0 - 0.5) + ((r - 0.5) - (r0 - 0.5)) * u) * 1.5;
    cabeza.rotation.z = (r > 0.7 ? 0.3 : r < 0.2 ? -0.22 : 0) * u;
    const salto = t % 7; cuerpo.position.y = salto < 0.35 ? Math.sin(salto / 0.35 * Math.PI) * 0.14 * s : Math.sin(t * 2) * 0.006 * s;
    const aleteo = t % 5.3; for (const { q, l } of alas) q.rotation.x = aleteo < 0.5 ? -l * Math.abs(Math.sin(aleteo * 18)) * 0.55 : 0;
    const parpadeo = (t % 3.7) < 0.11; for (const o of ojos) o.visible = !parpadeo;
  };
  return g;
}

// ================================================= HIERBA: ramillete con las briznas derechas; solo ALGUNAS de fuera se doblan
export function ramilleteAbierto(tam = 1.1, n = 46) {
  const o = obra();
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + azar(-0.3, 0.3), f = (i + 0.5) / n, dir = V(Math.cos(a), 0, Math.sin(a)), lat = V(-dir.z, 0, dir.x);
    const doblada = f > 0.55 && i % 3 === 0;
    const alto = tam * azar(0.75, 1.15) * (1.15 - 0.4 * f), abre = tam * (doblada ? 0.85 : 0.08 + 0.32 * f) * azar(0.8, 1.2), w = tam * azar(0.04, 0.062), pie = dir.clone().multiplyScalar(tam * 0.14 * f);
    const P = (t) => pie.clone().addScaledVector(dir, abre * (doblada ? t * (0.4 + 0.6 * t) : t * t * 0.6 + t * 0.4)).setY(doblada ? alto * (2.2 * t - 1.55 * t * t * t) : alto * t);
    const tono = azar();
    const color = (t) => mezcla(0xc07a20, 0xffbc3a, t * 1.5).lerp(C(0xffe07a), Math.max(0, t - 0.5) * (0.8 + tono));
    const N = doblada ? 7 : 3;
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, w0 = w * (1 - t0 * 0.8), w1 = k === N - 1 ? 0 : w * (1 - t1 * 0.8), A = color(t0), B = color(t1);
      const p = [P(t0).addScaledVector(lat, w0), P(t0).addScaledVector(lat, -w0), P(t1).addScaledVector(lat, -w1), P(t1).addScaledVector(lat, w1)];
      o.quad(...p, (q) => (q === p[0] || q === p[1] ? A : B));
    }
  }
  return malla(o, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x553a08 }));
}

export const triangulos = (obj) => { let n = 0; obj.traverse((m) => { if (m.isMesh) n += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.getAttribute('position').count / 3; }); return Math.round(n); };

// ayudas compartidas con cuervo.js y tesoros.js
export { obra, V, C, mezcla, paso, azar, lienzo, mancha, malla, matColor, enTabla, suave, conTextura, tornoTex, uvArriba };

// TESOROS DE VERANO: muda de cigarra en un poste, canica de ramune, chapa de botella y moneda de 5 yenes (dibujo propio,
// estilizado). Tres versiones de cada una, de sencilla a detallada. Origen en la base.
import * as THREE from 'three';
import { toCreasedNormals } from '../../public/lib/jsm/utils/BufferGeometryUtils.js';
import { obra, V, C, mezcla, paso, azar, lienzo, mancha, malla, matColor, enTabla, suave, conTextura, tornoTex, uvArriba } from '../escala/piezas.js';

const estandar = (extra) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...extra });

// mancha de luz que se desvanece en su mismo color (la compartida se va a negro y deja un cerco gris en los brillos)
const brillo = (x, cx, cy, r, rgb, alfa) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${alfa})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };

// ================================================= POSTE de madera
function poste(radio, alto, version) {
  const g = new THREE.Group();
  const veta = lienzo(256, 512, (x, W, H) => {
    x.fillStyle = '#8a6844'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.strokeStyle = i % 3 ? 'rgba(70,44,26,.4)' : 'rgba(196,160,112,.45)'; x.lineWidth = azar(1, 4); const cx = azar(0, W); x.beginPath(); x.moveTo(cx, 0); for (let y = 0; y <= H; y += 64) x.lineTo(cx + Math.sin(y * 0.02 + i) * 5, y); x.stroke(); }
    for (let i = 0; i < 4; i++) { const cx = azar(30, W - 30), cy = azar(40, H - 40); mancha(x, cx, cy, 22, '#3a2414', 0.9); x.strokeStyle = 'rgba(60,38,22,.7)'; x.beginPath(); x.ellipse(cx, cy, 8, 20, 0, 0, 7); x.stroke(); }
    for (let i = 0; i < 30; i++) mancha(x, azar(0, W), azar(H * 0.78, H), azar(12, 38), i % 2 ? '#4a6a2a' : '#6a8a34', 0.5);      // musgo abajo
  });
  veta.wrapS = THREE.RepeatWrapping;
  const lados = version === 1 ? 14 : 28;
  g.add(conTextura(tornoTex([[radio * 1.08, 0], [radio, alto * 0.12], [radio * 0.97, alto * 0.92], [radio * 0.95, alto]], lados), estandar({ map: veta, roughness: 0.85, emissive: 0xffffff, emissiveMap: veta, emissiveIntensity: 0.07 })));
  const anillos = lienzo(256, 256, (x) => { x.fillStyle = '#c09a68'; x.fillRect(0, 0, 256, 256); for (let r = 10; r < 128; r += azar(8, 15)) { x.strokeStyle = 'rgba(100,66,36,.65)'; x.lineWidth = azar(1.5, 4); x.beginPath(); x.ellipse(128 + azar(-3, 3), 128 + azar(-3, 3), r, r * 0.96, 0, 0, 7); x.stroke(); } x.strokeStyle = 'rgba(60,36,18,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(128, 128); x.lineTo(228, 164); x.stroke(); });
  const tapa = new THREE.CircleGeometry(radio * 0.95, lados).rotateX(-Math.PI / 2).translate(0, alto, 0);
  g.add(conTextura(tapa, estandar({ map: anillos, roughness: 0.8 })));
  return g;
}

// ================================================= MUDA DE CIGARRA (semitransparente, color miel, raja en la espalda)
// local: x = cabeza, y = espalda, z = costado
function muda(largo, version, radioPoste) {
  const g = new THREE.Group(), L = largo, v1 = version === 1, v3 = version === 3;
  const NL = v1 ? 14 : v3 ? 40 : 26, NA = v1 ? 10 : v3 ? 26 : 16;
  const miel = estandar({ vertexColors: true, roughness: 0.22, metalness: 0.08, transparent: true, opacity: v1 ? 0.95 : 0.84, emissive: 0x3a1c04 });
  const solido = estandar({ vertexColors: true, roughness: 0.3, emissive: 0x2a1204 });
  const concha = (filas, color, mat) => {
    const pos = [], col = [];
    const P = (i, k) => {
      const t = i / NL, [x, y, ry, rz] = enTabla(filas, t), a = k / NA * Math.PI * 2;
      const surco = !v1 && x < -0.04 ? 1 - 0.09 * Math.pow(Math.max(0, Math.sin(x * 58)), 6) * (v3 ? 1.4 : 1) : 1;      // segmentos de la tripa
      return V(x * L, (y + ry * Math.cos(a) * surco) * L, rz * Math.sin(a) * surco * L);
    };
    for (let i = 0; i < NL; i++) for (let k = 0; k < NA; k++) for (const [a, b] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) {
      const p = P(a, b), q = color(p.x / L, Math.cos(b / NA * Math.PI * 2)); pos.push(p.x, p.y, p.z); col.push(q.r, q.g, q.b);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(toCreasedNormals(geo, 70 * Math.PI / 180), mat); m.castShadow = true; return m;
  };
  const tinte = (x, a) => { let c = mezcla(0xb8701c, 0xe8b04a, Math.max(0, a) * 0.8 + paso(-0.4, 0.4, x) * 0.25); if (!v1 && x < -0.04 && Math.sin(x * 58) > 0.6) c = c.lerp(C(0x7a3c0c), 0.7); return c.lerp(C(0x8a4a10), Math.max(0, -a) * 0.5); };
  // tripa curvada, pecho jorobado y cabeza ancha
  g.add(concha([[-0.5, 0.13, 0.01, 0.01], [-0.44, 0.17, 0.09, 0.09], [-0.3, 0.23, 0.15, 0.16], [-0.14, 0.255, 0.16, 0.17], [0.02, 0.27, 0.17, 0.165], [0.14, 0.285, 0.18, 0.17], [0.26, 0.25, 0.14, 0.15], [0.36, 0.22, 0.1, 0.14], [0.44, 0.19, 0.07, 0.09], [0.48, 0.17, 0.015, 0.02]], tinte, miel));
  const o = obra(), alas = obra();
  const R = (x, y, z) => V(x * L, y * L, z * L);
  // la raja por donde salió la cigarra
  const raja = suave([[-0.03, 0.44, 0], [0.07, 0.447, 0], [0.16, 0.468, 0], [0.25, 0.4, 0], [0.31, 0.352, 0]], 14).map((p) => p.multiplyScalar(L));
  o.tubo(raja, (t) => L * 0.026 * Math.sin(Math.PI * (0.06 + 0.9 * t)), 6, 0x3a1804);
  if (!v1) for (const l of [-1, 1]) o.tubo(raja.map((p) => V(p.x, p.y - L * 0.004, p.z + l * L * 0.024)), (t) => L * 0.011 * Math.sin(Math.PI * (0.06 + 0.9 * t)), 5, 0xf8cc70);
  for (const l of [-1, 1]) {
    o.bola(R(0.37, 0.26, 0.135 * l), 0.072 * L, 0.066 * L, 0.062 * L, mezcla(0xc88830, 0xffe0a0, 0.35), v1 ? 8 : 14, v1 ? 6 : 10);      // ojos saltones
    if (!v1) o.bola(R(0.395, 0.29, 0.172 * l), 0.018 * L, 0.018 * L, 0.016 * L, 0xfff4d8, 6, 5);
    // antena
    o.tubo(suave([[0.45, 0.22, 0.05 * l], [0.55, 0.23, 0.11 * l], [0.62, 0.16, 0.17 * l]], 8).map((p) => p.multiplyScalar(L)), (t) => L * (0.012 - 0.008 * t), 5, 0x8a4a10);
    // muñones de alas
    alas.tubo(suave([[0.16, 0.34, 0.14 * l], [0.02, 0.25, 0.185 * l], [-0.14, 0.17, 0.165 * l]], 12).map((p) => p.multiplyScalar(L)), (t) => L * (0.052 * Math.sin(Math.PI * (0.18 + 0.76 * t)) + 0.006), v1 ? 5 : 9, (t) => mezcla(0xd89a38, 0x9a5814, t));
    if (v3) for (const k of [-1, 0, 1]) alas.tubo(suave([[0.14, 0.345 + k * 0.025, 0.19 * l], [0.0, 0.26 + k * 0.025, 0.238 * l], [-0.12, 0.18 + k * 0.015, 0.205 * l]], 10).map((p) => p.multiplyScalar(L)), L * 0.005, 4, 0x6a3408);
  }
  // patas: las delanteras gruesas y en gancho, agarradas al poste
  const suelo = (z) => (Math.sqrt(Math.max(0, radioPoste * radioPoste - z * L * z * L)) - radioPoste) / L;      // el poste es redondo
  const patas = [[[0.27, 0.15, 0.08], [0.46, 0.22, 0.25], [0.55, 0.09, 0.22], [0.64, 0, 0.2], true], [[0.08, 0.13, 0.1], [0.1, 0.2, 0.33], [-0.01, 0.07, 0.38], [-0.09, 0, 0.37], false], [[-0.08, 0.13, 0.09], [-0.2, 0.2, 0.29], [-0.38, 0.07, 0.34], [-0.5, 0, 0.32], false]];
  for (const l of [-1, 1]) for (const [a, b, c, d, delante] of patas) {
    const P = ([x, y, z]) => R(x, y, z * l), D = R(d[0], suelo(d[2]) + 0.012, d[2] * l), K = P(b), T = P(c);
    o.tubo([P(a), P(a).lerp(K, 0.5).add(R(0, 0.02, 0)), K], (t) => L * (delante ? 0.036 + 0.024 * Math.sin(Math.PI * t) : 0.026 - 0.006 * t), v1 ? 5 : 9, (t) => mezcla(0xc07820, 0xdc9a34, t));
    o.tubo([K, K.clone().lerp(T, 0.5).add(R(0, 0.015, 0)), T], (t) => L * (delante ? 0.034 - 0.012 * t : 0.019 - 0.005 * t), v1 ? 5 : 8, 0xa86018);
    o.tubo([T, T.clone().lerp(D, 0.6).add(R(0, 0.012, 0)), D], (t) => L * (0.017 - 0.008 * t), v1 ? 4 : 6, 0x8a4a10);
    for (const s of [-1, 1]) o.tubo([D, D.clone().add(R(0.028, 0.008, 0.016 * s)), D.clone().add(R(0.05, -0.018, 0.022 * s))], (t) => L * 0.008 * (1 - 0.8 * t), 4, 0x3a1c04);
    if (delante && !v1) for (const f of [0.25, 0.5, 0.75]) { const p = K.clone().lerp(T, f); o.tubo([p, p.clone().add(R(0.05 - f * 0.02, -0.015, 0))], (t) => L * 0.012 * (1 - t) + 0.001, 4, 0x5a2c08); }
  }
  if (v3) for (let i = 0; i < 70; i++) {      // pelillos
    const x = azar(-0.4, 0.3), a = azar(-2.2, 2.2), p = R(x, 0.25 + Math.cos(a) * 0.15, Math.sin(a) * 0.16);
    o.tubo([p, p.clone().add(R(azar(-0.03, 0), Math.cos(a) * 0.035, Math.sin(a) * 0.035))], L * 0.0028, 3, 0xe8b860);
  }
  if (v3) for (let i = 0; i < 16; i++) { const x = azar(-0.4, 0.2), a = azar(-1.4, 1.4); o.bola(R(x, 0.245 + Math.cos(a) * 0.153, Math.sin(a) * 0.162), 0.016 * L, 0.008 * L, 0.014 * L, 0x7a5428, 5, 4); }      // pegotes de tierra
  g.add(malla(o, solido), malla(alas, miel));
  return g;
}
export function cigarra(version = 2) {
  const g = new THREE.Group(), radio = 0.27, alto = 1.75, L = 0.68;
  g.add(poste(radio, alto, version));
  const m = muda(L, version, radio);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)));      // cabeza arriba, espalda hacia fuera
  m.position.set(0, 1.12, radio * 0.99); g.add(m);
  return g;
}

// ================================================= CANICA DE RAMUNE (cristal verdeazulado)
function cristal(radio, version) {
  const g = new THREE.Group(), v1 = version === 1;
  const bola = new THREE.Mesh(new THREE.SphereGeometry(radio, v1 ? 18 : 36, v1 ? 12 : 24), estandar({ color: 0x8ee8e0, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.5, emissive: 0x1a6a72, side: THREE.FrontSide, depthWrite: false }));
  bola.position.y = radio; bola.renderOrder = 2; g.add(bola);
  const brillos = lienzo(256, 256, (x) => {
    brillo(x, 128, 176, 78, '200,255,240', 0.75);      // la luz que atraviesa y se junta abajo
    brillo(x, 82, 74, 38, '255,255,255', 0.9);
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(82, 72, 22, 14, -0.7, 0, 7); x.fill(); x.beginPath(); x.arc(112, 52, 7, 0, 7); x.fill();
    x.strokeStyle = 'rgba(230,255,255,.8)'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 106, 0.25, 1.5); x.stroke();
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillos, transparent: true, depthWrite: false })); s.position.y = radio; s.scale.setScalar(radio * 2.05); s.renderOrder = 3;
  s.material.depthTest = true; s.center.set(0.5, 0.5);
  s.onBeforeRender = (r, e, camara) => { s.position.set(0, radio, 0); s.updateMatrixWorld(); const centro = V().setFromMatrixPosition(s.matrixWorld), hacia = camara.position.clone().sub(centro).normalize().multiplyScalar(radio * 1.02); s.modelViewMatrix.copy(camara.matrixWorldInverse).multiply(new THREE.Matrix4().copy(s.matrixWorld).setPosition(centro.add(hacia))); };
  g.add(s);
  if (!v1) {
    const o = obra();
    for (let i = 0; i < (version === 3 ? 12 : 8); i++) { const r = radio * azar(0.018, 0.055); o.bola(V(azar(-0.5, 0.5) * radio, radio + azar(-0.5, 0.45) * radio, azar(-0.5, 0.5) * radio), r, r, r, 0xeafffc, 12, 8); }
    g.add(new THREE.Mesh(o.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 })));
  }
  // charco de luz de color en el suelo
  const luz = lienzo(128, 128, (x) => { brillo(x, 64, 64, 62, '150,255,230', 0.45); brillo(x, 64, 64, 22, '255,255,255', 0.35); });
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(radio * 2.2, radio * 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: luz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  suelo.position.set(radio * 0.8, 0.006, -radio * 0.5); g.add(suelo);
  return g;
}
export function canica(version = 2) {
  const g = new THREE.Group();
  if (version < 3) { g.add(cristal(0.2, version)); return g; }
  // versión 3: la botella entera tumbada (cuello con sus dos pellizcos) y la canica que ha salido rodando
  const botella = new THREE.Group();
  const vidrio = estandar({ color: 0x9aeede, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.42, emissive: 0x16645a, depthWrite: false, side: THREE.FrontSide });
  const perfil = [[0.001, 0], [0.15, 0], [0.17, 0.03], [0.17, 0.56], [0.155, 0.63], [0.095, 0.71], [0.082, 0.75], [0.108, 0.8], [0.108, 0.85], [0.08, 0.9], [0.08, 0.98], [0.095, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const cuerpo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 32), vidrio); cuerpo.renderOrder = 1; botella.add(cuerpo);
  const papel = lienzo(512, 128, (x) => {
    x.fillStyle = '#f6f1e2'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#2a7cd0'; x.fillRect(0, 0, 512, 22); x.fillRect(0, 106, 512, 22);
    x.fillStyle = '#e23a2a'; x.font = '900 62px "Yu Gothic", Meiryo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const cx of [128, 384]) x.fillText('ラムネ', cx, 66);
  });
  botella.add(new THREE.Mesh(new THREE.CylinderGeometry(0.173, 0.173, 0.24, 32, 1, true).translate(0, 0.31, 0), estandar({ map: papel, roughness: 0.7, emissive: 0xffffff, emissiveMap: papel, emissiveIntensity: 0.1 })));
  botella.add(new THREE.Mesh(new THREE.CylinderGeometry(0.103, 0.103, 0.09, 24, 1, true).translate(0, 1.02, 0), estandar({ color: 0x2a8ad0, roughness: 0.35, emissive: 0x08243c })));
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.017, 8, 28).rotateX(Math.PI / 2).translate(0, 1.065, 0), estandar({ color: 0x3aa0e8, roughness: 0.35, emissive: 0x08243c })); botella.add(aro);
  const reflejo = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.174, 0.5, 8, 1, true, -0.5, 0.16).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })); botella.add(reflejo);
  botella.traverse((m) => { if (m.isMesh && m.material !== vidrio) m.castShadow = true; });
  botella.scale.setScalar(1.95); botella.rotation.z = Math.PI / 2; botella.position.set(0.9, 0.34, -0.08);   // media longitud del coche (4-dic)
  const girada = new THREE.Group(); girada.add(botella); girada.rotation.y = 0.18; g.add(girada);
  const c = cristal(0.13, 3); c.position.set(-1.6, 0, 0.15); g.add(c);
  return g;
}

// ================================================= CHAPA de botella (21 dientes)
// dibujos 2 y 3 de la chapa (propios): estrella de soda y pez de feria
function motivoChapa(x, dibujo) {
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  x.fillStyle = dibujo === 2 ? '#cfc6a4' : '#d8ccae'; x.fillRect(0, 0, 256, 256);
  if (dibujo === 2) {
    x.fillStyle = '#2f6a4a'; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.fill();
    x.fillStyle = '#e8dcb0'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 34 : 80; x[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 108 + Math.sin(a) * r); } x.closePath(); x.fill();
    x.strokeStyle = '#e8dcb0'; x.lineWidth = 5; for (const [cx, cy, r] of [[58, 96, 11], [200, 82, 8], [196, 140, 13], [66, 150, 7]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
    x.font = '900 52px "Yu Gothic", Meiryo, sans-serif'; x.strokeStyle = '#173a28'; x.lineWidth = 9; x.strokeText('ソーダ', 128, 196); x.fillStyle = '#f6efd4'; x.fillText('ソーダ', 128, 196);
  } else {
    x.fillStyle = '#2a5c8c'; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.fill();
    x.strokeStyle = 'rgba(220,236,236,.7)'; x.lineWidth = 5; for (const r of [46, 70]) { x.beginPath(); x.ellipse(128, 108, r, r * 0.62, 0, 0.3, 2.6); x.stroke(); x.beginPath(); x.ellipse(128, 108, r, r * 0.62, 0, 3.6, 5.8); x.stroke(); }
    x.fillStyle = '#e8622c'; x.beginPath(); x.ellipse(120, 104, 44, 27, -0.25, 0, 7); x.fill();
    x.beginPath(); x.moveTo(154, 96); x.quadraticCurveTo(212, 56, 204, 100); x.quadraticCurveTo(186, 104, 212, 134); x.quadraticCurveTo(176, 138, 152, 108); x.fill();
    x.beginPath(); x.moveTo(112, 128); x.quadraticCurveTo(122, 160, 146, 146); x.lineTo(136, 124); x.fill();
    x.fillStyle = '#f6efd4'; x.beginPath(); x.arc(96, 100, 9, 0, 7); x.fill(); x.fillStyle = '#10202c'; x.beginPath(); x.arc(94, 100, 4.5, 0, 7); x.fill();
    x.font = '900 46px "Yu Gothic", Meiryo, sans-serif'; x.strokeStyle = '#102c46'; x.lineWidth = 9; x.strokeText('サイダー', 128, 200); x.fillStyle = '#f6efd4'; x.fillText('サイダー', 128, 200);
  }
}
// óxido: sobre todo por el borde, para que el dibujo se siga leyendo
function oxidar(x) {
  for (let i = 0; i < 120; i++) { const a = azar(0, 6.3), d = i < 80 ? azar(86, 128) : azar(0, 84); mancha(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, i < 80 ? azar(8, 30) : azar(3, 14), i % 3 ? '#8a4a1c' : '#4a2408', azar(0.35, 0.85)); }
  for (let i = 0; i < 260; i++) { x.globalAlpha = azar(0.2, 0.7); x.fillStyle = i % 5 ? '#5a2c0c' : '#e8c080'; x.beginPath(); x.arc(azar(0, 256), azar(0, 256), azar(0.6, 2.4), 0, 7); x.fill(); }
  x.globalAlpha = 0.5; x.strokeStyle = '#e8dcc0'; x.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const cx = azar(50, 200), cy = azar(50, 200); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + azar(-40, 40), cy + azar(-16, 16)); x.stroke(); }
  x.globalAlpha = 1;
}
function dibujoChapa(version, dibujo = 1) {
  return lienzo(256, 256, (x) => {
    const oxido = version === 3;
    if (oxido && dibujo > 1) { motivoChapa(x, dibujo); oxidar(x); return; }
    x.fillStyle = oxido ? '#c8c0a8' : '#f4f0e4'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = oxido ? '#a04030' : '#e23a2a'; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.fill();
    x.fillStyle = oxido ? '#c8c0a8' : '#fff6e0'; x.beginPath(); x.arc(128, 92, 36, 0, 7); x.fill();      // sol
    x.save(); x.beginPath(); x.arc(128, 128, 108, 0, 7); x.clip();
    for (const [y, c] of [[150, '#2a74c8'], [174, '#5ab0e8'], [200, '#1c4e94']]) { x.fillStyle = oxido ? '#4a6272' : c; x.beginPath(); x.moveTo(0, y); for (let i = 0; i <= 256; i += 8) x.lineTo(i, y + Math.sin(i / 16) * 8); x.lineTo(256, 256); x.lineTo(0, 256); x.fill(); }
    x.restore();
    x.fillStyle = '#fff'; x.strokeStyle = '#6a1408'; x.lineWidth = 7; x.font = '900 54px "Yu Gothic", Meiryo, sans-serif'; x.textAlign = 'center'; x.strokeText('ラムネ', 128, 150); x.fillText('ラムネ', 128, 150);
    if (oxido) oxidar(x);
  });
}
export function chapa(version = 2, dibujo = 1) {      // dibujo (solo la oxidada): 1 sol y olas · 2 estrella de soda · 3 pez
  const g = new THREE.Group(), R = 0.23, H = 0.1, v1 = version === 1;
  const N = version === 1 ? 63 : 126, anillos = [[0.8, H], [0.9, H * 0.96], [0.955, H * 0.82], [0.99, H * 0.5], [1.06, H * 0.14], [1.09, 0]];
  const o = obra();
  const P = (i, k) => {
    const a = k / N * Math.PI * 2, [r, y] = anillos[i], diente = 1 + Math.max(0, i - 2) / 3 * 0.075 * Math.cos(a * 21);
    const abollon = version === 3 ? 1 - 0.17 * Math.max(0, Math.cos(a - 0.7)) ** 8 : 1;
    return V(Math.cos(a) * r * R * diente * abollon, y * (version === 3 ? 1 - 0.3 * Math.max(0, Math.cos(a - 0.7)) ** 6 : 1), Math.sin(a) * r * R * diente * abollon);
  };
  const metal = (p) => version === 3 ? mezcla(0xb8a890, 0x8a4a20, Math.sin(p.x * 60) * Math.sin(p.z * 47) + 0.4) : v1 ? C(0xd8402c) : mezcla(0xd8dce4, 0xe8483a, paso(H * 0.62, H * 0.85, p.y));
  for (let i = 0; i < anillos.length - 1; i++) for (let k = 0; k < N; k++) o.quad(P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), metal);
  g.add(malla(o, estandar({ vertexColors: true, roughness: version === 3 ? 0.6 : 0.26, metalness: 0.55, emissive: 0x2a2420 }), 50));
  const mapa = v1 ? null : dibujoChapa(version, dibujo);
  const tapa = new THREE.CircleGeometry(R * 0.8, v1 ? 32 : 48).rotateX(-Math.PI / 2).translate(0, H, 0);
  g.add(conTextura(tapa, estandar(v1 ? { color: 0xd8402c, roughness: 0.26, metalness: 0.45, emissive: 0x3a0c06 } : { map: mapa, roughness: version === 3 ? 0.55 : 0.24, metalness: 0.3, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.13 })));
  if (version === 3) { g.rotation.z = 0.05; g.rotation.y = -0.4; }
  const fuera = new THREE.Group(); fuera.add(g); g.position.y = 0.012; g.rotation.x = 0.28; g.position.y = R * 0.31;      // algo levantada para que se lea el dibujo
  return fuera;
}

// ================================================= MONEDA DE 5 YENES (dibujo propio: espiga, engranaje, agua)
function dibujoMoneda(relieve) {
  return lienzo(512, 512, (x) => {
    x.fillStyle = relieve ? '#606060' : '#d9a83c'; x.fillRect(0, 0, 512, 512);
    if (!relieve) { mancha(x, 180, 160, 240, '#ffe08a', 0.8); mancha(x, 380, 400, 220, '#9a6a1c', 0.6); }
    const tinta = relieve ? '#f0f0f0' : '#7a5014'; x.strokeStyle = tinta; x.fillStyle = tinta; x.lineCap = 'round';
    x.lineWidth = 7; x.beginPath(); x.arc(256, 256, 228, 0, 7); x.stroke();
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.lineWidth = 15; x.beginPath(); x.moveTo(256 + Math.cos(a) * 80, 256 + Math.sin(a) * 80); x.lineTo(256 + Math.cos(a) * 97, 256 + Math.sin(a) * 97); x.stroke(); }
    x.lineWidth = 7; x.beginPath(); x.arc(256, 256, 80, 0, 7); x.stroke();
    // espiga de arroz que sube por la izquierda y cuelga por arriba
    x.lineWidth = 8; x.beginPath(); x.moveTo(120, 410); x.bezierCurveTo(36, 250, 130, 60, 330, 74); x.stroke();
    for (let i = 0; i < 17; i++) {
      const t = 0.18 + i * 0.049, u = 1 - t, bx = u * u * u * 120 + 3 * u * u * t * 36 + 3 * u * t * t * 130 + t * t * t * 330, by = u * u * u * 410 + 3 * u * u * t * 250 + 3 * u * t * t * 60 + t * t * t * 74;
      const s = i % 2 ? 1 : -1; x.beginPath(); x.ellipse(bx + s * 18, by + (i > 11 ? 20 : 10), 9, 19, s * 0.5 + (i > 11 ? 0.2 : 0.5), 0, 7); x.fill();
    }
    x.lineWidth = 6; for (let k = 0; k < 4; k++) { const y = 366 + k * 17; for (const [a, b] of [[150 + k * 8, 190], [322, 362 - k * 8]]) { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke(); } }
    x.font = '900 84px "Yu Mincho", "MS Mincho", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('五', 256, 396); x.fillText('円', 410, 262);
  });
}
function discoMoneda(R, version) {
  const e = R * 0.16, h = R * 0.2, v1 = version === 1;
  const perfil = [[h, -e / 2], [h, e / 2], [h * 1.2, e * 0.62], [h * 1.32, e / 2], [R * 0.9, e / 2], [R * 0.93, e * 0.72], [R * 0.99, e * 0.66], [R, 0], [R * 0.99, -e * 0.66], [R * 0.93, -e * 0.72], [R * 0.9, -e / 2], [h * 1.32, -e / 2], [h * 1.2, -e * 0.62], [h, -e / 2]];
  let geo = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), v1 ? 28 : 56);
  geo = toCreasedNormals(geo, 40 * Math.PI / 180); uvArriba(geo, R);
  const mapa = v1 ? null : dibujoMoneda(false);
  return conTextura(geo, estandar(v1 ? { color: 0xffd060, roughness: 0.28, metalness: 0.25, emissive: 0x7a5810 } : { map: mapa, bumpMap: dibujoMoneda(true), bumpScale: 3, roughness: 0.3, metalness: 0.2, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.38 }));
}
// la de siempre con el dibujo, pero envejecida: bronce apagado, mugre en los huecos, cardenillo y el borde gastado
function discoAntiguo(R) {
  const base = discoMoneda(R, 3);
  const mapa = dibujoMoneda(false), c = mapa.image, x = c.getContext('2d');
  x.globalCompositeOperation = 'multiply'; x.fillStyle = '#dcc090'; x.fillRect(0, 0, 512, 512); x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 90; i++) mancha(x, azar(0, 512), azar(0, 512), azar(14, 60), i % 3 ? '#6a421a' : '#3a2410', azar(0.15, 0.42));
  for (let i = 0; i < 46; i++) { const a = azar(0, 6.3), d = i < 34 ? azar(180, 250) : azar(40, 180); mancha(x, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, azar(10, 40), i % 2 ? '#4e8a72' : '#7ab094', azar(0.4, 0.85)); }
  for (let i = 0; i < 700; i++) { x.globalAlpha = azar(0.2, 0.7); x.fillStyle = i % 4 ? '#2a1606' : '#e8c47c'; x.beginPath(); x.arc(azar(0, 512), azar(0, 512), azar(0.8, 3), 0, 7); x.fill(); }
  x.globalAlpha = 1; mapa.needsUpdate = true;
  base.material = estandar({ map: mapa, bumpMap: dibujoMoneda(true), bumpScale: 4, roughness: 0.5, metalness: 0.15, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.42 });
  return base;
}
export function moneda(version = 2) {
  const g = new THREE.Group(), R = 0.23;
  if (version === 'antigua') { const m = discoAntiguo(R); m.position.y = R * 0.34; m.rotation.x = 0.32; g.add(m); return g; }
  if (version === 1) { const m = discoMoneda(R, 1); m.position.y = R * 0.34; m.rotation.x = 0.32; g.add(m); return g; }
  // de pie sobre su canto; la 2 gira y destella como premio escondido
  const giro = new THREE.Group(); g.add(giro);
  const m = discoMoneda(R, version); m.rotation.x = Math.PI / 2; m.position.y = R; giro.add(m);
  if (version === 2) {
    const destello = lienzo(128, 128, (x) => { brillo(x, 64, 64, 30, '255,255,230', 1); x.fillStyle = '#fffbe0'; for (const a of [0, Math.PI / 2]) { x.save(); x.translate(64, 64); x.rotate(a); x.beginPath(); x.moveTo(-60, 0); x.quadraticCurveTo(0, -6, 60, 0); x.quadraticCurveTo(0, 6, -60, 0); x.fill(); x.restore(); } });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: destello, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(R * 0.6, R * 1.55, R * 0.3); g.add(s);
    g.userData.animar = (t) => { giro.rotation.y = t * 1.6; giro.position.y = 0.07 + Math.sin(t * 2.4) * 0.04; const k = Math.max(0, Math.sin(t * 2.1)) ** 12; s.scale.setScalar(0.001 + k * R * 1.7); };
    return g;
  }
  // versión 3: con cordón rojo anudado (el amuleto de la suerte)
  const o = obra(), rojo = (t) => mezcla(0xd8241c, 0xa01410, Math.sin(t * 60) * 0.5 + 0.5);
  const tubo = (puntos, r = 0.017) => o.tubo(suave(puntos, 40), r, 7, rojo);
  tubo([[0, R * 0.86, 0.035], [0, R * 1.5, 0.06], [0, R * 2.02, 0.02], [0, R * 2.14, -0.012], [0, R * 1.5, -0.055], [0, R * 0.86, -0.035], [0, R * 0.84, 0.035]]);
  for (const l of [-1, 1]) {
    tubo([[0, R * 2.14, 0], [l * 0.11, R * 2.48, 0.01], [l * 0.15, R * 2.18, 0.015], [0, R * 2.14, 0.005]]);
    tubo([[0, R * 2.14, -0.012], [l * 0.17, R * 2.0, -0.05], [l * 0.3, R * 0.95, -0.06], [l * 0.36, 0.016, 0.04]], 0.014);
  }
  o.bola(V(0, R * 2.14, 0), 0.036, 0.034, 0.034, 0xc01c16, 10, 8);
  g.add(malla(o, estandar({ vertexColors: true, roughness: 0.6, emissive: 0x3a0604 })));
  return g;
}

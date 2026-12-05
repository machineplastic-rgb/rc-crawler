// DETALLES DEL COCHE (5-dic, el autor): piezas bajas roja delante y detrás, brillo de chapa, espejos con reflejo y tulipas más realistas (según sus fotos: aro cromado,
// cristal estriado y brillo). No cambia el modelo ni las luces del juego: se añaden piezas finas encima, y por debajo se siguen encendiendo.
// Medidas en el marco de la carrocería (model.bodyGroup): x = lado, y = arriba, z = morro.
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';
import { crearBajos } from './bajos.js';
import { fundir } from './fundir.js';

const lienzo = (n, m, pintar) => { const c = document.createElement('canvas'); c.width = n; c.height = m; pintar(c.getContext('2d'), n, m); return c; };

// cielo y suelo en un cubo diminuto: es todo lo que «ven» espejos y cromados (no se vuelve a dibujar la escena, no pesa)
function entorno() {
  const lado = lienzo(64, 64, (g) => { const d = g.createLinearGradient(0, 0, 0, 64); [[0, '#2f86e8'], [0.42, '#bfe0ff'], [0.5, '#ffffff'], [0.52, '#a8824a'], [1, '#4a3a2c']].forEach(([p, c]) => d.addColorStop(p, c)); g.fillStyle = d; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[14, 24, 7], [22, 22, 9], [31, 25, 6], [50, 19, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  const plano = (c) => lienzo(64, 64, (g) => { g.fillStyle = c; g.fillRect(0, 0, 64, 64); });
  const t = new THREE.CubeTexture([lado, lado, plano('#2f86e8'), plano('#5a4630'), lado, lado]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

// cristal de faro redondo: estrías, aro, bombilla y un brillo en media luna
const cristalRedondo = () => new THREE.CanvasTexture(lienzo(256, 256, (g) => {
  g.beginPath(); g.arc(128, 128, 127, 0, 7); g.clip();
  for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(255,255,255,.30)'; g.fillRect(x, 0, 5, 256); g.fillStyle = 'rgba(10,30,55,.22)'; g.fillRect(x + 8, 0, 4, 256); }
  const d = g.createRadialGradient(128, 128, 60, 128, 128, 128); d.addColorStop(0, 'rgba(10,25,50,0)'); d.addColorStop(1, 'rgba(10,25,50,.6)'); g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; for (const r of [46, 112]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(255,248,215,.85)'; g.beginPath(); g.arc(128, 128, 20, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round'; g.lineWidth = 18; g.beginPath(); g.arc(128, 128, 88, 3.5, 4.5); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 88, 0.5, 0.95); g.stroke();
}));
// tulipa rectangular: estrías finas, borde en sombra y un destello en diagonal
const cristalRecto = (vertical) => new THREE.CanvasTexture(lienzo(128, 128, (g) => {
  for (let p = 6; p < 128; p += 18) { g.fillStyle = 'rgba(255,255,255,.34)'; if (vertical) g.fillRect(p, 0, 6, 128); else g.fillRect(0, p, 128, 6); g.fillStyle = 'rgba(25,0,0,.30)'; if (vertical) g.fillRect(p + 8, 0, 4, 128); else g.fillRect(0, p + 8, 128, 4); }
  g.strokeStyle = 'rgba(15,10,15,.55)'; g.lineWidth = 14; g.strokeRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(14, 14); g.lineTo(70, 14); g.lineTo(14, 70); g.fill();
}));

export function crearDetalles({ model }) {
  const body = model.bodyGroup, env = entorno();
  const poner = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; m.name = 'detalle'; body.add(m); return m; };

  const bajos = crearBajos({ model });      // antes del brillo, para que también les alcance

  // ---------- estribo trasero (bajo el parachoques, en el centro) en rojo
  {
    body.updateWorldMatrix(true, true);
    const inv = body.matrixWorld.clone().invert(), rojo = new THREE.Color(0xd8281c), v = new THREE.Vector3();
    body.traverse((o) => {
      const col = o.isMesh && o.material.name === 'plastico' && o.geometry.attributes.color;
      if (!col) return;
      const g = o.geometry, p = g.attributes.position, ix = g.index, m = inv.clone().multiply(o.matrixWorld), n = (ix ? ix.count : p.count) / 3;
      for (let i = 0; i < n; i++) {
        const k = [0, 1, 2].map((j) => (ix ? ix.getX(i * 3 + j) : i * 3 + j));
        if (!k.every((a) => { v.fromBufferAttribute(p, a).applyMatrix4(m); return Math.abs(v.x) < 0.118 && v.y > 0.1 && v.y < 0.315 && v.z < -1.438 && v.z > -1.6; })) continue;
        for (const a of k) col.setXYZ(a, rojo.r, rojo.g, rojo.b);
        col.needsUpdate = true;
      }
    });
  }

  // ---------- la misma pieza, delante: las pletinas y la barra baja bajo el parachoques (piezas sueltas que caben enteras en esa caja)
  body.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'plastico' || !o.geometry.attributes.color) return;
    const g = o.geometry, p = g.attributes.position, col = g.attributes.color, ix = g.index, m = body.matrixWorld.clone().invert().multiply(o.matrixWorld);
    const padre = Array.from({ length: p.count }, (_, i) => i), raiz = (i) => { while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i]; } return i; };
    const visto = new Map(), unir = (a, b) => { padre[raiz(a)] = raiz(b); };
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(2) + ',' + p.getY(i).toFixed(2) + ',' + p.getZ(i).toFixed(2); if (visto.has(k)) unir(i, visto.get(k)); else visto.set(k, i); }
    for (let t = 0, n = (ix ? ix.count : p.count) / 3; t < n; t++) { const k = [0, 1, 2].map((j) => (ix ? ix.getX(t * 3 + j) : t * 3 + j)); unir(k[1], k[0]); unir(k[2], k[0]); }
    const fuera = new Set(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (!(Math.abs(v.x) < 0.345 && v.y > 0.078 && v.y < 0.31 && v.z > 1.26 && v.z < 1.405)) fuera.add(raiz(i)); }
    const rojo = new THREE.Color(0xd8281c);
    for (let i = 0; i < p.count; i++) if (!fuera.has(raiz(i))) { col.setXYZ(i, rojo.r, rojo.g, rojo.b); col.needsUpdate = true; }
  });

  // ---------- brillo de la chapa (se puede quitar desde el menú): los mismos materiales, menos mates y reflejando el cielo y la tierra
  const BRILLO = {      // rugosidad, metal, fuerza del reflejo
    mostaza: [0.3, 0.12, 0.75], techo: [0.32, 0.05, 0.55], marco_parrilla: [0.32, 0.05, 0.55], llanta: [0.3, 0.25, 0.7],
    cromo: [0.18, 0.75, 1.1], acero: [0.3, 0.6, 0.9], oscuro: [0.45, 0.2, 0.5], negro: [0.5, 0.15, 0.4], plastico: [0.5, 0.1, 0.4],
    bajo_amarillo: [0.3, 0.2, 0.7], bajo_rojo: [0.3, 0.2, 0.7], bajo_plata: [0.2, 0.7, 1], rojo: [0.3, 0.1, 0.6], azul: [0.35, 0.1, 0.5], azul_noche: [0.35, 0.1, 0.5], naranja: [0.35, 0.1, 0.5], glass: [0.06, 0.1, 1.2],
  };
  const chapa = new Map();
  (model.root || body).traverse((o) => { const m = o.isMesh && o.name !== 'detalle' && o.material; if (m && BRILLO[m.name] && !chapa.has(m)) chapa.set(m, { r: m.roughness, mt: m.metalness }); });
  let brillo = localStorage.getItem('rc_brillo') !== 'no', luz = 1;
  function vestir() {
    for (const [m, antes] of chapa) {
      const [r, mt, f] = BRILLO[m.name];
      m.roughness = brillo ? r : antes.r; m.metalness = brillo ? mt : antes.mt; m.envMap = brillo ? env : null; m.envMapIntensity = f * luz; m.needsUpdate = true;
    }
  }
  // ---------- espejos: cristal liso y oscuro, sin reflejo (5-dic, el autor)
  const VIDRIO = 0x33414f, espejo = patchCurvature(new THREE.MeshBasicMaterial({ color: VIDRIO }));
  {
    const g = new THREE.PlaneGeometry(0.076, 0.18, 6, 10), p = g.attributes.position, nor = g.attributes.normal, n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { n.set(p.getX(i) * 5, p.getY(i) * 3.2 + 0.2, 1).normalize(); nor.setXYZ(i, n.x, n.y, n.z); }
    g.rotateY(Math.PI);      // mira hacia atrás
    for (const s of [-1, 1]) poner(g, espejo, s * 0.7025, 0.915, 0.1455);
  }

  // ---------- cromados y cristales
  const cromo = patchCurvature(new THREE.MeshPhongMaterial({ color: 0xdfe4ea, specular: 0xffffff, shininess: 70, envMap: env, combine: THREE.MixOperation, reflectivity: 0.6 }));
  const cristal = (map) => patchCurvature(new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }));
  const redondo = cristal(cristalRedondo()), horizontal = cristal(cristalRecto(false)), vertical = cristal(cristalRecto(true));

  // en pintura mate, los aros y marcos de las luces también van mates (sin reflejo ni destello)
  function vestirCromo() { cromo.color.set(brillo ? 0xdfe4ea : 0x9aa0a8); cromo.specular.set(brillo ? 0xffffff : 0x000000); cromo.reflectivity = brillo ? 0.6 * luz : 0; }
  vestir(); vestirCromo();

  // faro redondo: lente abombada y aro cromado
  function faro(x, y, z, r) {
    const g = new THREE.RingGeometry(0.0001, r, 28, 6), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i); p.setZ(i, r * 0.28 * (1 - (px * px + py * py) / (r * r))); uv.setXY(i, 0.5 + px / (2 * r), 0.5 + py / (2 * r)); }
    g.computeVertexNormals();
    poner(g, redondo, x, y, z + 0.003).renderOrder = 4;
    poner(new THREE.TorusGeometry(r + 0.005, 0.0095, 10, 32), cromo, x, y, z + 0.004);
  }
  // tulipa rectangular entre x0..x1, y0..y1; frente = 1 mira al morro, -1 hacia atrás
  function tulipa(x0, x1, y0, y1, z, frente, mat) {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0); if (frente < 0) g.rotateY(Math.PI);
    poner(g, mat, (x0 + x1) / 2, (y0 + y1) / 2, z + 0.004 * frente).renderOrder = 4;
  }
  // marco cromado alrededor, con las separaciones que se pidan (xs verticales, ys horizontales)
  function marco(x0, x1, y0, y1, z, xs = [], ys = [], t = 0.008) {
    const barra = (w, h, x, y) => poner(new THREE.BoxGeometry(w, h, 0.016), cromo, x, y, z);
    for (const y of [y0 - t / 2, y1 + t / 2]) barra(x1 - x0 + 2 * t, t, (x0 + x1) / 2, y);
    for (const x of [x0 - t / 2, x1 + t / 2]) barra(t, y1 - y0, x, (y0 + y1) / 2);
    for (const x of xs) barra(t * 0.8, y1 - y0, x, (y0 + y1) / 2);
    for (const y of ys) barra(x1 - x0, t * 0.8, (x0 + x1) / 2, y);
  }

  for (const s of [-1, 1]) {
    const lado = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    faro(s * 0.2635, 0.536, 1.318, 0.055);
    faro(s * 0.141, 0.478, 1.511, 0.067);
    // pilotos traseros: marcha atrás · freno · intermitente
    for (const [a, b] of [[0.378, 0.42], [0.428, 0.514], [0.522, 0.584]]) tulipa(...lado(a, b), 0.21, 0.285, -1.515, -1, horizontal);
    marco(...lado(0.376, 0.586), 0.208, 0.287, -1.515, [s * 0.424, s * 0.518]);
    // piloto redondo de la aleta trasera
    poner(new THREE.TorusGeometry(0.03, 0.006, 8, 24), cromo, s * 0.553, 0.365, -1.474);
    // posición e intermitente delanteros
    tulipa(...lado(0.492, 0.567), 0.482, 0.511, 1.256, 1, vertical); tulipa(...lado(0.492, 0.567), 0.515, 0.545, 1.256, 1, vertical);
    marco(...lado(0.49, 0.569), 0.48, 0.547, 1.254, [], [0.513], 0.007);
  }
  // las cuatro luces de la baca
  const antesBaca = body.children.length;
  for (const x of [-0.482, -0.16, 0.16, 0.482]) { tulipa(x - 0.062, x + 0.062, 1.588, 1.642, 0.078, 1, vertical); marco(x - 0.064, x + 0.064, 1.586, 1.644, 0.078, [], [], 0.007); }

  // todo lo añadido se junta por material; lo de la baca aparte, porque se quita y se pone
  const lucesBaca = fundir(body, body.children.slice(antesBaca));
  fundir(body, body.children.filter((o) => o.name === 'detalle' && !lucesBaca.includes(o)));

  return {
    lucesBaca,
    get brillo() { return brillo; },
    alternarBrillo() { brillo = !brillo; localStorage.setItem('rc_brillo', brillo ? 'si' : 'no'); vestir(); vestirCromo(); return brillo; },
    actualizar(noche) {      // de noche el cromo y los espejos no pueden brillar como a mediodía
      const k = 1 - 0.75 * Math.min(1, noche);
      espejo.color.set(VIDRIO).multiplyScalar(k); cromo.reflectivity = brillo ? 0.6 * k : 0; bajos.actualizar();
      luz = k; if (brillo) for (const m of chapa.keys()) m.envMapIntensity = BRILLO[m.name][2] * k;
    },
  };
}

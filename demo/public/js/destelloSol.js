// DESTELLO DE SOL (12-dic): sol con estrella y reflejos de lente, dibujado encima de la imagen con 6 cuadros. Se apaga cuando algo lo tapa.
// const d = crearDestelloSol({ renderer });  d.dibujar(camara, direccionDelSol, fuerza 0-1, [objetos que tapan])
import * as THREE from 'three';

export function crearDestelloSol({ renderer }) {
  const tex = (pintar) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); pintar(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const disco = (g, paradas, r = 128) => { const d = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [p, a] of paradas) d.addColorStop(p, `rgba(255,255,255,${a})`); g.fillStyle = d; g.fillRect(-128, -128, 256, 256); };
  const sol = tex((g) => disco(g, [[0, 1], [0.1, 0.95], [0.2, 0.35], [1, 0]]));
  const estrella = tex((g) => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 6 + 0.2); g.scale(1, i % 2 ? 0.012 : 0.022); disco(g, [[0, i % 2 ? 0.6 : 0.95], [1, 0]]); g.restore(); } });
  const redondel = tex((g) => disco(g, [[0, 0.25], [0.7, 0.4], [0.86, 0.75], [1, 0]], 120));
  const escena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), plano = new THREE.PlaneGeometry(1, 1);
  const pieza = (map, color, tam, k, op) => { const m = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false })); escena.add(m); return { m, tam, k, op }; };
  const piezas = [pieza(sol, 0xffe6b0, 0.48, 1, 1), pieza(estrella, 0xffd9a0, 0.95, 1, 0.6), pieza(redondel, 0xff9a5a, 0.16, 0.45, 0.35), pieza(redondel, 0x8fd0ff, 0.09, 0.15, 0.4), pieza(redondel, 0xffc070, 0.26, -0.35, 0.28), pieza(redondel, 0x9affc8, 0.12, -0.7, 0.3)];
  const p = new THREE.Vector3(), rayo = new THREE.Raycaster(), dir = new THREE.Vector3(); let visible = 0, tapado = false, n = 0;
  function dibujar(camara, haciaSol, fuerza, tapan = []) {
    dir.copy(haciaSol).normalize(); p.copy(camara.position).addScaledVector(dir, 60).project(camara);
    const dentro = p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25;
    if (dentro && fuerza > 0 && n++ % 4 === 0) { rayo.set(camara.position, dir); rayo.camera = camara; tapado = typeof tapan === 'function' ? tapan(camara.position, dir) : rayo.intersectObjects(tapan, true).some((h) => h.object.isMesh && h.object.visible); }
    const meta = dentro && !tapado ? (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x), Math.abs(p.y)), 0.85, 1.25)) : 0;
    visible += (meta - visible) * 0.18;
    if (fuerza <= 0 || visible < 0.01) return;
    const a = camara.aspect;
    for (const q of piezas) { q.m.position.set(p.x * q.k, p.y * q.k, 0); q.m.scale.set(q.tam / a, q.tam, 1); q.m.material.opacity = q.op * visible * fuerza; }
    const antes = renderer.autoClear; renderer.autoClear = false; renderer.render(escena, cam); renderer.autoClear = antes;
  }
  return { dibujar, get visible() { return visible; } };
}

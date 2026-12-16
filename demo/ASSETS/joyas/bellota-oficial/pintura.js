// Pintura de la bellota oficial (tecnica Tiza y oxido) y su linea de boceto.
import * as THREE from 'three';

export const CLARO = '#b06c34', MEDIO = '#7c4a24', OSCURO = '#45291a';
let s = 57; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
function lienzo(W, H, pinta) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; pinta(c.getContext('2d'), W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// mancha grande de contorno irregular; se repite a los lados para que no haya costura
function mancha(x, W, cx, cy, rx, ry, color) {
  const N = 12, p = Array.from({ length: N }, (_, i) => { const g = i / N * Math.PI * 2, k = r(1.2, .75); return [cx + Math.cos(g) * rx * k, cy + Math.sin(g) * ry * k]; });
  x.fillStyle = color;
  for (const d of [-W, 0, W]) { x.beginPath(); x.moveTo((p[N - 1][0] + p[0][0]) / 2 + d, (p[N - 1][1] + p[0][1]) / 2);
    p.forEach(([a, b], i) => { const [c, e] = p[(i + 1) % N]; x.quadraticCurveTo(a + d, b, (a + c) / 2 + d, (b + e) / 2); }); x.fill(); }
}
// grano muy fino: agujeritos, borde que se deshace y opacidad desigual (como las manchas del helecho)
function ruido(c, semilla) {
  const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; const y = b.getContext('2d');
  y.filter = 'blur(' + Math.round(c.width / 46) + 'px)'; y.drawImage(c, 0, 0);
  const x = c.getContext('2d'), img = y.getImageData(0, 0, c.width, c.height), d = img.data;
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + semilla) * 43758.5453; return v - Math.floor(v); };
  const suave = (px, py) => { const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, a = u * u * (3 - 2 * u), k = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - k) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * k; };
  for (let p = 3; p < d.length; p += 4) {
    if (!d[p]) continue;
    const px = (p >> 2) % c.width, py = Math.floor((p >> 2) / c.width), a = d[p] / 255;
    const grano = suave(px / 1.5, py / 2) * .78 + suave(px / 9, py / 13) * .22;
    d[p] = grano < .29 + (1 - a) * .55 ? 0 : 255 * (.6 + .4 * suave(px / 110 + 9, py / 160));
  }
  x.putImageData(img, 0, 0);
}
// color base + manchas [x, y, medio ancho, medio alto] en fraccion del lienzo
// trazo de tiza: grano fino y opacidad desigual
function lapiz(c, semilla) {
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + semilla) * 43758.5453; return v - Math.floor(v); };
  const suave = (px, py) => { const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, a = u * u * (3 - 2 * u), k = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - k) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * k; };
  for (let p = 3; p < d.length; p += 4) {
    if (!d[p]) continue;
    const px = (p >> 2) % c.width, py = Math.floor((p >> 2) / c.width);
    d[p] = suave(px / 1.6, py / 2.2) < .34 ? 0 : d[p] * (.45 + .5 * suave(px / 26, py / 34));
  }
  x.putImageData(img, 0, 0);
}
// rayas cortas y afiladas [x, y, largo x, largo y, grosor] (x e y en fraccion del lienzo; largos y grosor en puntos de 1024)
function tiza(x, W, H, rayas, semilla) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const y = c.getContext('2d');
  for (const [cx, cy, dx, dy, g, color = '#f6ecd6'] of rayas) {
    y.fillStyle = color;
    const mx = cx * W, my = cy * H, l = Math.hypot(dx, dy), nx = -dy / l * g, ny = dx / l * g;
    y.beginPath(); y.moveTo(mx - dx / 2, my - dy / 2); y.quadraticCurveTo(mx + nx * 2, my + ny * 2, mx + dx / 2, my + dy / 2); y.quadraticCurveTo(mx, my, mx - dx / 2, my - dy / 2); y.fill();
  }
  lapiz(c, semilla); x.drawImage(c, 0, 0);
}
// escamas sueltas en rojo, como las del sombrero: medias lunas en grupitos [x, y del grupo]
function escamas(t, grupos, semilla) {
  const x = t.image.getContext('2d'), W = t.image.width, H = t.image.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const y = c.getContext('2d'); y.lineCap = 'round';
  s = semilla;
  for (const [gx, gy, azul] of grupos) {
    // dos arriba y tres debajo, al tresbolillo; alguna falta para que no sea una trama
    for (const [dx, dy] of [[-.5, 0], [.5, 0], [-1, 1], [0, 1], [1, 1]]) {
      if (r() < .15) continue;
      const cx = gx * W + dx * 72 + r(8, -8), cy = gy * H + dy * 82 + r(9, -9), rx = 31 * r(1.15, .85), ry = 56 * r(1.15, .85);
      y.strokeStyle = azul ? (r() > .45 ? '#5b93d6' : '#3f6da8') : (r() > .45 ? '#e0553a' : '#c2402f');
      const pts = Array.from({ length: 13 }, (_, i) => { const g = .15 + i / 12 * (Math.PI - .3); return [cx + Math.cos(g) * rx, cy + Math.sin(g) * ry]; });
      for (let i = 0; i < 12; i++) { y.lineWidth = 6 + 14 * Math.sin(Math.PI * (i + .5) / 12); y.beginPath(); y.moveTo(...pts[i]); y.lineTo(...pts[i + 1]); y.stroke(); }
    }
  }
  lapiz(c, semilla); x.drawImage(c, 0, 0); t.needsUpdate = true;
  return t;
}
function conManchas(base, color, manchas, semilla, lado = 1024, rayas = [], azules = []) {
  return lienzo(lado, lado, (x, W, H) => {
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    const capa = document.createElement('canvas'); capa.width = W; capa.height = H;
    for (const [cx, cy, rx, ry] of manchas) mancha(capa.getContext('2d'), W, cx * W, cy * H, rx * W, ry * H, color);
    ruido(capa, semilla); x.drawImage(capa, 0, 0);
    // azul como en las tablas: alguna mancha pequeña con grano, y encima los trazos
    const azul = document.createElement('canvas'); azul.width = W; azul.height = H;
    for (const [cx, cy, rx, ry] of azules) mancha(azul.getContext('2d'), W, cx * W, cy * H, rx * W, ry * H, '#4f7fb8');
    ruido(azul, semilla + 71); x.globalAlpha = .85; x.drawImage(azul, 0, 0); x.globalAlpha = 1;
    tiza(x, W, H, rayas, semilla + 40);
  });
}
const viste = (m, t) => { m.material = m.material.clone(); m.material.map = t; if (m.material.emissiveMap) m.material.emissiveMap = t; };

// linea de boceto por fuera: se recoloca cada vez que se dibuja, para ir siempre junto a la silueta mires por donde mires
let tintaUnica = null;      // un solo material para todas las lineas
function tinta(c) {
  if (!tintaUnica) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tintaUnica = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }); }
  return tintaUnica;
}
export function contorno(bellota, mallas) {
  const perfiles = mallas.map((m) => { const p = m.geometry.attributes.position, a = new Map();
    for (let i = 0; i < p.count; i++) { const y = +(p.getY(i) + m.position.y).toFixed(3); a.set(y, Math.max(a.get(y) || 0, Math.hypot(p.getX(i), p.getZ(i)))); }
    return [...a].sort((u, v) => u[0] - v[0]); });
  const en = (f, y) => { if (y < f[0][0] || y > f[f.length - 1][0]) return 0; let j = 1; while (j < f.length - 1 && f[j][0] < y) j++; const [y0, r0] = f[j - 1], [y1, r1] = f[j]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); };
  const abajo = Math.min(...perfiles.map((f) => f[0][0])), arriba = Math.max(...perfiles.map((f) => f[f.length - 1][0])), alto = arriba - abajo;
  const borde = (y) => { let suma = 0; for (let k = -3; k <= 3; k++) suma += Math.max(...perfiles.map((f) => en(f, Math.min(arriba, Math.max(abajo, y + k * alto * .02))))); return suma / 7; };
  const ancho = 2 * Math.max(...perfiles.flat().map((q) => q[1]));
  const c = document.createElement('canvas'); c.width = 512; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#14110a'; x.fillRect(0, 0, 512, 16); lapiz(c, 97);
  const N = 32, ojo = new THREE.Vector3(), lado = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0);
  // [lado, desde, hasta (0 = punta, 1 = arriba), separacion]
  const TRAZOS = [[1, .06, .5, .045], [1, .6, .92, .062], [-1, .22, .78, .052]], V = (N + 1) * 2;
  const pos = new Float32Array(TRAZOS.length * V * 3), uv = [], idx = [];
  TRAZOS.forEach((_, k) => {
    for (let fila = 0; fila < 2; fila++) for (let i = 0; i <= N; i++) uv.push(i / N, 1 - fila);
    for (let i = 0; i < N; i++) { const a = k * V + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, abajo + alto / 2, 0), alto * 1.5);
  const linea = new THREE.Mesh(g, tinta(c)); linea.name = 'contorno';
  linea.onBeforeRender = (_r, _e, camara) => {
    linea.parent.worldToLocal(ojo.setFromMatrixPosition(camara.matrixWorld));
    const p = g.attributes.position;
    TRAZOS.forEach(([signo, desde, hasta, sep], k) => {
      for (let i = 0; i <= N; i++) {
        const t = i / N, y = abajo + alto * (desde + (hasta - desde) * t);
        lado.set(ojo.x, ojo.y - y, ojo.z).crossVectors(eje, lado).normalize().multiplyScalar(signo);
        const R = borde(y) + ancho * sep, g2 = ancho * .0085 * Math.pow(Math.sin(Math.PI * (.04 + .92 * t)), .6);
        p.setXYZ(k * V + i, lado.x * (R - g2), y, lado.z * (R - g2)); p.setXYZ(k * V + i + N + 1, lado.x * (R + g2), y, lado.z * (R + g2));
      }
    });
    p.needsUpdate = true;
  };
  bellota.add(linea);
}

export function pintaBellota(bellota) {
  s = 57;
  const [fruto, copa, rabo] = bellota.children;
  viste(fruto, conManchas('#c48028', '#8e421e', [[.12, .66, .29, .46], [.63, .36, .3, .42]], 3, 1024,
    [[.08, .34, 14, 150, 9], [.11, .39, 8, 80, 6], [.33, .56, -12, 120, 8], [.56, .28, 10, 130, 9], [.59, .34, 6, 60, 5], [.82, .5, -14, 140, 8],
     [.17, .62, -10, 130, 9, '#5b93d6'], [.2, .68, 6, 70, 6, '#3f6da8'], [.5, .7, 12, 120, 8, '#5b93d6'], [.72, .3, -8, 110, 8, '#3f6da8'], [.94, .66, 10, 100, 7, '#5b93d6'],
     [.05, .5, 26, 330, 11], [.085, .42, 16, 170, 7], [.27, .46, 24, 300, 10], [.45, .52, 22, 280, 10], [.485, .46, 14, 140, 6], [.66, .48, 26, 320, 11], [.7, .57, 14, 150, 7], [.87, .5, 24, 290, 10]],
    [[.3, .42, .09, .16], [.74, .68, .08, .13]]));
  viste(copa, escamas(conManchas('#a57a42', '#765228', [[.2, .32, .28, .36], [.69, .64, .31, .38]], 11, 1024,
    [[.06, .5, 80, 26, 9], [.1, .57, 46, 16, 6], [.36, .36, 74, -18, 8], [.6, .56, 84, 20, 9], [.86, .4, 66, -22, 8],
     [.14, .68, 90, 24, 8, '#5b93d6'], [.46, .48, 76, -14, 8, '#3f6da8'], [.52, .53, 40, -6, 5, '#5b93d6'], [.78, .7, 80, 18, 8, '#5b93d6']],
    [[.42, .34, .09, .13], [.92, .62, .08, .12]]), [[.05, .3], [.3, .5], [.55, .26], [.78, .48], [.17, .52, true], [.67, .42, true], [.92, .3, true], [.18, .28], [.42, .3, true], [.68, .66], [.9, .62], [.05, .66, true], [.42, .68], [.57, .5], [.3, .72, true], [.07, .09], [.21, .13, true], [.35, .07], [.49, .14], [.63, .08, true], [.77, .13], [.91, .09, true], [.13, .24, true], [.44, .25], [.72, .25, true]], 131));
  // el rabito: mismo tratamiento; como no traia coordenadas de dibujo, se le calculan envolviendolo por alto y ancho
  const tallo = conManchas('#8e5424', '#b57632', [[.25, .62, .46, .4], [.75, .34, .46, .36]], 23, 256);
  rabo.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone(), p = g.attributes.position; g.computeBoundingBox();
    const b = g.boundingBox, ancho = (b.max.x - b.min.x) + (b.max.z - b.min.z), alto = b.max.y - b.min.y;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [(p.getX(i) - b.min.x + p.getZ(i) - b.min.z) / ancho, (p.getY(i) - b.min.y) / alto]).flat(), 2));
    g.deleteAttribute('color'); o.geometry = g;
    o.material = fruto.material.clone(); o.material.map = o.material.emissiveMap = tallo; o.material.emissiveIntensity = .17;
  });
  // el piquito de abajo: lo que mas dice «bellota»
  fruto.geometry.computeBoundingBox();
  const c = fruto.geometry.boundingBox, w = c.max.x - c.min.x;

  // sombrero mas recogido: abraza el fruto y sube en cupula, sin el vuelo de plato
  fruto.geometry.computeBoundingBox();
  const cf = fruto.geometry.boundingBox, R = (cf.max.x - cf.min.x) / 2 / .97, T = (cf.max.y - cf.min.y) / .891;
  copa.geometry = new THREE.LatheGeometry([[.92, .735], [1.02, .728], [1.075, .765], [1.09, .84], [1.05, .93], [.93, 1.015], [.71, 1.085], [.4, 1.128], [0, 1.14]].map(([a, b]) => new THREE.Vector2(a * R, cf.min.y + b * T)), 28);
  return bellota;
}

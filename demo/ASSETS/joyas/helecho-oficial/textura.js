// HELECHO OFICIAL (16-dic): dibujo de las hojas. Copia congelada.
import * as THREE from 'three';

let s = 41; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
// por pintura: [verde de la hoja, verde de la mancha]
const TONOS = [['#8bb437', '#bdcc48'], ['#5c8c2e', '#8bb437'], ['#8bb437', '#bdcc48'], ['#5c8c2e', '#8bb437']];
const SOMBRA = '#416c29', TALLO = '#cece6c';
// manchas por pintura: [t del centro, x del centro, alto en t, ancho] (x y ancho en fraccion del lienzo)
const MANCHAS = [[[.69, .59, .55, .92]], [[.55, .36, .53, .98]], [[.53, .66, .60, .90]], [[.75, .42, .43, .96], [.33, .66, .33, .70]]];

// grano muy fino: agujeros por dentro, borde que se deshace en motas y opacidad desigual
function ruido(c, semilla) {
  const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; const y = b.getContext('2d');
  y.filter = 'blur(20px)'; y.drawImage(c, 0, 0);      // el borde se abre: ahi el grano ira desapareciendo poco a poco
  const x = c.getContext('2d'), img = y.getImageData(0, 0, c.width, c.height), d = img.data;
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + semilla) * 43758.5453; return v - Math.floor(v); };
  const suave = (px, py) => { const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  for (let p = 3; p < d.length; p += 4) {
    if (!d[p]) continue;
    const px = (p >> 2) % c.width, py = Math.floor((p >> 2) / c.width), a = d[p] / 255;
    const grano = suave(px / 1.6, py / 2.2) * .7 + suave(px / 7, py / 10) * .3;
    d[p] = grano < .36 + (1 - a) * .5 ? 0 : 255 * (.55 + .4 * suave(px / 55 + 9, py / 80));
  }
  x.putImageData(img, 0, 0);
}

// contorno de las hojas deshecho con grano (todo o nada, porque el juego recorta por transparencia)
function borde(c, semilla) {
  const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; const y = b.getContext('2d');
  y.filter = 'blur(2px)'; y.drawImage(c, 0, 0);
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height), d = img.data, a = y.getImageData(0, 0, c.width, c.height).data;
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + semilla) * 43758.5453; return v - Math.floor(v); };
  const suave = (px, py) => { const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - k) + h(i + 1, j) * k) * (1 - l) + (h(i, j + 1) * (1 - k) + h(i + 1, j + 1) * k) * l; };
  for (let p = 3; p < d.length; p += 4) {
    if (!d[p]) continue;
    const px = (p >> 2) % c.width, py = Math.floor((p >> 2) / c.width);
    if (a[p] / 255 < Math.min(.9, .56 + (suave(px / 1.3, py / 1.3) * .8 + suave(px / 5, py / 5) * .2 - .5) * .9)) d[p] = 0;
  }
  x.putImageData(img, 0, 0);
}

// trazo de lapiz: grano fino y opacidad desigual
function lapiz(c, semilla) {
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + semilla) * 43758.5453; return v - Math.floor(v); };
  const suave = (px, py) => { const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  for (let p = 3; p < d.length; p += 4) {
    if (!d[p]) continue;
    const px = (p >> 2) % c.width, py = Math.floor((p >> 2) / c.width);
    d[p] = suave(px / 1.6, py / 2.2) < .36 ? 0 : d[p] * (.4 + .5 * suave(px / 26, py / 34));
  }
  x.putImageData(img, 0, 0);
}

export function texturaBase() {
  const W = 512, H = 1024;
  const atlas = document.createElement('canvas'); atlas.width = W * 4; atlas.height = H; const A = atlas.getContext('2d');
  TONOS.forEach(([verde, claro], v) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const cx = W / 2, Y = (t) => H * (0.955 - 0.93 * t);
    s = 41 + v * 97;
    // una hojita: lengua ancha de punta redonda, con un poco de curva hacia la punta de la rama
    const cantos = [];
    const hojita = (x0, y0, ang, largo, ancho) => {
      const dx = Math.cos(ang), dy = -Math.sin(ang), N = 18, lados = [[], []];
      for (let i = 0; i <= N; i++) {
        const a = i / N, medio = ancho / 2 * (a < .2 ? 1.12 - .6 * a : 1 - .45 * ((a - .2) / .8) ** 1.6) * (a < .82 ? 1 : Math.sqrt(Math.max(0, 1 - ((a - .82) / .18) ** 2)));
        const comba = largo * .09 * a * a * (dx < 0 ? -1 : 1);
        const px = x0 + dx * largo * a + dy * comba, py = y0 + dy * largo * a - Math.abs(dx) * comba * Math.sign(dx) * dx;
        lados[0].push([px - dy * medio, py + dx * medio]); lados[1].push([px + dy * medio, py - dx * medio]);
      }
      cantos.push([lados[0].slice(), lados[1].slice()]);
      x.beginPath(); [...lados[0], ...lados[1].reverse()].forEach(([p, q], i) => (i ? x.lineTo(p, q) : x.moveTo(p, q))); x.fill();
    };
    x.fillStyle = verde;
    const n = 10;
    for (let i = 0; i < n; i++) {
      const t = .09 + .76 * i / (n - 1), forma = Math.sin(Math.PI * (.2 + .68 * (i / (n - 1))));
      const largo = W * (.18 + .33 * forma) * r(1.05, .93), ancho = H * .062 * (.68 + .32 * forma);
      for (const lado of [-1, 1]) {
        const ang = lado > 0 ? .52 + r(.07, -.07) : Math.PI - .52 + r(.07, -.07);
        // la hojita nace por detras del tallo, asi no queda hueco en la union
        const METE = 34;
        hojita(cx - Math.cos(ang) * METE, Y(t + (lado > 0 ? .022 : 0)) + Math.sin(ang) * METE, ang, largo + METE, ancho);
      }
    }
    // nervio ancho de hoja bajo el tallo, que une todas las hojitas
    x.beginPath(); x.moveTo(cx - 46, Y(.06)); x.lineTo(cx - 17, Y(.9)); x.lineTo(cx + 17, Y(.9)); x.lineTo(cx + 46, Y(.06)); x.fill();
    hojita(cx, Y(.86), Math.PI / 2, H * .125, W * .1);

    // manchas lisas: contorno grande e irregular, sin cerdas; solo pintan encima de la hoja
    x.save(); x.globalCompositeOperation = 'source-atop';
    const mancha = (color, t, px, alto, ancho, y = x) => {
      const N = 14, pts = Array.from({ length: N }, (_, i) => { const g = i / N * Math.PI * 2, k = r(1.22, .72); return [px * W + Math.cos(g) * ancho * W / 2 * k, Y(t) + Math.sin(g) * alto * H / 2 * k]; });
      y.fillStyle = color; y.beginPath(); pts.forEach(([p, q], i) => { const [p2, q2] = pts[(i + 1) % N]; if (!i) y.moveTo((pts[N - 1][0] + p) / 2, (pts[N - 1][1] + q) / 2); y.quadraticCurveTo(p, q, (p + p2) / 2, (q + q2) / 2); }); y.fill();
    };
    mancha(SOMBRA, .05, .5, .36, .9);      // la base de la rama, en sombra
    // las manchas claras van en un lienzo aparte para poder granularlas
    const capa = document.createElement('canvas'); capa.width = W; capa.height = H;
    MANCHAS[v].forEach((m) => mancha(claro, ...m, capa.getContext('2d')));
    ruido(capa, v * 17 + 3); x.drawImage(capa, 0, 0);
    x.restore();

    // tallo claro
    // trazos a lapiz azules junto a algun canto, como en las tablas (solo sobre la hoja)
    const hoja = x, capaAzul = document.createElement('canvas'); capaAzul.width = W; capaAzul.height = H;
    { const x = capaAzul.getContext('2d'); x.lineCap = 'round'; s = 1303 + v * 211;
    const trazo = (pts, grosor) => { for (let i = 0; i + 1 < pts.length; i++) { x.lineWidth = grosor * (.25 + .75 * Math.sin(Math.PI * (i + .5) / (pts.length - 1))); x.beginPath(); x.moveTo(...pts[i]); x.lineTo(...pts[i + 1]); x.stroke(); } };
    for (const h of cantos) {
      if (r() > .3) continue;
      const l = r() > .5 ? 0 : 1, otro = h[1 - l], a = r(7, 3) | 0, b = r(17, 12) | 0, mete = r(.2, .08);
      const linea = h[l].slice(a, b).map(([p, q], i) => [p + (otro[a + i][0] - p) * mete, q + (otro[a + i][1] - q) * mete]);
      x.strokeStyle = r() > .38 ? (r() > .4 ? '#5b93d6' : '#3f6da8') : (r() > .5 ? '#b0432f' : '#8e3a30'); trazo(linea, r(11, 8));
      if (r() > .6) trazo(linea.slice(2, -1).map(([p, q], i) => [p + (otro[a + i + 2][0] - p) * .22, q + (otro[a + i + 2][1] - q) * .22]), 6);
    }
    }
    lapiz(capaAzul, v * 41 + 7);
    hoja.save(); hoja.globalCompositeOperation = 'source-atop'; hoja.drawImage(capaAzul, 0, 0); hoja.restore();

    // tiza: pocas rayitas blancas cortas y afiladas, alguna doble, y algun punto; con grano y opacidad
    const capaTiza = document.createElement('canvas'); capaTiza.width = W; capaTiza.height = H;
    { const y = capaTiza.getContext('2d'); y.fillStyle = '#fbfaf0'; s = 2111 + v * 137;
      const raya = (p, q, gr) => { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l * gr, ny = dx / l * gr;
        y.beginPath(); y.moveTo(...p); y.lineTo(mx + nx, my + ny); y.lineTo(...q); y.lineTo(mx - nx, my - ny); y.fill(); };
      for (let i = 0, m = 4 + (r(3) | 0); i < m; i++) {
        const [un, otro] = cantos[r(cantos.length - 2) | 0], a0 = r(9, 4) | 0, a1 = a0 + (r(7, 4) | 0), k = r(.65, .3);
        const punto = (n, d = 0) => [un[n][0] + (otro[n][0] - un[n][0]) * (k + d), un[n][1] + (otro[n][1] - un[n][1]) * (k + d)];
        raya(punto(a0), punto(a1), r(5.5, 4));
        if (r() > .55) raya(punto(a0 + 1, .2), punto(a1 - 1, .2), 3.2);
        if (i === 0) { const [p, q] = punto(Math.min(18, a1 + 2)); y.beginPath(); y.arc(p, q, 5, 0, 7); y.fill(); }
      }
    }
    lapiz(capaTiza, v * 53 + 19);
    x.save(); x.globalCompositeOperation = 'source-atop'; x.drawImage(capaTiza, 0, 0); x.restore();

    // tallo degradado: tronco oscuro abajo, claro hacia la punta
    const tronco = x.createLinearGradient(0, Y(0), 0, Y(.78));
    tronco.addColorStop(0, '#3f3016'); tronco.addColorStop(.35, '#77672b'); tronco.addColorStop(1, TALLO);
    x.strokeStyle = tronco; x.lineCap = 'round';
    for (let i = 0; i < 9; i++) { x.lineWidth = 21 - i * 1.8; x.beginPath(); x.moveTo(cx, Y(i / 10 - (i ? 0 : .05))); x.lineTo(cx, Y((i + 1) / 10)); x.stroke(); }

    // arcos de boceto POR FUERA de algunas puntas: siguen el contorno de la hojita dejando un hueco, sin tocarla
    const capaArco = document.createElement('canvas'); capaArco.width = W; capaArco.height = H;
    { const y = capaArco.getContext('2d'); y.strokeStyle = '#4a3f1d'; y.lineCap = 'round'; s = 3301 + v * 173;
      cantos.forEach((h, n) => {
        if ((n + v * 5) % 19 !== 1) return;
        const medio = (i) => [(h[0][i][0] + h[1][i][0]) / 2, (h[0][i][1] + h[1][i][1]) / 2];
        const fuera = (p, i, hueco) => { const m = medio(i), dx = p[0] - m[0], dy = p[1] - m[1], l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * hueco, p[1] + dy / l * hueco]; };
        const l = r() > .5 ? 0 : 1, hueco = r(22, 16), vuelta = r() > .5;
        // una sola curva redonda que abraza la punta, abombada hacia fuera
        const P0 = fuera(h[l][12], 14, hueco), P1 = fuera(h[l][16], 14, hueco * 2.1), P2 = fuera(h[l][18], 14, hueco * 2.1), P3 = fuera(h[1 - l][vuelta ? 14 : 17], 14, hueco * 1.3);
        const pts = Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t; return [0, 1].map((k) => u * u * u * P0[k] + 3 * u * u * t * P1[k] + 3 * u * t * t * P2[k] + t * t * t * P3[k]); });
        if (pts.some(([p, q]) => p < 5 || p > W - 5 || q < 5 || q > H - 5)) return;
        for (let i = 0; i + 1 < pts.length; i++) { y.lineWidth = 2 + 3 * Math.sin(Math.PI * (i + .5) / (pts.length - 1)); y.beginPath(); y.moveTo(...pts[i]); y.lineTo(...pts[i + 1]); y.stroke(); }
      });
    }
    x.drawImage(capaArco, 0, 0);
    A.drawImage(c, v * W, 0);
  });
  // color oscuro para las líneas de debajo, escondido en el arranque del tallo (una esquina se vería: la lámina la enseña)
  A.fillStyle = '#14110a'; A.fillRect(250, 990, 12, 24);
  const t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}


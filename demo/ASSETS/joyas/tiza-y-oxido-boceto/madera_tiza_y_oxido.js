// PRUEBA (no está en el juego): madera pintada POR CÓDIGO sobre las tablas que ya existen.
// Cada tabla conserva SU color; de él salen 4 tonos. La hoja de vetas se dibuja en un canvas (gris) y el shader la tiñe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILAS = 8, ANCHO = 2048, ALTO = 128, METROS = 3;      // 8 tablas distintas; cada tira = 3 m de largo

function hoja() {
  const cv = document.createElement('canvas'); cv.width = ANCHO; cv.height = ALTO * FILAS;
  const g = cv.getContext('2d');
  let s = 7; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
  const gris = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  g.fillStyle = gris(128); g.fillRect(0, 0, ANCHO, ALTO * FILAS);
  for (let f = 0; f < FILAS; f++) {
    g.save(); g.beginPath(); g.rect(0, f * ALTO, ANCHO, ALTO); g.clip();
    const y0 = f * ALTO, tres = (fn) => { for (const d of [-ANCHO, 0, ANCHO]) { g.save(); g.translate(d, y0); fn(); g.restore(); } };
    // manchas largas de borde quebrado: los 4 tonos
    const mancha = (v, a, largo, alto) => {
      const x = r(ANCHO), y = r(ALTO), pts = [], n = 9;
      for (let i = 0; i <= n; i++) pts.push([x + largo * (i / n - 0.5), y - alto * Math.sin(Math.PI * i / n) * r(1, 0.35) + r(5, -5)]);
      for (let i = n; i >= 0; i--) pts.push([x + largo * (i / n - 0.5), y + alto * Math.sin(Math.PI * i / n) * r(1, 0.35) + r(5, -5)]);
      tres(() => { g.fillStyle = gris(v, a); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.fill(); });
    };
    for (let i = 0; i < 3; i++) mancha(166, 1, r(2600, 1400), r(90, 44));
    for (let i = 0; i < 2; i++) mancha(88, 1, r(2000, 1100), r(80, 40));
    // veta: líneas finas, onduladas y flojas, más gruesas en el centro que en las puntas
    for (let i = 0; i < 3; i++) {
      const x = r(ANCHO), y = r(ALTO - 14, 14), largo = r(1900, 900), v = r() < 0.72 ? 84 : 176, a = r(0.75, 0.55), grueso = r(11, 7), fase = r(6.3), amp = r(3.5, 0.8), cae = r(9, -9);
      tres(() => {
        g.strokeStyle = gris(v, a); g.lineCap = 'round';
        for (let k = 0; k < 16; k++) {
          const t0 = k / 16, t1 = (k + 1) / 16, p = (t) => [x + largo * t, y + Math.sin(fase + t * 5) * amp + cae * t];
          g.lineWidth = Math.max(0.6, grueso * Math.sin(Math.PI * (t0 + t1) / 2));
          g.beginPath(); g.moveTo(...p(t0)); g.lineTo(...p(t1)); g.stroke();
        }
      });
    }
    // grietas finas y quebradas, con un labio claro debajo
    for (let i = 0; i < 4; i++) {
      let x = r(ANCHO), y = r(ALTO - 22, 22); const pts = [[x, y]], n = 4 + Math.floor(r(6));
      for (let k = 0; k < n; k++) { x += r(30, 10); y += r(7, -7); pts.push([x, y]); }
      tres(() => {
        for (const [dy, v, a, gr] of [[3.2, 172, 0.8, 2.4], [0, 30, 0.95, 3]]) for (let k = 1; k < pts.length; k++) {
          g.strokeStyle = gris(v, a); g.lineWidth = Math.max(1, gr * Math.sin(Math.PI * (k - 0.5) / (pts.length - 1)));
          g.beginPath(); g.moveTo(pts[k - 1][0], pts[k - 1][1] + dy); g.lineTo(pts[k][0], pts[k][1] + dy); g.stroke();
        }
      });
    }
    // motas de pincel seco
    for (let i = 0; i < 7; i++) { const x = r(ANCHO), y = r(ALTO), w = r(150, 60), h = r(22, 10), v = r() < 0.6 ? 92 : 168; tres(() => { g.fillStyle = gris(v, 0.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - h * 0.4); g.lineTo(x + w * 0.7, y + h); g.fill(); }); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

// GARABATOS de el autor: cada fila de la hoja es lo dibujado en una tabla (en metros: x a lo largo, y de canto a canto).
// Rojo del canvas = azul en la tabla; verde del canvas = rojo apagado.
const HOJAS_G = 14;
const MOTIVOS = [
  { dx: -.55, l: [['a', .95, [-.30,.02, -.25,.02]], ['a', 1, [-.15,-.07, -.15,.06, -.02,.0, .08,-.075, .11,-.03, .27,-.035]], ['a', .8, [.38,-.02, .47,-.04]]] },
  { dx: -.85, l: [['a', 1, [-.14,.01, -.03,-.055]], ['a', .85, [.01,.07, .09,.005]], ['a', .75, [.44,.03, .445,.085]]] },
  { dx: .25, l: [['a', .9, [-.30,.05, -.20,.0]], ['a', 1, [-.22,.075, -.06,.02, .02,.0]], ['r', 1, [.48,-.02, .54,-.065]], ['r', .9, [.55,.0, .58,.035, .62,.02, .66,.0]]] },
  { dx: -.1, l: [['a', 1, [-.55,-.03, -.56,.05, -.51,.075, -.38,.03, -.34,.05, -.27,.025, -.18,.035, -.05,.01, .10,.03, .32,.01, .56,-.035]]] },
  { dx: -.35, l: [['r', 1, [-.38,.0, -.24,-.01, -.18,-.04, -.13,.0, .02,.0, .14,.0, .19,.015]], ['r', .8, [.31,-.01, .30,.06]]] },
  { dx: -.9, l: [['a', 1, [-.20,-.04, -.14,.05]], ['a', .9, [-.02,-.075, .03,.025]], ['a', .8, [.11,-.01, .26,.045]]] },
  { dx: -.6, l: [['r', 1, [-.30,.08, -.20,-.085, -.05,.035, .02,.04, .12,-.005]], ['r', .85, [.45,-.02, .52,.02, .63,.015]]] },
  { dx: -.45, l: [['a', 1, [-.34,-.01, -.30,.05, -.24,.055, -.17,-.01, -.10,.02, .05,.0, .33,-.055]]] },
  { dx: .55, l: [['r', 1, [-.45,.055, -.18,.02, .10,-.01, .45,-.035]]] },
  { dx: .7, l: [['r', 1, [-.14,-.03, -.04,.045]], ['r', .9, [.02,-.05, .11,.025]]] },
  { dx: .05, l: [['a', 1, [-.10,.05, -.06,-.06, .03,.02, .09,-.02]], ['a', .8, [.22,.0, .34,-.012]]] },
  { dx: -.75, l: [['r', 1, [-.25,.02, -.10,.035, -.02,-.02, .08,.012, .30,.0]]] },
];

function garabatos() {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128 * HOJAS_G;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  let s = 23; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
  MOTIVOS.forEach((mo, f) => {
    g.save(); g.beginPath(); g.rect(0, f * 128, 2048, 128); g.clip();
    g.setTransform(2048 / 3.2, 0, 0, 128 / .36, 1024, f * 128 + 64);
    const dx = mo.dx + r(.15, -.15);
    for (const [color, fuerza, p] of mo.l) {
      const v = Math.round(255 * fuerza);
      g.strokeStyle = color === 'a' ? 'rgb(' + v + ',0,0)' : 'rgb(0,' + v + ',0)';
      for (let i = 2; i < p.length; i += 2) {      // cada tramo con un grosor algo distinto, como a mano
        g.lineWidth = r(.010, .007);
        g.beginPath(); g.moveTo(p[i - 2] + dx, p[i - 1]); g.lineTo(p[i] + dx + r(.006, -.006), p[i + 1] + r(.006, -.006)); g.stroke();
      }
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

let GARABATOS = null;
let VETAS = null;
export function materialPintado(base, { rayado = 0, garabato = 1, acento = 0, veladura = 0, cal = 0 } = {}) {
  GARABATOS ||= garabatos();
  VETAS ||= hoja();
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVetas = { value: VETAS }; sh.uniforms.uRayado = { value: rayado }; sh.uniforms.uAcento = { value: acento }; sh.uniforms.uVeladura = { value: veladura }; sh.uniforms.uCal = { value: cal }; sh.uniforms.uTinteCal = { value: new THREE.Color(0xf1e8d6) }; sh.uniforms.uGarabatos = { value: GARABATOS }; sh.uniforms.uGarabato = { value: garabato };
    sh.uniforms.uBlanco = { value: new THREE.Color(0x5b93d6) }; sh.uniforms.uRojo = { value: new THREE.Color(0x9c382c) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLoc; attribute vec3 aMed; attribute vec3 aCara; attribute float aSem; attribute vec2 aDos; varying vec2 vDos; varying vec3 vLoc; varying vec3 vMed; varying vec3 vCara; varying float vSem;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = aLoc; vMed = aMed; vCara = aCara; vSem = aSem; vDos = aDos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uVetas; uniform float uRayado; uniform float uAcento; uniform float uVeladura; uniform float uCal; uniform vec3 uTinteCal; uniform sampler2D uGarabatos; uniform float uGarabato; uniform vec3 uBlanco; uniform vec3 uRojo; varying vec3 vLoc; varying vec3 vMed; varying vec3 vCara; varying float vSem; varying vec2 vDos;
float h1(float n){ return fract(sin(n*91.7)*43758.5453); }
float segd(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa,ba)/dot(ba,ba), 0., 1.)); }
float ru(float x){ float i=floor(x); return mix(h1(i),h1(i+1.),smoothstep(0.,1.,fract(x))); }
float trazo(float d, float a, float id){
  d += (ru(a*9. + id) - .5)*.009 + (ru(a*41. + id) - .5)*.0025;
  float aa = fwidth(d);
  float presion = .75 + .25*ru(a*17. + id*3.);
  float grano = .5 + .5*smoothstep(.28, .68, ru(a*110. + id*5.)*.6 + ru(a*37. + d*700.)*.4);   // grano de lapiz sobre papel
  float opaco = .5 + .5*h1(id*2.3 + 1.);                                                     // cada linea, su opacidad
  d += (ru(a*140. + id) - .5)*.003;
  return (1. - smoothstep(.004, .004 + aa*1.3, abs(d))) * presion * grano * opaco;
}
// una esquina: e1 = distancia al canto largo, e2 = distancia a la punta
float esquina(float e1, float e2, float id){
  float l1 = .3 + .65*h1(id+1.), l2 = .12 + .22*h1(id+2.), caida = (h1(id+9.) - .5)*.09;
  float t = trazo(e1 - .024 - caida*e2, e2, id) * step(e2, l1);
  t = max(t, trazo(e1 - .050 + caida*e2*1.6, e2, id+7.) * step(.012, e2) * step(e2, l1*.66));
  t = max(t, trazo(e2 - .016 - caida*e1, e1, id+13.) * step(e1, l2));
  t = max(t, trazo(e2 - .040 + caida*e1*2., e1, id+19.) * step(e1, l2*.6) * step(.5, h1(id+4.)));
  return t;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 base = diffuseColor.rgb * vec3(1.12, 1.10, 0.90);
  bool testa = abs(vCara.x) > 0.7, plana = abs(vCara.z) > 0.6;
  float an = plana ? vLoc.y / (2.*vMed.y) + .5 : vLoc.z / (2.*vMed.z) + .5;
  float fila = floor(h1(vSem) * ${FILAS}.);
  vec2 uv = vec2(vLoc.x / ${METROS}. + h1(vSem + 3.), (fila + clamp(an, .03, .97)) / ${FILAS}.);
  float g = texture2D(uVetas, uv).r;
  if (testa) g = .5;                            // corte liso
  vec3 osc = base * vec3(.70,.63,.60), claro = base * vec3(1.28,1.25,1.15);      // dos tonos: base y oscuro (el claro solo en el filo)
  vec3 c = mix(osc, base, smoothstep(.40, .44, g));
  if (uVeladura > 0.) {                                   // el marron oscuro, con opacidad desigual y grano
    float mancha = 1. - smoothstep(.40, .44, g);
    float a = vLoc.x + vSem*7., b = vLoc.y + vLoc.z;
    float nube = smoothstep(.22, .78, ru(a*2.6 + b*3.)*.55 + ru(a*7.5 - b*13.)*.45);                 // zonas mas y menos cargadas
    float motas = ru(a*34. + ru(b*55.)*3.)*.5 + ru(b*120. + ru(a*23.)*4.)*.5;                        // grano de pincel seco
    float op = clamp(.15 + .95*nube + (smoothstep(.3, .7, motas) - .5)*.9, 0., 1.);
    c = mix(c, mix(base, osc*.94, op), mancha * uVeladura);
  }
  if (uAcento > 0. && base.r > .035 && h1(vSem*3.3 + 7.) > .45) {      // acento de color en el segundo tono de algunas tablas
    float mancha = 1. - smoothstep(.40, .44, g);
    vec3 tinte = h1(vSem*9.1 + 2.) > .5 ? uBlanco : uRojo;
    float nube = smoothstep(.15, .85, ru(vLoc.x*3.2 + vSem*11.)*.6 + ru(vLoc.x*9. + vLoc.y*14.)*.4);      // opacidad desigual
    float grano = .55 + .45*smoothstep(.3, .7, ru(vLoc.x*70. + vLoc.y*230.)*.5 + ru(vLoc.x*31. - vLoc.y*410. + vSem)*.5);
    c = mix(c, tinte * mix(.75, 1., nube), mancha * (.18 + .5*nube) * grano * uAcento);
  }
  vec3 hondo = osc;                                               // grietas y sombras con el mismo tono oscuro
  c = mix(hondo, c, smoothstep(.17, .33, g));                      // grietas
  if (!testa) {
    float borde = min(vDos.x, vDos.y);
    float ancho = .011 + .022 * ru(vLoc.x * 9. + vSem * 5.) * step(.3, ru(vLoc.x * 2.3 + vSem));
    c = mix(c, claro * 1.12, 1. - smoothstep(ancho * .7, ancho, borde));           // filo claro, roto
    float mo = step(.74, ru(vLoc.x * 5.3 + vSem * 9.));                     // desconchones bajo el filo
    c = mix(c, osc, mo * step(ancho, borde) * (1. - smoothstep(ancho + .012, ancho + .016, borde)));
    if (plana) {                                  // raja que entra desde algunas puntas
      float e = vMed.x - abs(vLoc.x), lado = sign(vLoc.x), largo = .14 + .3 * h1(vSem + lado);
      float yc = (h1(vSem + 7. * lado) - .5) * vMed.y * 1.1 + (ru(vLoc.x * 26. + vSem) - .5) * .026;
      float gr = .0075 * clamp(1. - e / largo, 0., 1.);
      if (h1(vSem * 2. + lado) > .55) c = mix(c, hondo, (1. - smoothstep(gr * .6, gr + .0015, abs(vLoc.y - yc))) * (1. - step(largo, e)));
    } else {
      c *= .9;
      c = mix(c, hondo, 1. - smoothstep(.006, .016, vDos.y));                // sombra al pie del canto
    }
  }
  if (base.r > .035) {                                   // no en la base oscura de debajo
    float sx = sign(vLoc.x), e2 = vMed.x - abs(vLoc.x);
    float e1, id;
    if (testa) { e1 = vMed.z - abs(vLoc.z); e2 = vMed.y - abs(vLoc.y); id = vSem*5.1 + sign(vLoc.y)*1.7 + sign(vLoc.z)*3.3; }
    else if (plana) { e1 = min(vDos.x, vDos.y); id = vSem*3.7 + sx*1.3 + sign(vLoc.y)*2.9; }
    else { e1 = min(vDos.x, vDos.y); id = vSem*4.3 + sx*2.1 + sign(vLoc.z)*1.9; }
    float tabla = step(.35, h1(vSem*1.9));                // no todas las tablas
    float aqui = tabla * step(.34, h1(id));               // ni todas sus esquinas
    vec3 tinta = h1(id+5.) > .45 ? uBlanco : uRojo;
    float t = esquina(e1, e2, id) * aqui;
    if (plana && uRayado > 0.) {                          // rayado corto en diagonal, como a lapiz
      float tam = .07 + .08*h1(id+6.);
      float dentro = step(e2*.8 + e1*1.3, tam) * step(.5, h1(id+8.)) * aqui;
      float p = (e2 + e1*.9)/.021, raya = (abs(fract(p) - .5) - .5) * .021;
      t = max(t, trazo(raya, e1*3., id + floor(p)) * dentro);
    }
    c = mix(c, tinta, t);
    if (plana && uGarabato > 0. && h1(vSem*4.9 + 2.) > .6) {      // solo en algunas tablas                        // garabatos por encima; las filas sin dibujo dejan la tabla limpia
      float x = vLoc.x * (h1(vSem*6.3) > .5 ? 1. : -1.);
      float fila = floor(h1(vSem*2.7 + 5.) * ${HOJAS_G}.);
      vec3 gb = texture2D(uGarabatos, vec2(x/3.2 + .5, (fila + clamp(h1(vSem*8.1) > .5 ? an : 1. - an, .02, .98)) / ${HOJAS_G}.)).rgb;
      float grano = (.5 + .5*smoothstep(.28, .68, ru(vLoc.x*110. + vSem*5.)*.6 + ru(vLoc.x*37. + vLoc.y*700.)*.4)) * (.75 + .25*ru(vLoc.x*17. + vSem*3.)) * (.5 + .5*h1(vSem*5.7 + 1.));   // grano y opacidad, como en las esquinas
      c = mix(c, uBlanco, clamp(gb.r*1.1, 0., 1.) * grano * .85);
      c = mix(c, uRojo, clamp(gb.g*1.2, 0., 1.) * grano * .9);
    }
  }
  if (uCal > 0. && plana && base.r > .035 && h1(vSem*5.3 + 4.) < .7) {   // lineas blancas cortas y expresivas: con grano, sin transparencia
    float x0 = (h1(vSem*4.4 + 2.) - .5)*vMed.x*1.3, y0 = (h1(vSem*6.6 + 5.) - .5)*vMed.y*.8;
    vec2 q = vec2(vLoc.x, vLoc.y);
    vec2 tiembla = (vec2(ru(q.x*55. + vSem), ru(q.y*190. + vSem*3.)) - .5)*.008 + (vec2(ru(q.y*420. + q.x*90.), ru(q.x*310. - q.y*130.)) - .5)*.0038;
    vec2 p = q - vec2(x0, y0) + tiembla;
    int n = 1 + int(floor(h1(vSem*2.3 + 8.)*3.999));       // de una a cuatro
    float ang = (h1(vSem*9.7) - .5)*1.3;                   // direccion del gesto en esta tabla
    float d = 1e3;
    for (int i = 0; i < 4; i++) {
      if (i >= n) break;
      float k = float(i), id = vSem*3.1 + k*1.77;
      float a = ang + (h1(id + 1.) - .5)*.7;
      float largo = .040 + .055*h1(id + 2.);               // medio largo
      vec2 dir = vec2(cos(a), sin(a)*.55);
      vec2 centro = vec2((k - float(n - 1)*.5)*.055 + (h1(id + 3.) - .5)*.05, (k - float(n - 1)*.5)*.022 + (h1(id + 4.) - .5)*.03);
      vec2 ini = centro - dir*largo, fin = centro + dir*largo;
      float t = clamp(dot(p - ini, fin - ini)/dot(fin - ini, fin - ini), 0., 1.);
      float grueso = mix(.0064, .0022, t) * (.75 + .5*h1(id + 5.));   // apoya fuerte y sale en punta
      d = min(d, segd(p, ini, fin) - grueso);
    }
    float xp = x0 - sign(x0 + .001)*(.35 + .45*h1(vSem*1.9)), yp = (h1(vSem*7.3) - .5)*vMed.y;
    if (h1(vSem*6.1 + 3.) > .55) d = min(d, length(q - vec2(xp, yp) + tiembla) - (.006 + .005*h1(vSem*3.1)));   // a veces, un punto
    float aa = fwidth(d);
    float tinta = 1. - smoothstep(-aa, aa, d);
    float grano = step(.24, ru(q.x*170. + ru(q.y*120.)*6.)*.5 + ru(q.y*330. + ru(q.x*90.)*5.)*.5);       // huecos: ruido, no opacidad
    c = mix(c, vec3(1.), tinta * grano * uCal);
  }
  diffuseColor.rgb = c;
}`);
  };
  m.customProgramCacheKey = () => 'madera-final';
  return m;
}

// ejes principales de un grupo de puntos (matriz de covarianza 3x3, rotaciones de Jacobi)
function ejes(pts) {
  const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const p of pts) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += d[i] * d[j]; }
  for (let it = 0; it < 30; it++) {
    let p = 0, q = 1; if (Math.abs(A[0][2]) > Math.abs(A[p][q])) q = 2; if (Math.abs(A[1][2]) > Math.abs(A[p][q])) { p = 1; q = 2; }
    if (Math.abs(A[p][q]) < 1e-12) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), co = Math.cos(th), si = Math.sin(th);
    for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = co * a - si * b; A[k][q] = si * a + co * b; }
    for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = co * a - si * b; A[q][k] = si * a + co * b; }
    for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = co * a - si * b; V[k][q] = si * a + co * b; }
  }
  const o = [0, 1, 2].sort((i, j) => A[j][j] - A[i][i]).map((i) => new THREE.Vector3(V[0][i], V[1][i], V[2][i]));
  return o;                       // [largo, ancho, grueso]
}

// tabla de cantos irregulares dentro de la caja original: tiras a lo largo, con un par de muescas
function mellada(med, sem) {
  let s = Math.floor(sem * 9973) + 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const [hl, hw, ht] = med, n = Math.max(3, Math.round(hl * 2 / 0.3)), est = [];
  for (let i = 0; i <= n; i++) { const punta = i === 0 || i === n; est.push([-hl + 2 * hl * i / n + (punta ? 0 : (r() - 0.5) * 0.1), hw - r() * 0.02, -hw + r() * 0.02]); }
  for (let k = 0; k < 2; k++) {
    const i = 1 + Math.floor(r() * (n - 1)), x = est[i][0], lado = r() < 0.5 ? 1 : 2;
    const base = est[i], a = [x - 0.02 - r() * 0.045, base[1], base[2]], b = [x + 0.02 + r() * 0.045, base[1], base[2]], c = [x, base[1], base[2]]; c[lado] += (lado === 1 ? -1 : 1) * (0.015 + r() * 0.028);
    est.splice(i, 1, a, c, b);
  }
  est.sort((a, b) => a[0] - b[0]);
  const pos = [], dos = [];
  const tri = (p, d) => { pos.push(...p); dos.push(...d); };
  const cara = (a, b, c, d, da, db, dc, dd) => { tri(a, da); tri(b, db); tri(c, dc); tri(a, da); tri(c, dc); tri(d, dd); };
  for (let i = 1; i < est.length; i++) {
    const [x0, a0, b0] = est[i - 1], [x1, a1, b1] = est[i], w0 = a0 - b0, w1 = a1 - b1;
    cara([x0, b0, ht], [x1, b1, ht], [x1, a1, ht], [x0, a0, ht], [w0, 0], [w1, 0], [0, w1], [0, w0]);                 // cara de arriba
    cara([x0, a0, -ht], [x1, a1, -ht], [x1, b1, -ht], [x0, b0, -ht], [1, 1], [1, 1], [1, 1], [1, 1]);                 // abajo
    cara([x0, b0, -ht], [x1, b1, -ht], [x1, b1, ht], [x0, b0, ht], [2 * ht, 0], [2 * ht, 0], [0, 2 * ht], [0, 2 * ht]);   // cantos
    cara([x1, a1, -ht], [x0, a0, -ht], [x0, a0, ht], [x1, a1, ht], [2 * ht, 0], [2 * ht, 0], [0, 2 * ht], [0, 2 * ht]);
  }
  for (const [e, sg] of [[est[0], -1], [est[est.length - 1], 1]]) {
    const [x, a, b] = e, p = [[x, b, -ht], [x, a, -ht], [x, a, ht], [x, b, ht]]; if (sg < 0) p.reverse();
    cara(p[0], p[1], p[2], p[3], [1, 1], [1, 1], [1, 1], [1, 1]);
  }
  return { pos, dos };
}

// Separa una geometría en sus piezas sueltas. Devuelve la madera (con atributos para pintar) y los clavos (sitio y orientación).
export function preparar(geoEntrada) {
  const geo = geoEntrada.index ? geoEntrada.toNonIndexed() : geoEntrada.clone();
  const P = geo.attributes.position, n = P.count, ids = new Map(), w = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = P.getX(i).toFixed(4) + ',' + P.getY(i).toFixed(4) + ',' + P.getZ(i).toFixed(4); if (!ids.has(k)) ids.set(k, ids.size); w[i] = ids.get(k); }
  const par = [...Array(ids.size).keys()], raiz = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let t = 0; t < n; t += 3) { const a = raiz(w[t]); par[raiz(w[t + 1])] = a; par[raiz(w[t + 2])] = a; }
  const grupos = new Map();
  for (let i = 0; i < n; i++) { const q = raiz(w[i]); if (!grupos.has(q)) grupos.set(q, []); grupos.get(q).push(i); }
  const aLoc = new Float32Array(n * 3), aMed = new Float32Array(n * 3), aCara = new Float32Array(n * 3), aSem = new Float32Array(n);
  const aDos = new Float32Array(n * 2);
  const quedan = [], clavos = [], hechas = [], planos = []; let num = 0;
  for (const lista of grupos.values()) {
    const unicos = [...new Map(lista.map((i) => [w[i], new THREE.Vector3().fromBufferAttribute(P, i)])).values()];
    const [L, W, T] = ejes(unicos);
    if (T.y < 0) T.negate();
    W.crossVectors(T, L);
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (const p of unicos) [L, W, T].forEach((e, k) => { const d = p.dot(e); min[k] = Math.min(min[k], d); max[k] = Math.max(max[k], d); });
    const med = [0, 1, 2].map((k) => Math.max(0.004, (max[k] - min[k]) / 2)), cen = [0, 1, 2].map((k) => (max[k] + min[k]) / 2);
    if (med[0] < 0.05 && med[1] < 0.05 && med[2] < 0.05) { clavos.push({ pos: new THREE.Vector3().addScaledVector(L, cen[0]).addScaledVector(W, cen[1]).addScaledVector(T, cen[2]), arriba: T.clone() }); continue; }
    num++;
    const sem = (num * 0.7713) % 17 + 0.13;
    planos.push({ L: L.clone(), W: W.clone(), T: T.clone(), med, cen });
    const caja = unicos.length === 8 && med[0] > 0.4 && med[1] > 0.07 && med[2] < 0.09 && unicos.every((p) => [L, W, T].every((e, k) => Math.abs(Math.abs(p.dot(e) - cen[k]) - med[k]) < 0.012));
    if (caja) {      // las tablas rectas se rehacen con el canto mellado
      const { pos, dos } = mellada(med, sem), color = geo.attributes.color;
      const col = color ? [color.getX(lista[0]), color.getY(lista[0]), color.getZ(lista[0])] : null;
      for (let i = 0; i < pos.length; i += 9) {
        const loc = [0, 1, 2].map((j) => new THREE.Vector3(pos[i + j * 3], pos[i + j * 3 + 1], pos[i + j * 3 + 2]));
        const nor = loc[1].clone().sub(loc[0]).cross(loc[2].clone().sub(loc[0])).normalize();
        loc.forEach((l, j) => {
          const m = new THREE.Vector3().addScaledVector(L, l.x + cen[0]).addScaledVector(W, l.y + cen[1]).addScaledVector(T, l.z + cen[2]);
          hechas.push({ position: [m.x, m.y, m.z], color: col, aLoc: [l.x, l.y, l.z], aMed: med, aCara: [nor.x, nor.y, nor.z], aSem: [sem], aDos: [dos[(i / 3 + j) * 2], dos[(i / 3 + j) * 2 + 1]] });
        });
      }
      continue;
    }
    const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let k = 0; k < lista.length; k += 3) {
      const tri = [lista[k], lista[k + 1], lista[k + 2]];
      a.fromBufferAttribute(P, tri[0]); b.fromBufferAttribute(P, tri[1]); c.fromBufferAttribute(P, tri[2]);
      const nor = b.sub(a).cross(c.sub(a)).normalize();
      for (const i of tri) {
        v.fromBufferAttribute(P, i);
        aLoc.set([v.dot(L) - cen[0], v.dot(W) - cen[1], v.dot(T) - cen[2]], i * 3);
        aMed.set(med, i * 3); aCara.set([nor.dot(L), nor.dot(W), nor.dot(T)], i * 3); aSem[i] = sem; quedan.push(i);
        const fa = Math.abs(nor.dot(T)) > 0.6 ? [aLoc[i * 3 + 1], med[1]] : [aLoc[i * 3 + 2], med[2]];
        aDos.set(Math.abs(nor.dot(L)) > 0.7 ? [1, 1] : [fa[1] - fa[0], fa[1] + fa[0]], i * 2);
      }
    }
  }
  geo.setAttribute('aLoc', new THREE.BufferAttribute(aLoc, 3)); geo.setAttribute('aMed', new THREE.BufferAttribute(aMed, 3));
  geo.setAttribute('aDos', new THREE.BufferAttribute(aDos, 2));
  geo.setAttribute('aCara', new THREE.BufferAttribute(aCara, 3)); geo.setAttribute('aSem', new THREE.BufferAttribute(aSem, 1));
  const salida = new THREE.BufferGeometry();
  for (const [nombre, at] of Object.entries(geo.attributes)) {
    const k = at.itemSize, datos = new Float32Array((quedan.length + hechas.length) * k);
    quedan.forEach((i, j) => { for (let q = 0; q < k; q++) datos[j * k + q] = at.getComponent(i, q); });
    hechas.forEach((h, j) => { for (let q = 0; q < k; q++) datos[(quedan.length + j) * k + q] = h[nombre] ? h[nombre][q] ?? 1 : 0; });
    salida.setAttribute(nombre, new THREE.BufferAttribute(datos, k));
  }
  salida.computeVertexNormals();
  return { geo: salida, clavos: repartir(clavos, planos), tablas: num };
}

// no todas las tablas llevan clavos en las dos puntas: unas los dos, otras solo un lado (siempre al menos uno)
function repartir(clavos, planos) {
  const porTabla = new Map(), sueltos = [];
  for (const c of clavos) {
    let mejor = null, menor = 1e9;
    for (const t of planos) {
      const dl = c.pos.dot(t.L) - t.cen[0], dw = c.pos.dot(t.W) - t.cen[1], dt = c.pos.dot(t.T) - t.cen[2];
      if (Math.abs(dl) > t.med[0] + .03 || Math.abs(dw) > t.med[1] + .03 || Math.abs(dt) > t.med[2] + .06) continue;
      const d = Math.abs(dt - t.med[2]) + Math.abs(dw) * .1;
      if (d < menor) { menor = d; mejor = { t, lado: dl > 0 ? 1 : -1 }; }
    }
    if (!mejor) { sueltos.push(c); continue; }
    if (!porTabla.has(mejor.t)) porTabla.set(mejor.t, []);
    porTabla.get(mejor.t).push({ c, lado: mejor.lado });
  }
  let n = 0;
  for (const lista of porTabla.values()) {
    const x = Math.sin(++n * 91.7 + 3.1) * 43758.5, azar = x - Math.floor(x);
    const dos = lista.some((q) => q.lado > 0) && lista.some((q) => q.lado < 0);
    const quita = !dos || azar < .42 ? 0 : azar < .71 ? 1 : -1;       // 0 = se quedan los dos lados
    sueltos.push(...lista.filter((q) => q.lado !== quita).map((q) => q.c));
  }
  return sueltos;
}

// clavo gris de cabeza redondeada, como el de la referencia
// SURTIDO de clavos, en formas planas: 0 blanco cruzado · 1 contorno a lapiz · 2 hierro oscuro · 3 con oxido en la madera
export function mallaClavos(clavos) {
  if (!clavos.length) return null;
  const solidos = [], manchas = [];
  clavos.forEach((c, n) => {
    let s = 13 + n * 97; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
    r(); r();
    const tipo = Math.floor(r(4));
    const pos = [], col = [], pm = [], cm = [];
    const tri = (dp, dc, hex, ...p) => { const k = new THREE.Color(hex); p.forEach((v) => { dp.push(...v); dc.push(k.r, k.g, k.b); }); };
    const p = (j, rad, y) => [Math.cos(j * Math.PI / 3) * rad, y, -Math.sin(j * Math.PI / 3) * rad];
    const tonos = tipo === 2 ? [0x1b1f30, 0x2e3450, 0x414a6b, 0x6a749a] : tipo === 0 ? [0x454c68, 0x5d6584, 0x747e9e, 0x747e9e] : [0x565e78, 0x7d879f, 0xaab4cc, 0xe8eefa];
    for (let j = 0; j < 6; j++) {
      const lado = j > 2 ? tonos[0] : tonos[1];
      tri(pos, col, lado, p(j, 0.047, 0.003), p(j + 1, 0.038, 0.027), p(j, 0.038, 0.027));
      tri(pos, col, lado, p(j, 0.047, 0.003), p(j + 1, 0.047, 0.003), p(j + 1, 0.038, 0.027));
      tri(pos, col, j === 1 || j === 2 ? tonos[3] : tonos[2], [0, 0.03, 0], p(j, 0.038, 0.027), p(j + 1, 0.038, 0.027));
    }
    // trazo plano entre dos puntos, afilado en la punta
    const trazo = (x1, z1, x2, z2, ancho, y, hex) => {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l * ancho / 2, nz = dx / l * ancho / 2;
      const a = [x1 + nx, y, z1 + nz], b = [x1 - nx, y, z1 - nz], d = [x2 + nx * .3, y, z2 + nz * .3], e = [x2 - nx * .3, y, z2 - nz * .3];
      tri(pos, col, hex, a, d, b); tri(pos, col, hex, b, d, e);
    };
    const g = r(6.28);
    if (tipo === 0) {
      const cx = Math.cos(g), cz = Math.sin(g);
      trazo(-cx * .036, -cz * .036, cx * .034, cz * .034, .017, .0325, 0xffffff);
      if (r() > .5) trazo(-cx * .014 - cz * .018, -cz * .014 + cx * .018, cx * .016 - cz * .016, cz * .016 + cx * .018, .007, .0325, 0xffffff);
    } else if (tipo === 1) {
      const tinta = r() > .5 ? 0x8e3a30 : 0x3f6da8, ox = r(.012, -.012), oz = r(.012, -.012), N = 11;
      let ant = null;
      for (let j = 0; j <= N; j++) {
        const a = g + j / N * 5.6, rad = r(.069, .056), q = [ox + Math.cos(a) * rad, oz + Math.sin(a) * rad];
        if (ant) trazo(ant[0], ant[1], q[0], q[1], r(.011, .007), .004, tinta);
        ant = q;
      }
    } else if (tipo === 2) {
      trazo(-.022, -.008, .002, -.024, .010, .0325, 0xffffff);
    } else {
      const N = 14, borde = [], cola = r(6.28);
      for (let j = 0; j < N; j++) {
        const a = j / N * 6.283, hacia = Math.max(0, Math.cos(a - cola));
        const rad = r(.078, .050) + Math.pow(hacia, 5) * r(.13, .08);
        borde.push([Math.cos(a) * rad, .0025, Math.sin(a) * rad]);
      }
      for (let j = 0; j < N; j++) tri(pm, cm, 0x8a3416, [0, .0025, 0], borde[(j + 1) % N], borde[j]);
      for (let j = 0; j < 5; j++) { const a = r(6.28), rad = r(.12, .08), t = r(.011, .005); tri(pm, cm, 0x8a3416, [Math.cos(a) * rad, .0025, Math.sin(a) * rad], [Math.cos(a) * rad + t, .0025, Math.sin(a) * rad - t], [Math.cos(a) * rad - t, .0025, Math.sin(a) * rad - t]); }
    }
    const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.arriba);
    const pieza = (dp, dc, lista) => {
      if (!dp.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3)); geo.computeVertexNormals();
      geo.applyQuaternion(giro); geo.translate(c.pos.x, c.pos.y, c.pos.z); lista.push(geo);
    };
    pieza(pos, col, solidos); pieza(pm, cm, manchas);
  });
  const m = new THREE.Mesh(mergeGeometries(solidos), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.castShadow = true;
  if (manchas.length) {
    const o = new THREE.Mesh(mergeGeometries(manchas), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false, side: THREE.DoubleSide }));
    m.add(o);
  }
  return m;
}

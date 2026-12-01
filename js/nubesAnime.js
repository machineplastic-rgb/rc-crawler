// NUBES BAJAS ESTILO ANIME (1-dic; referencia de Marcos: grandes cúmulos bajos en el horizonte, blancos arriba y azules en el cuerpo sobre un cielo azul intenso).
// Por qué CÓDIGO y no una imagen: se pintan en un canvas (sin archivos), se pueden teñir con la hora (naranja al atardecer, azul oscuro de noche), no se pixelan y pesan cero.
// Cómo: cada nube es un montón de círculos dibujados en 3 pasadas — cuerpo azul, zona media celeste (desplazada hacia la luz) y cúspides blancas — recortadas dentro del cuerpo
// (globalCompositeOperation 'source-atop'), y la base se desvanece hacia el horizonte. Se ponen como sprites en un anillo alrededor de la cámara, bajos, y derivan despacio.
// API: const n = crearNubesAnime({ scene }); n.update(camPos, sunDir, noche, dt); n.grupo.visible = false para quitarlas.
import * as THREE from 'three';

export const NUBES_ACTIVAS = false;   // 1-dic (Marcos): «por ahora quita las nubes» → cielo limpio. Poner true para volver a verlas

export const NUBES_CFG = {
  cuerpo: '#4fa6f2', medio: '#9fd3ff', luz: '#ffffff',    // los tres tonos de cada nube (cuerpo en sombra → cúspide iluminada)
  numero: 9,                                              // nubes en el anillo
  distancia: 400,                                          // m a la cámara (el cielo mide 450)
  alto: [4, 34],                                           // altura del centro de la nube sobre la cámara (m): bajas, junto al horizonte (la base queda tras el suelo curvo)
  ancho: [230, 420],                                       // tamaño del sprite (m); el alto es la mitad
  deriva: 0.0022,                                          // rad/s de giro del anillo
};

// pseudoaleatorio con semilla (las mismas nubes cada vez)
const rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };

function pintarNube(seed) {
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), r = rng(seed), C = NUBES_CFG, base = H * 0.82, circulos = [];
  // un montón más ancho abajo y con una o dos torres: círculos grandes abajo, pequeños arriba
  const centro = W * (0.35 + r() * 0.3), torre = W * (0.25 + r() * 0.5);
  const N = 62;
  for (let i = 0; i < N; i++) {
    const altura = Math.pow(r(), 1.7);                                           // más círculos abajo
    const dx = (r() - 0.5) * W * (0.9 - 0.55 * altura);                          // más estrecho arriba
    let x = centro + dx;
    const cerca = Math.max(0, 1 - Math.abs(x - torre) / (W * 0.22));             // torre: sube más cerca de 'torre'
    const y = base - altura * H * (0.35 + 0.35 * cerca) - r() * 20;
    const rad = 28 + r() * 38 - altura * 12;
    circulos.push({ x: Math.max(rad, Math.min(W - rad, x)), y, rad });
  }
  c.filter = 'blur(1.3px)';   // bordes suaves: menos «pegatina»
  const pasada = (color, dx, dy, k) => { c.fillStyle = color; for (const o of circulos) { c.beginPath(); c.arc(o.x + dx, o.y + dy, o.rad * k, 0, Math.PI * 2); c.fill(); } };
  // 1) cuerpo
  c.globalCompositeOperation = 'source-over'; pasada(C.cuerpo, 0, 0, 1);
  // 2) zona media y 3) cúspides: solo dentro del cuerpo, desplazadas hacia arriba-izquierda (la luz)
  c.globalCompositeOperation = 'source-atop'; pasada(C.medio, -7, -12, 0.88); pasada(C.luz, -14, -26, 0.56);
  // 4) la base se desvanece hacia el horizonte (abajo) y los bordes de la textura quedan limpios
  c.globalCompositeOperation = 'destination-out';
  const g = c.createLinearGradient(0, base - 60, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, base - 60, W, H - base + 60);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function crearNubesAnime({ scene }) {
  const C = NUBES_CFG, grupo = new THREE.Group(), r = rng(42), texs = [pintarNube(11), pintarNube(23), pintarNube(37)], sprites = [];
  grupo.name = 'nubes_anime'; grupo.frustumCulled = false;
  for (let i = 0; i < C.numero; i++) {
    const mat = new THREE.SpriteMaterial({ map: texs[i % texs.length], transparent: true, depthWrite: false, fog: false, toneMapped: false });
    const sp = new THREE.Sprite(mat), ang = (i / C.numero) * Math.PI * 2 + (r() - 0.5) * 0.35, w = C.ancho[0] + r() * (C.ancho[1] - C.ancho[0]);
    sp.userData = { ang, alto: C.alto[0] + r() * (C.alto[1] - C.alto[0]) };
    sp.scale.set(w, w * 0.5, 1); sp.renderOrder = -6; sp.frustumCulled = false; grupo.add(sp); sprites.push(sp);
  }
  scene.add(grupo);
  const c1 = new THREE.Color(), calido = new THREE.Color(1.0, 0.7, 0.55), noche = new THREE.Color(0.32, 0.38, 0.62);
  let giro = 0;
  function update(camPos, sunDir, nocheV = 0, dt = 0) {
    giro += dt * C.deriva;
    grupo.position.set(camPos.x, camPos.y, camPos.z);
    for (const sp of sprites) { const a = sp.userData.ang + giro; sp.position.set(Math.cos(a) * C.distancia, sp.userData.alto, Math.sin(a) * C.distancia); }
    // color según la hora: blanco de día, naranja con el sol bajo, azul oscuro de noche (se multiplica sobre los tonos pintados)
    const h = sunDir ? sunDir.y : 1, dia = THREE.MathUtils.smoothstep(h, 0.05, 0.4);
    c1.copy(calido).lerp(new THREE.Color(1, 1, 1), dia).lerp(noche, THREE.MathUtils.clamp(nocheV, 0, 1));
    const brillo = 1 - 0.55 * THREE.MathUtils.clamp(nocheV, 0, 1);
    for (const sp of sprites) { sp.material.color.copy(c1).multiplyScalar(brillo); }
  }
  return { grupo, update, sprites };
}

// NUBES DE TORRE y LUCIÉRNAGAS traídas de las pruebas de la noche (escenarios/comun/base.js) al mundo de pruebas (5-dic, el autor).
// Las nubes son una cúpula transparente delante del cielo del juego (por detrás del terreno); las luciérnagas rodean al coche de noche.
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';

const suave = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// Cúmulos pintados en una panorámica (como las referencias de el autor: grandes, blancos, borde limpio). R = luz (1 blanco, 0 sombra), A = nube.
const Y0 = -0.28, Y1 = 0.66;      // franja de cielo (altura de la dirección) que cubre la panorámica
// 5-dic, el autor: «las nubes no me gustan, quítalas todas y ya trabajaremos en eso». El dibujo se conserva; con true vuelven.
const NUBES = false;
function pintarNubes() {
  const chico = matchMedia('(pointer: coarse)').matches, W = chico ? 2048 : 4096, H = W / 4;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let s = 20261205; const azar = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
  const porY = H / (Y1 - Y0), porX = W / (Math.PI * 2), px = (ang) => ang * porX, py = (y) => (Y1 - y) * porY;
  const tono = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  // R = luz: 255 blanco, ~140 celeste, ~30 azul hondo (el color lo pone el cielo según la hora)
  // Cada bulto es una bola de borde ondulado. Se pintan de arriba (detrás) abajo (delante), y cada uno deja antes una sombra azul
  // alrededor de su cabeza sobre lo que ya hay: así se lee redondo, como en la referencia.
  function bulto(ang, y, r, sombra = 118, bajo = 150) {
    const bolas = [[0, 0, r]], n = 8;
    for (let k = 0; k < n; k++) { const a = -0.2 + (Math.PI + 0.4) * (k + azar(0.3, 0.7)) / n, q = r * azar(0.3, 0.46); bolas.push([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, q]); }
    for (const dx of [-W, 0, W]) {
      const x = px(ang) + dx, z = py(y), R = r * porX; if (x + R * 2 < 0 || x - R * 2 > W) continue;
      const forma = (sube, k) => { g.beginPath(); for (const [a, h, q] of bolas) { const cx = x + a * porX, cz = z - (h + sube) * porY; g.moveTo(cx + q * k * porX, cz); g.ellipse(cx, cz, q * k * porX, q * k * porY, 0, 0, 7); } };
      g.save(); g.globalCompositeOperation = 'source-atop'; g.filter = `blur(${(r * porY * 0.07).toFixed(1)}px)`; forma(r * 0.2, 1.08); g.fillStyle = tono(sombra); g.fill(); g.restore();
      const d = g.createLinearGradient(0, z - r * porY * 1.25, 0, z + r * porY * 1.05);
      d.addColorStop(0, tono(255)); d.addColorStop(0.48, tono(255)); d.addColorStop(1, tono(bajo));
      forma(0, 1); g.fillStyle = d; g.fill();
    }
  }
  function cumulo(ang, ancho, alto) {
    const bultos = [];
    const pisos = 5;
    for (let p = 0; p < pisos; p++) {
      const t = p / (pisos - 1), medio = ancho * (1 - 0.7 * t), n = Math.max(1, Math.round(3.4 - t * 2.4)), desvio = azar(-0.09, 0.09) * t;
      for (let k = 0; k < n; k++) {
        const u = n === 1 ? 0 : k / (n - 1) * 2 - 1;
        bultos.push([ang + desvio + u * medio * 0.74 + azar(-0.04, 0.04), -0.02 + alto * t * 0.8 + azar(-0.03, 0.03), Math.max(0.055, alto * (0.34 - 0.11 * t) * azar(0.75, 1.25))]);
      }
    }
    bultos.sort((a, b) => b[1] - a[1]);
    for (const [a, y, r] of bultos) {
      const bajo = y < alto * 0.32;
      bulto(a, y, r, bajo ? 88 : 122, bajo ? 108 : 155);
      // aquí y allá, un hueco de azul más hondo que el bulto siguiente tapa a medias
      if (bajo && azar() < 0.45) bulto(a + azar(-0.6, 0.6) * r, y + azar(-0.1, 0.25) * r, r * azar(0.35, 0.5), 80, 30);
      // bultos pequeños en el contorno, para que el borde no sea siempre del mismo tamaño
      { const c = azar(0.2, 2.9); bulto(a + Math.cos(c) * r * 0.9, y + Math.sin(c) * r * 0.7, r * azar(0.3, 0.46)); }
    }
    for (let k = 0; k < 7; k++) bulto(ang + (k / 6 * 2 - 1) * ancho * azar(0.85, 1.1), -0.08 + azar(-0.035, 0.045), azar(0.035, 0.13), 100, 100);      // base
  }
  // seis grandes repartidos y nubes bajas sueltas, de tamaños distintos, entre ellos (quedan claros de cielo azul)
  const grandes = [[0.2, 0.42, 0.47], [1.35, 0.26, 0.24], [2.3, 0.46, 0.52], [3.45, 0.3, 0.3], [4.4, 0.4, 0.44], [5.45, 0.25, 0.27]];
  for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2 + azar(-0.2, 0.2), r = azar(0.025, 0.085); bulto(a, -0.07 + azar(-0.02, 0.03), r, 120, 120); bulto(a + r * azar(0.8, 1.4), -0.095, r * azar(0.5, 0.8), 120, 130); }
  for (const [a, w, h] of grandes) cumulo(a, w, h);
  // por debajo se deshacen en el azul con suavidad (se ven al mirar desde lo alto)
  g.save(); g.globalCompositeOperation = 'destination-out';
  const fin = g.createLinearGradient(0, py(-0.07), 0, py(-0.21)); fin.addColorStop(0, 'rgba(0,0,0,0)'); fin.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fin; g.fillRect(0, py(-0.07), W, H); g.restore();
  // pinceladas: cada punto se toma un poco corrido según un ruido, y el borde deja de ser un círculo de compás
  const hz = (x, y) => { const k = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return k - Math.floor(k); };
  const ru = (x, y, per) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = i % per, b = (i + 1) % per; return (hz(a, j) * (1 - u) + hz(b, j) * u) * (1 - v) + (hz(a, j + 1) * (1 - u) + hz(b, j + 1) * u) * v - 0.5; };
  const origen = g.getImageData(0, 0, W, H), destino = g.createImageData(W, H), A = new Uint32Array(origen.data.buffer), B = new Uint32Array(destino.data.buffer);
  const n1 = 150, n2 = 520, k = W / 4096;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    const dx = (ru(u * n1, v * n1 / 4, n1) * 6 + ru(u * n2 + 7, v * n2 / 4 + 3, n2) * 2.5) * k, dy = (ru(u * n1 + 31, v * n1 / 4 + 17, n1) * 5 + ru(u * n2 + 53, v * n2 / 4 + 29, n2) * 2) * k;
    const sx = (Math.round(x + dx) + W) % W, sy = Math.max(0, Math.min(H - 1, Math.round(y + dy)));
    B[y * W + x] = A[sy * W + sx];
  }
  g.putImageData(destino, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

export function crearCielo({ scene, hMalla, tapado = () => false, lienzo }) {
  // ---------- cielo azul liso (de día) y nubes
  const U = { uNube: { value: new THREE.Color() }, uSombra: { value: new THREE.Color() }, uHonda: { value: new THREE.Color() }, uSol: { value: new THREE.Vector3(0, 0.3, 1) }, uSolF: { value: 0 }, uSolColor: { value: new THREE.Color() }, uAzul: { value: new THREE.Color(0x0d6ae6) }, uLiso: { value: 1 }, uTiempo: { value: 0 }, uVer: { value: 1 }, tNubes: { value: NUBES ? pintarNubes() : Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true }) } };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`
      uniform vec3 uNube, uSombra, uHonda, uAzul, uSol, uSolColor; uniform float uLiso, uTiempo, uVer, uSolF; uniform sampler2D tNubes; varying vec3 vD;
      void main(){
        vec3 d = normalize( vD );
        float v = ( d.y - (${Y0.toFixed(3)}) ) / ${(Y1 - Y0).toFixed(3)};
        // se desplazan despacio y, además, se hinchan un poco por dentro
        vec2 uv = vec2( atan( d.z, d.x ) * 0.1591549 + uTiempo * 0.0005 + sin( v * 23.0 + uTiempo * 0.04 ) * 0.0012, v + sin( atan( d.z, d.x ) * 19.0 + uTiempo * 0.05 ) * 0.003 );
        vec4 n = texture2D( tNubes, vec2( uv.x, clamp( uv.y, 0.002, 0.998 ) ) );
        float nube = n.a * uVer * step( v, 0.998 ) * step( 0.004, v );
        vec3 cn = n.r < 0.54 ? mix( uHonda, uSombra, smoothstep( 0.08, 0.54, n.r ) ) : mix( uSombra, uNube, smoothstep( 0.54, 1.0, n.r ) );
        float a = max( uLiso, nube );
        // sol: disco blanco y resplandor; las nubes lo tapan casi del todo
        float s = max( dot( d, uSol ), 0.0 );
        float disco = smoothstep( 0.99900, 0.99945, s ), halo = pow( s, 500.0 ) * 0.75 + pow( s, 45.0 ) * 0.28;
        float sol = clamp( disco + halo, 0.0, 1.0 ) * uSolF * ( 1.0 - 0.8 * nube );
        if( a < 0.01 && sol < 0.01 ) discard;
        vec3 col = mix( uAzul, cn, uLiso > 0.001 ? nube : 1.0 );
        if( a < 0.01 ) col = uSolColor;
        gl_FragColor = vec4( mix( col, mix( uSolColor, vec3( 1.0 ), disco ), sol ), max( a, sol ) );
        #include <colorspace_fragment>
      }`,
  }));
  cupula.renderOrder = -6; cupula.frustumCulled = false; scene.add(cupula);
  const color = (...c) => c.map((x) => new THREE.Color(x));      // luz, celeste y sombra honda
  const DIA = color(0xffffff, 0xa2c8f8, 0x4a86e0), TARDE = color(0xffd9b0, 0xb98aa8, 0x7a5a94), NOCHE = color(0x3d528f, 0x233266, 0x141d44), GRIS = new THREE.Color(0x8a95a8);
  const SOL_DIA = new THREE.Color(0xfff4c8), SOL_TARDE = new THREE.Color(0xff9a48);

  // deslumbramiento: velo cálido y reflejos de objetivo encima de la imagen, solo cuando se mira hacia el sol y no hay nada delante
  const velo = document.createElement('div'); velo.id = 'deslumbre';
  velo.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;mix-blend-mode:screen;opacity:0';
  const mancha = (tam, fondo) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:0;top:0;width:${tam}vmax;height:${tam}vmax;margin:-${tam / 2}vmax 0 0 -${tam / 2}vmax;border-radius:50%;background:${fondo}`; velo.appendChild(d); return d; };
  const MANCHAS = [
    [mancha(150, 'radial-gradient(closest-side, rgba(255,253,235,.95), rgba(255,236,180,.55) 14%, rgba(255,214,140,.2) 42%, rgba(255,200,120,0))'), 0],
    [mancha(46, 'conic-gradient(from 12deg, transparent 0 8%, rgba(255,250,220,.35) 10%, transparent 12% 33%, rgba(255,250,220,.3) 35%, transparent 37% 58%, rgba(255,250,220,.35) 60%, transparent 62% 83%, rgba(255,250,220,.3) 85%, transparent 87%)'), 0],
    [mancha(7, 'radial-gradient(closest-side, rgba(140,200,255,0) 55%, rgba(140,200,255,.35) 80%, rgba(140,200,255,0))'), 0.75],
    [mancha(3, 'rgba(255,190,120,.22)'), 1.2],
    [mancha(11, 'radial-gradient(closest-side, rgba(180,255,210,.14), rgba(180,255,210,.08) 75%, rgba(180,255,210,0))'), 1.7],
  ];
  MANCHAS[1][0].style.webkitMaskImage = MANCHAS[1][0].style.maskImage = 'radial-gradient(closest-side, #000, transparent)';
  lienzo?.after(velo);
  const solVisto = new THREE.Vector3(), pantalla = new THREE.Vector3(), mirada = new THREE.Vector3();
  let deslumbre = 0;
  // El sol que se VE sale por el mismo lado que el de las sombras, pero más bajo (si no, la cámara del juego nunca llegaría a mirarlo)
  function sol(dt, camera, noche, hora, lluvia, tarde) {
    const ang = Math.min(1, Math.max(0, (hora - 6) / 12)), alto = (7 + Math.sin(Math.PI * ang) * 12) * Math.PI / 180;
    solVisto.set(-0.9 + 1.4 * ang, 0, 0.35).normalize().multiplyScalar(Math.cos(alto)).setY(Math.sin(alto));
    const fuerza = (1 - suave(0.1, 0.5, noche)) * (1 - lluvia);
    U.uSol.value.copy(solVisto); U.uSolF.value = fuerza; U.uSolColor.value.copy(SOL_DIA).lerp(SOL_TARDE, tarde);
    camera.getWorldDirection(mirada);
    pantalla.copy(camera.position).addScaledVector(solVisto, 100).project(camera);
    const lejos = Math.hypot(pantalla.x, pantalla.y);
    const meta = mirada.dot(solVisto) > 0.2 && fuerza > 0.01 && !tapado(camera.position, solVisto) ? fuerza * (1 - suave(0.35, 1.45, lejos)) : 0;
    deslumbre += (meta - deslumbre) * Math.min(1, dt * 6);
    velo.style.opacity = deslumbre < 0.01 ? 0 : deslumbre.toFixed(3);
    if (deslumbre < 0.01) return;
    const w = innerWidth, h = innerHeight, x = (pantalla.x + 1) / 2 * w, y = (1 - pantalla.y) / 2 * h;
    for (const [el, paso] of MANCHAS) el.style.transform = `translate(${(x + (w / 2 - x) * paso).toFixed(1)}px, ${(y + (h / 2 - y) * paso).toFixed(1)}px)`;
  }

  // ---------- luciérnagas
  const N = matchMedia('(pointer: coarse)').matches ? 70 : 120, R = 14;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), L = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 2 * R, y: 0.25 + Math.pow(Math.random(), 1.5) * 2.6, z: (Math.random() - 0.5) * 2 * R, f: Math.random() * 6.28, v: 0.5 + Math.random() }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const mat = patchCurvature(new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.24, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  const bichos = new THREE.Points(geo, mat); bichos.frustumCulled = false; bichos.visible = false; scene.add(bichos);
  const verde = new THREE.Color(0xd8ff6a);
  // cada una vive en su sitio del mundo; si el coche se aleja, reaparece por el otro lado
  const envolver = (p, c) => c + ((((p - c + R) % (2 * R)) + 2 * R) % (2 * R)) - R;

  let t = 0;
  return {
    nubes: cupula, bichos, solVisto,
    get deslumbre() { return deslumbre; },
    actualizar(dt, camera, coche, noche, hora, lluvia = 0) {
      t += dt; U.uTiempo.value = t;
      cupula.position.copy(camera.position);
      const tarde = suave(16.5, 18.5, hora) * (1 - suave(20, 21.2, hora)) + suave(5.2, 6.3, hora) * (1 - suave(7, 8.5, hora));
      const n = suave(0.2, 0.9, noche);
      sol(dt, camera, noche, hora, lluvia, Math.min(1, tarde));
      [U.uNube.value, U.uSombra.value, U.uHonda.value].forEach((c, i) => { c.copy(DIA[i]).lerp(TARDE[i], Math.min(1, tarde)).lerp(NOCHE[i], n); c.lerp(GRIS, 0.7 * lluvia * (1 - n)); });
      // de día, azul liso (sin franja pálida en el horizonte); al atardecer y de noche vuelve el cielo del juego con sus estrellas
      U.uLiso.value = (1 - Math.min(1, tarde)) * (1 - suave(0.02, 0.4, noche)) * (1 - lluvia);
      U.uVer.value = 1 - 0.35 * n;      // de noche dejan ver las estrellas
      const fuerza = suave(0.35, 0.8, noche) * (1 - lluvia);
      bichos.visible = fuerza > 0.01;
      if (!bichos.visible) return;
      for (let i = 0; i < N; i++) {
        const b = L[i], x = envolver(b.x + Math.sin(t * 0.4 * b.v + b.f) * 0.8, coche.x), z = envolver(b.z + Math.cos(t * 0.33 * b.v + b.f) * 0.8, coche.z);
        pos[i * 3] = x; pos[i * 3 + 1] = hMalla(x, z) + b.y + Math.sin(t * 0.7 * b.v + b.f * 2) * 0.25; pos[i * 3 + 2] = z;
        const brillo = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * (0.6 + b.v * 0.6) + b.f * 3)), 3);
        col[i * 4] = verde.r; col[i * 4 + 1] = verde.g; col[i * 4 + 2] = verde.b; col[i * 4 + 3] = brillo * fuerza;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

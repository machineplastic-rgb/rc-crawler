// HIERBA ANIME (v5, 1-dic): TARJETAS con máscara de hojas (idea de FluffyGrass, MIT) + ALFOMBRA EN ZONAS + matas altas junto a las rocas altas.
// - Cada mata = N tarjetas cruzadas de 1,8 x 0,9 m con una MÁSCARA de ~100 hojas propias (forma de la demo ANIME GRASS, hecha en Blender: tex/hierba_mascara.png).
// - TRES NIVELES (6 / 3 / 2 tarjetas = 12 / 6 / 4 tris) con las MISMAS posiciones y DISOLUCIÓN por distancia: cada mata tiene un número fijo r y en cada banda pasa de un nivel a otro SIN cambiar de tamaño
//   (nada crece ni aparece de golpe), y al final del alcance se aclara al azar.
// - ZONAS (máscara de 2 m): macizos por ruido + tiras a los lados de los caminos; dentro, alfombra continua; el terreno toma el color de la hierba (carpetUniforms de world.js); fuera, nada
//   (alguna mata suelta cerca de los macizos). MATAS ALTAS (hasta ~2,7 m) sueltas alrededor de las rocas de >= 4 m.
// - El color de cada hoja se calcula por VÉRTICE (paleta, mapa, HSV, curva Filmic medida en Blender) y el fragmento solo mira la máscara: mucho menos coste por píxel. Sigue la curvatura del mundo; viento en olas.
// API: const H = createHierbaAnime({ scene, h, utils, puente, spawn, rocas, mapa, mascara, estacion, preset }); H.update(camPos, carPos, dt, { sunDir, noche, lluvia, viento });
//      H.setEstacion(e); H.setCalidad('pc'|'movil'|'ligero'); H.calidad; H.estadisticas()
import * as THREE from 'three';
import { curveUniforms } from './curvedWorld.js';
import { carpetUniforms } from './world.js';

const LUT_FILMIC = [0.01595, 0.01665, 0.01735, 0.01808, 0.01884, 0.01961, 0.02042, 0.02124, 0.0221, 0.02296, 0.02385, 0.0248, 0.02574, 0.02672, 0.02773, 0.02876, 0.02982, 0.03093, 0.03204, 0.03322, 0.03441, 0.03565, 0.03691, 0.03821, 0.03955, 0.04092, 0.04233, 0.04381, 0.04529, 0.04685, 0.04842, 0.05003, 0.0517, 0.05344, 0.05518, 0.05701, 0.05887, 0.06078, 0.06276, 0.06477, 0.06687, 0.06897, 0.07115, 0.07343, 0.07572, 0.0781, 0.08052, 0.08299, 0.08556, 0.0882, 0.09087, 0.09364, 0.09648, 0.09937, 0.10237, 0.10542, 0.10857, 0.11174, 0.11501, 0.11841, 0.12184, 0.12538, 0.129, 0.13266, 0.13643, 0.14034, 0.14426, 0.14833, 0.15248, 0.15669, 0.16106, 0.16547, 0.17002, 0.17459, 0.17928, 0.18415, 0.18903, 0.19406, 0.19916, 0.20433, 0.20963, 0.21509, 0.22054, 0.2262, 0.23192, 0.23772, 0.24369, 0.24971, 0.25586, 0.26206, 0.26836, 0.27486, 0.28135, 0.28801, 0.29474, 0.30152, 0.30842, 0.3155, 0.32251, 0.32976, 0.33707, 0.34441, 0.35193, 0.35946, 0.36712, 0.37476, 0.38251, 0.39045, 0.39832, 0.40636, 0.4144, 0.42246, 0.43061, 0.43891, 0.44709, 0.45547, 0.46386, 0.47224, 0.48074, 0.48919, 0.49772, 0.5061, 0.51449, 0.52302, 0.53143, 0.53991, 0.54836, 0.55676, 0.56518, 0.57368, 0.58199, 0.59045, 0.59884, 0.60716, 0.61552, 0.62377, 0.63204, 0.64018, 0.64826, 0.65643, 0.66442, 0.67242, 0.68031, 0.68809, 0.69583, 0.70358, 0.71109, 0.71867, 0.72612, 0.73346, 0.74076, 0.74792, 0.75503, 0.76196, 0.76881, 0.77566, 0.78231, 0.78892, 0.79538, 0.80169, 0.80793, 0.81413, 0.8201, 0.82606, 0.83188, 0.83757, 0.84318, 0.84865, 0.85403, 0.85924, 0.86435, 0.86941, 0.8743, 0.8791, 0.88379, 0.88832, 0.89276, 0.89714, 0.90134, 0.90549, 0.90951, 0.91341, 0.91724, 0.92093, 0.92454, 0.92801, 0.9314, 0.93472, 0.9379, 0.94101, 0.944, 0.94688, 0.94969, 0.95244, 0.95505, 0.95761, 0.96007, 0.96243, 0.96474, 0.96693, 0.96907, 0.9711, 0.97305, 0.97498, 0.97678, 0.97853, 0.98021, 0.9818, 0.98332, 0.98482, 0.98621, 0.98755, 0.98883, 0.99004, 0.99121, 0.99231, 0.99335, 0.99434, 0.99527, 0.99615, 0.99698, 0.99777, 0.9985, 0.99918, 0.99982, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
// presets: dens = mechones por m2 (cada uno son varias tarjetas con ~100 hojas); b0/b1 = bandas (desde, hasta) de cambio de nivel; fin = banda de desvanecido final; escala = tamaño de la mata
export const PRESETS = {
  pc: { dens: 1.15, b0: [13, 18], b1: [28, 35], fin: [52, 64], escala: [0.75, 1.5] },
  movil: { dens: 0.75, b0: [9, 13], b1: [20, 26], fin: [38, 46], escala: [0.95, 1.9] },
  ligero: { dens: 0.5, b0: [7, 10], b1: [15, 20], fin: [28, 34], escala: [1.1, 2.2] },
};
const hex = (c) => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };
export const PALETAS = {
  primavera: { A0: new THREE.Vector3(0, 0.162, 0.0999), A1: new THREE.Vector3(0.2542, 0.5395, 0), B: new THREE.Vector3(0, 0.0343, 0.0704), grad: 0.0 },   // valores exactos de la demo
  verano: { A0: hex(0xa04200), A1: hex(0xfff458), B: hex(0x5e2000), grad: 0.08 },   // 16-dic: de amarillo dorado a amarillo claro (ref. Over the Hill), sin verdes
  otono: { A0: hex(0x8a2016), A1: hex(0xf7b83c), B: hex(0x45182a), grad: 0.3 },     // de rojo teja a dorado, sombra granate
  invierno: null,
};

export function createHierbaAnime({ scene, h, utils = {}, puente = null, spawn = null, rocas = [], mapa, mascara, estacion = 'primavera', preset = null, cfg = {} }) {
  const touch = matchMedia('(pointer: coarse)').matches;
  let calidad = PRESETS[preset] ? preset : (touch ? 'movil' : 'pc');
  const P = Object.assign({}, PRESETS[calidad], cfg);
  const C = Object.assign({ zonaUmbral: 0.53, escalaManchas: 0.022, aplastar: [3.4, 1.0], claroSalida: 9, anchoCamino: 4.2, pasillo: 9, sueltas: 0.03, altasDens: 0.05, alfombraK: 1 }, cfg);
  const PN = P.parche || 12, TILT = 0.1;   // parches de 12 m: menos llamadas de dibujo
  // ---------- geometría: n tarjetas cruzadas (1,8 x 0,9 m) con la misma máscara ----------
  function tarjetas(n) {
    const pos = [], uv = [], idx = [];
    for (let k = 0; k < n; k++) { const a = k * Math.PI / n, cx = Math.cos(a), cz = Math.sin(a), w = 0.9, hh = 0.9, b = pos.length / 3; pos.push(-w * cx, 0, -w * cz, w * cx, 0, w * cz, w * cx, hh, w * cz, -w * cx, hh, -w * cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  const GEO = [tarjetas(6), tarjetas(3), tarjetas(2)], TRIS = [12, 6, 4];
  // ---------- material ----------
  const lutTex = new THREE.DataTexture(new Float32Array(LUT_FILMIC.flatMap((v) => [v, v, v, 1])), LUT_FILMIC.length, 1, THREE.RGBAFormat, THREE.FloatType);
  lutTex.magFilter = lutTex.minFilter = THREE.LinearFilter; lutTex.needsUpdate = true;
  mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping; mapa.colorSpace = THREE.SRGBColorSpace;
  mascara.colorSpace = THREE.NoColorSpace; mascara.anisotropy = 8; mascara.generateMipmaps = true; mascara.minFilter = THREE.LinearMipmapLinearFilter;
  const pal0 = PALETAS[estacion] || PALETAS.primavera;
  const U = { uMap: { value: mapa }, uLut: { value: lutTex }, uMask: { value: mascara }, uSun: { value: new THREE.Vector3(0.64, 0.58, 0.5).normalize() }, uSunK: { value: 1 }, uNoche: carpetUniforms.uNoche, uTime: { value: 0 }, uCar: { value: new THREE.Vector3(1e6, 0, 1e6) },
    uWind: { value: 1 }, uCrush: { value: new THREE.Vector2(C.aplastar[0], C.aplastar[1]) }, uPeriodo: { value: 60.6 },
    uA0: { value: pal0.A0.clone() }, uA1: { value: pal0.A1.clone() }, uB: { value: pal0.B.clone() }, uGrad: { value: pal0.grad },
    uPlayerPos: curveUniforms.uPlayerPos, uCurvature: curveUniforms.uCurvature,
    // SELLOS (14-dic, cfg.sellos): la máscara es un atlas 2x2 (3 hierbas + 1 con flores); cada mata usa una casilla. Sin cfg.sellos, como siempre
    uSellos: { value: cfg.sellos ? 1 : 0 } };
  const VS = `varying vec2 vUv; varying vec3 vDA, vDM, vDB, vFlor; varying float vD0; uniform float uSellos;
    uniform float uTime, uWind, uCurvature, uGrad, uPeriodo; uniform vec2 uCrush; uniform vec3 uCar, uPlayerPos, uSun, uA0, uA1, uB; uniform vec4 uBand; uniform sampler2D uMap, uLut;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-10; return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x); }
    vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }
    vec3 filmic(vec3 v){ vec3 t=clamp((log2(max(v,vec3(1e-6)))+10.)/16.,0.,1.); return vec3(texture2D(uLut,vec2(t.r,.5)).r,texture2D(uLut,vec2(t.g,.5)).g,texture2D(uLut,vec2(t.b,.5)).b); }
    void main(){ vUv = uv; vec3 iT = instanceMatrix[3].xyz;
      // DISOLUCIÓN por distancia al coche: cada mata tiene un número fijo r; el nivel solo se ve si r < tIn y r >= tOut. Entre niveles (mismas posiciones) cada mata se ve en UNO solo y sin cambiar de tamaño
      float dF = length(iT.xz - uCar.xz), r = h21(iT.xz * 0.37 + 5.3), tIn = smoothstep(uBand.x, uBand.y, dF), tOut = smoothstep(uBand.z, uBand.w, dF);
      float vis = (1.0 - step(tIn, r)) * step(tOut, r); vec3 pp = position * vis;
      if (uSellos > 0.5) {
        // corros de flores: solo donde toca la mancha, y allí una de cada tres matas; el resto reparte las tres hierbas
        float corro = sin(iT.x * 0.21 + 1.7) * sin(iT.z * 0.17 - 0.4) + 0.5 * sin((iT.x + iT.z) * 0.09), rc = h21(iT.xz * 1.91 + 2.7);
        float cas = (corro > 0.45 && h21(iT.zx * 0.83 + 9.1) < 0.2) ? 3.0 : floor(rc * 2.999);
        vUv = (uv * 0.99 + 0.005 + vec2(mod(cas, 2.0), floor(cas * 0.5))) * 0.5;
        float tono = sin(iT.x * 0.077 - 2.0) + sin(iT.z * 0.063 + 1.0);
        vFlor = tono > 0.5 ? vec3(1.0, 0.82, 0.22) : tono < -0.5 ? vec3(0.78, 0.66, 0.96) : vec3(0.97, 0.95, 0.86);
      } else vFlor = vec3(1.0);
      float w = pow(uv.y, 2.0), s2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
      // normal de sombreado POR MECHÓN: casi vertical, inclinada 0-43 grados con azimut aleatorio (como la demo)
      float a1 = h21(iT.xz * 0.731), a2 = h21(iT.zx * 1.377 + 3.1), a3 = h21(iT.xz * 2.113 + 7.7), a4 = h21(iT.zx * 0.419 + 1.9);
      vec2 g = vec2((a1 + a2 + a3) / 3.0 - 0.5, (a4 + a2 * 0.5 + a1 * 0.5) / 2.0 - 0.5) * 2.6;
      vec2 lf = vec2(sin(iT.x * 0.043 + 1.3) + sin(iT.z * 0.051 - 0.7), cos(iT.z * 0.047 + 2.1) + cos(iT.x * 0.039 - 1.1)) * 0.5;
      vec3 nn = normalize(vec3(g.x * 0.40 + lf.x * 0.30, 0.89, g.y * 0.40 + lf.y * 0.30));
      // VIENTO en OLAS que viajan por el campo; la luz cambia con la ola
      vec2 wd = vec2(0.62, 0.78); float ph = dot(iT.xz, wd);
      float wave = sin(ph * 0.085 - uTime * 1.25) * 0.6 + sin(ph * 0.19 + iT.z * 0.05 - uTime * 0.8) * 0.4, gust = 0.55 + 0.45 * sin(uTime * 0.35 + ph * 0.01);
      float sway = (wave * gust + 0.12 * sin(uTime * 3.3 + ph * 0.9)) * uWind; float vWave = wave * gust;
      vec3 wl = (transpose(mat3(instanceMatrix)) * vec3(wd.x, 0.0, wd.y)) / max(s2, 1e-4); pp += wl * sway * 0.38 * w; pp.y -= abs(sway) * 0.05 * w;
      // aplastado bajo y alrededor del coche
      vec2 dv = iT.xz - uCar.xz; float k = 1.0 - smoothstep(uCrush.y, uCrush.x, length(dv)); vec3 dw = normalize(vec3(dv.x, 0.0, dv.y) + vec3(0.0001));
      vec3 dl = (transpose(mat3(instanceMatrix)) * dw) / max(s2, 1e-4); pp += dl * k * w * 1.1; pp.y *= 1.0 - 0.6 * k * w;
      vec4 wp = modelMatrix * instanceMatrix * vec4(pp, 1.0);
      vec2 dd = wp.xz - uPlayerPos.xz; wp.y -= dot(dd, dd) * uCurvature;   // curvatura Animal Crossing del mundo
      gl_Position = projectionMatrix * viewMatrix * wp;
      // color de la hoja por vértice (paleta, mapa de manchas, HSV, degradado base->punta, curva Filmic); el fragmento solo mezcla 2 colores ya calculados
      float tm = texture2D(uMap, vec2(iT.x, -iT.z) / uPeriodo + vec2(2.6, 0.0)).r; vec3 A = mix(uA0, uA1, tm); vec3 hs = rgb2hsv(A); hs.y = clamp(hs.y * 1.1, 0.0, 1.0); A = hsv2rgb(hs);
      A *= mix(1.0, mix(0.5, 1.2, uv.y), uGrad); A = mix(A, uA1 * 1.25, uGrad * 0.3 * smoothstep(0.65, 1.0, uv.y));
      vDA = filmic(A); vDM = filmic(mix(A, uB, 0.43)); vDB = filmic(uB); vD0 = dot(nn, uSun) + vWave * 0.11; }`;
  const FS = `uniform sampler2D uMask; uniform float uSunK; uniform float uNoche, uSellos; varying vec2 vUv; varying vec3 vDA, vDM, vDB, vFlor; varying float vD0;
    void main(){ vec4 m = texture2D(uMask, vUv); if (m.a < 0.5) discard;
      float shade = m.r / max(m.a, 0.001); float d = clamp(vD0 + (shade - 0.65) * 0.55, 0.0, 1.0);   // tono plano de cada hoja (viene de la máscara)
      float x = clamp(0.8 * (4.62 / 3.14159265 * d * uSunK + 0.0509), 0.0, 1.0), f = 0.8607 * (1.0 - x);
      gl_FragColor = vec4(f < 0.43 ? mix(vDA, vDM, f / 0.43) : mix(vDM, vDB, (f - 0.43) / 0.43), 1.0);
      // en el atlas, las flores llevan el verde a cero: ahí va su color, no el de la hierba
      if (uSellos > 0.5) { float fl = clamp(1.0 - m.g / max(m.r, 0.001), 0.0, 1.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vFlor * (0.45 + 0.55 * shade) * (0.35 + 0.65 * min(uSunK, 1.0)), fl); }
      gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.36, 0.38, 0.58), uNoche); }`;
  const mats = [];
  const nuevoMat = () => { const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.assign({}, U, { uBand: { value: new THREE.Vector4() } }), vertexShader: VS, fragmentShader: FS }); mats.push(m); return m; };
  const MAT = [nuevoMat(), nuevoMat(), nuevoMat()], matAlta = nuevoMat();
  function bandas() { const [a, b] = P.b0, [c, d] = P.b1, [e, f] = P.fin; MAT[0].uniforms.uBand.value.set(-1e3, -999, a, b); MAT[1].uniforms.uBand.value.set(a, b, c, d); MAT[2].uniforms.uBand.value.set(c, d, e, f); matAlta.uniforms.uBand.value.set(-1e3, -999, 75, 95); }
  bandas();
  // ---------- campos de reparto ----------
  const hs = (i, j) => { const k = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return k - Math.floor(k); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v; };
  const mancha = (x, z) => 0.62 * vn(x * C.escalaManchas, z * C.escalaManchas) + 0.38 * vn(x * C.escalaManchas * 2.7 + 9, z * C.escalaManchas * 2.7 + 4);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const huellas = rocas.map((r) => ({ x: r.x, z: r.z, r: r.r, alto: r.alto || 0 })), altas = huellas.filter((r) => r.alto >= 4), sp = spawn || { x: 0, z: 0 };
  // CAMPOS PRECALCULADOS (rejilla de 2 m, una sola vez al cargar): distancia a caminos / río / rocas, pendiente y la MÁSCARA DE ZONAS de hierba
  const GN = 320, GC = 2, GH = 320, G1 = GN + 1, gDp = new Float32Array(G1 * G1), gSl = new Float32Array(G1 * G1), gRv = new Float32Array(G1 * G1), gRk = new Float32Array(G1 * G1), base = new Float32Array(G1 * G1), gZ = new Float32Array(G1 * G1), okA = new Uint8Array(G1 * G1), natA = new Uint8Array(G1 * G1);
  const enPuente = (x, z) => puente && Math.abs(x - puente.x) < (puente.ancho || 4) * 0.5 + 3 && z > puente.zA - 4 && z < puente.zB + 4;
  for (let j = 0; j < G1; j++) for (let i = 0; i < G1; i++) {
    const x = -GH + i * GC, z = -GH + j * GC, k = j * G1 + i;
    gDp[k] = utils.pathDistance ? utils.pathDistance(x, z) : 99; gSl[k] = utils.slopeAt ? utils.slopeAt(x, z) : 0; gRv[k] = utils.dRiver ? utils.dRiver(x, z) : 99;
    let m = 99; for (const r of huellas) { const d = Math.hypot(x - r.x, z - r.z) - r.r; if (d < m) m = d; } gRk[k] = m;
    const dp = gDp[k] - C.anchoCamino, ok = dp >= 0 && gRv[k] >= 5 && gSl[k] <= 0.75 && m >= 0 && !enPuente(x, z) && Math.hypot(x - sp.x, z - sp.z) >= C.claroSalida && h(x, z) >= (C.alturaMin ?? 0.3);
    okA[k] = gRv[k] >= 2 && gSl[k] <= 1.2 && !enPuente(x, z) && h(x, z) >= (C.alturaMin ?? 0.3) ? 1 : 0;   /* con el pincel manda el usuario: vale sobre camino, claro de salida y rocas; no en agua, puente ni cuestas muy fuertes */
     natA[k] = ok && (mancha(x, z) >= C.zonaUmbral || dp < C.pasillo || (C.extra && C.extra(x, z))) ? 1 : 0;   // macizos por ruido + tiras a los lados de los caminos
  }
  // pincel del editor: C.pincel(x, z) -> 1 = hierba aquí (si el sitio vale: no camino, agua, roca, pendiente), -1 = sin hierba, 0 = lo natural
  function mezclarZonas() {
    for (let j = 0; j < G1; j++) for (let i = 0; i < G1; i++) { const k = j * G1 + i, p = C.pincel ? C.pincel(-GH + i * GC, -GH + j * GC) : 0; base[k] = p > 0 ? okA[k] : p < 0 ? 0 : natA[k]; }
    for (let j = 0; j < G1; j++) for (let i = 0; i < G1; i++) { let s = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= G1 || jj >= G1) continue; s += base[jj * G1 + ii]; n++; } gZ[j * G1 + i] = s / n; }   // borde suave (el contorno 0,5 es el límite de la hierba)
  }
  mezclarZonas();
  const samp = (g, x, z) => { let fx = (x + GH) / GC, fz = (z + GH) / GC; fx = Math.max(0, Math.min(GN - 1e-3, fx)); fz = Math.max(0, Math.min(GN - 1e-3, fz)); const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * G1 + i;
    return (g[k] * (1 - tx) + g[k + 1] * tx) * (1 - tz) + (g[k + G1] * (1 - tx) + g[k + G1 + 1] * tx) * tz; };
  const zonaTex = new THREE.DataTexture(Uint8Array.from(gZ, (v) => Math.round(v * 255)), G1, G1, THREE.RedFormat, THREE.UnsignedByteType); zonaTex.magFilter = zonaTex.minFilter = THREE.LinearFilter; zonaTex.wrapS = zonaTex.wrapT = THREE.ClampToEdgeWrapping; zonaTex.needsUpdate = true;
  carpetUniforms.tZona.value = zonaTex;
  function recalcular() { mezclarZonas(); zonaTex.image.data.set(Uint8Array.from(gZ, (v) => Math.round(v * 255))); zonaTex.needsUpdate = true; liberar(); }   // tras cambiar el pincel: rehace las zonas y los parches
  const libre = (x, z, y) => y >= (C.alturaMin ?? 0.3) && samp(gDp, x, z) >= C.anchoCamino && samp(gRv, x, z) >= 5 && samp(gSl, x, z) <= 0.75 && samp(gRk, x, z) >= 0 && !enPuente(x, z) && Math.hypot(x - sp.x, z - sp.z) >= C.claroSalida;
  function campo(x, z, y, rn) {   // escala de la mata en (x, z), o 0 si ahí no hay hierba: ALFOMBRA dentro de la zona; fuera, alguna mata suelta (pequeña) cerca de los macizos
    const [e0, e1] = P.escala;
    if (samp(gZ, x, z) > 0.5) { const f = vn(x * 0.045 + 31, z * 0.045 + 17); return (e0 + (e1 - e0) * Math.pow(f, 1.2)) * (0.92 + 0.16 * rn()); }
    if (mancha(x, z) >= C.zonaUmbral - 0.1 && rn() < C.sueltas && libre(x, z, y)) return (e0 * 0.6 + 0.3 * rn()) ;
    return 0;
  }
  // ---------- parches: datos por parche (una vez) y mallas por nivel (según la distancia) ----------
  const patches = new Map(), dummy = new THREE.Object3D(); let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (a, b) => { let k = (a * 374761393 + b * 668265263) | 0; k = (k ^ (k >>> 13)) * 1274126177; return ((k ^ (k >>> 16)) >>> 0); };
  function datosParche(ix, iz) {
    seed = hash(ix, iz) % 2147483646 + 1; const cand = Math.round(P.dens * PN * PN), M = [];
    for (let i = 0; i < cand; i++) { const x = ix * PN + rnd() * PN, z = iz * PN + rnd() * PN, y = h(x, z), s = campo(x, z, y, rnd); if (s <= 0) { rnd(); rnd(); rnd(); continue; } M.push(x, y, z, rnd() * 6.2832, s, rnd() * TILT, rnd() * TILT); }
    return { M: Float32Array.from(M), n: M.length / 7, tiers: [null, null, null], dens: P.dens };
  }
  function malla(nivel, p) {
    const im = new THREE.InstancedMesh(GEO[nivel], MAT[nivel], p.n);
    for (let i = 0; i < p.n; i++) { const o = i * 7, M = p.M; dummy.position.set(M[o], M[o + 1] - 0.02, M[o + 2]); dummy.rotation.set(M[o + 5], M[o + 3], M[o + 6], 'YXZ'); dummy.scale.set(M[o + 4], M[o + 4] * (P.alto || 1), M[o + 4]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = true; im.receiveShadow = false; im.castShadow = false; im.name = 'hierba_anime'; scene.add(im); return im;
  }
  // MATAS ALTAS sueltas alrededor de cada roca alta (una sola vez): tarjetas estiradas en vertical (2,2-3,4 m)
  const altasMesh = [];
  for (const r of altas) {
    seed = hash(Math.round(r.x), Math.round(r.z)) % 2147483646 + 1; const R = Math.min(22, 9 + r.alto * 0.8), n = Math.round(C.altasDens * Math.PI * ((r.r + R) ** 2 - r.r ** 2)), M = [];
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.2832, d = r.r + 0.8 + Math.sqrt(rnd()) * R, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d, y = h(x, z);
      if (rnd() > 1 - smooth(0, R, d - r.r) || !libre(x, z, y)) { rnd(); rnd(); rnd(); continue; }
      M.push([x, y, z, rnd() * 6.2832, 0.9 + 0.5 * rnd(), 2.4 + 1.0 * rnd()]);
    }
    if (!M.length) continue; const im = new THREE.InstancedMesh(GEO[1], matAlta, M.length);
    M.forEach((e, i) => { dummy.position.set(e[0], e[1] - 0.02, e[2]); dummy.rotation.set(0, e[3], 0); dummy.scale.set(e[4], e[5], e[4]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = true; im.name = 'hierba_alta'; scene.add(im); altasMesh.push(im);
  }
  // ---------- color de la alfombra del terreno (el que ve el shader de la hierba, de lado a lado de la zona) ----------
  const lutAt = (v) => { const t = Math.min(1, Math.max(0, (Math.log2(Math.max(v, 1e-6)) + 10) / 16)) * (LUT_FILMIC.length - 1), i = Math.floor(t), j = Math.min(LUT_FILMIC.length - 1, i + 1); return LUT_FILMIC[i] * (1 - (t - i)) + LUT_FILMIC[j] * (t - i); };
  const aLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  function colorAlfombra(pal, K) {
    const x = Math.min(1, 0.8 * (4.62 / Math.PI * 0.55 * K + 0.0509)), f = 0.8607 * (1 - x), gr = 1 + (0.5 + 0.7 * 0.5 - 1) * pal.grad, out = [];
    for (const c of ['x', 'y', 'z']) { const a = (pal.A0[c] + pal.A1[c]) * 0.5 * gr; out.push(aLin(lutAt(a * (1 - f) + pal.B[c] * f)) * C.alfombraK); }
    return out;
  }
  let est = estacion, visible = est !== 'invierno', pend = 0, kLast = -1;
  function aplicarAlfombra(K) { const pal = PALETAS[est]; carpetUniforms.uZonaK.value = pal ? 1 : 0; if (pal) { const c = colorAlfombra(pal, K); carpetUniforms.uCarpet.value.set(c[0], c[1], c[2]); } kLast = K; }
  aplicarAlfombra(1); altasMesh.forEach((m) => { m.visible = visible; });
  function liberar() { patches.forEach((p) => p.tiers.forEach((m) => { if (m) { scene.remove(m); m.dispose(); } })); patches.clear(); }
  function setEstacion(e) {
    est = e; const pal = PALETAS[e]; visible = !!pal; altasMesh.forEach((m) => { m.visible = visible; });
    if (!pal) { liberar(); aplicarAlfombra(kLast < 0 ? 1 : kLast); return; }
    for (const m of [U, ...mats.map((q) => q.uniforms)]) { m.uA0.value.copy(pal.A0); m.uA1.value.copy(pal.A1); m.uB.value.copy(pal.B); m.uGrad.value = pal.grad; }
    aplicarAlfombra(kLast < 0 ? 1 : kLast);
  }
  function setCalidad(nombre) { if (!PRESETS[nombre] || nombre === calidad) return; calidad = nombre; Object.assign(P, PRESETS[nombre]); bandas(); liberar(); }   // recalcula parches con la nueva densidad
  function update(cam, car, dt, amb = {}) {
    U.uTime.value += dt; const f0 = car || cam; U.uCar.value.set(f0.x, f0.y || 0, f0.z); for (const m of mats) { m.uniforms.uTime.value = U.uTime.value; m.uniforms.uCar.value.copy(U.uCar.value); }
    if (amb.sunDir) U.uSun.value.copy(amb.sunDir).normalize();
    carpetUniforms.uNoche.value = amb.noche || 0;
    const K = (1 - 0.88 * (amb.noche || 0)) * (1 - 0.35 * (amb.lluvia || 0)); U.uSunK.value = K;
    if (amb.viento !== undefined) U.uWind.value = 0.8 + 0.5 * amb.viento;
    if (Math.abs(K - kLast) > 0.02) aplicarAlfombra(K);
    for (const m of mats) { m.uniforms.uSun.value.copy(U.uSun.value); m.uniforms.uSunK.value = K; m.uniforms.uWind.value = U.uWind.value; }
    if (!visible) return;
    // el centro es el COCHE (la cámara va detrás); cada parche pide las mallas de los niveles que se verán en su rango de distancias (con margen) y las quita cuando dejan de hacer falta
    const x = f0.x, z = f0.z, R = P.fin[1] + 6, a0 = P.b0, a1 = P.b1, DIAG = PN * 0.7072, want = new Set(), tIni = performance.now(); let hechos = 0; pend = 0;
    const lista = [];
    for (let ix = Math.floor((x - R) / PN); ix <= Math.ceil((x + R) / PN); ix++) for (let iz = Math.floor((z - R) / PN); iz <= Math.ceil((z + R) / PN); iz++) { const dc = Math.hypot((ix + 0.5) * PN - x, (iz + 0.5) * PN - z); if (dc <= R) lista.push([dc, ix, iz]); }
    lista.sort((a, b) => a[0] - b[0]);
    for (const [dc, ix, iz] of lista) {
      const k = ix + '|' + iz; want.add(k); let p = patches.get(k);
      if (!p) { if (hechos >= 1 && patches.size > 0 && performance.now() - tIni > 3) { pend++; continue; } p = datosParche(ix, iz); patches.set(k, p); hechos++; }
      if (!p.n) continue;
      const lo = dc - DIAG, hi = dc + DIAG, need = [lo < a0[1], hi > a0[0] && lo < a1[1], hi > a1[0] && lo < P.fin[1]];
      for (let t = 0; t < 3; t++) { if (need[t] && !p.tiers[t]) p.tiers[t] = malla(t, p); else if (!need[t] && p.tiers[t]) { scene.remove(p.tiers[t]); p.tiers[t].dispose(); p.tiers[t] = null; } }
    }
    for (const [k, p] of patches) if (!want.has(k) && !(pend > 0)) { p.tiers.forEach((m) => { if (m) { scene.remove(m); m.dispose(); } }); patches.delete(k); }
  }
  function estadisticas() { let inst = 0, tris = 0; patches.forEach((p) => p.tiers.forEach((m, t) => { if (m) { inst += m.count; tris += m.count * TRIS[t]; } })); altasMesh.forEach((m) => { if (m.visible) { inst += m.count; tris += m.count * TRIS[1]; } }); return { parches: patches.size, mechones: inst, tris, estacion: est, visible, pendientes: pend, altas: altasMesh.length, calidad }; }
  return { update, setEstacion, setCalidad, estadisticas, liberar, recalcular, porque: (x, z) => ({ camino: +samp(gDp, x, z).toFixed(1), caminoMin: C.anchoCamino, rio: +samp(gRv, x, z).toFixed(1), pend: +samp(gSl, x, z).toFixed(2), roca: +samp(gRk, x, z).toFixed(1), puente: !!enPuente(x, z), salida: +Math.hypot(x - sp.x, z - sp.z).toFixed(1), alto: +h(x, z).toFixed(2), alturaMin: C.alturaMin ?? 0.3 }), uniforms: U, config: P, cfg: C, zona: (x, z) => samp(gZ, x, z), get estacion() { return est; }, get calidad() { return calidad; } };
}

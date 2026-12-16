// MUNDO EN BRUTO (4-dic, mapa aprobado): terreno con alturas, hondonada, circuitos de puentes colocados y bloques lisos.
// Sirve para probar distancias, si se entiende por dónde ir, dónde se atasca el coche y si el cedro se ve.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCrawler, GRAVITY, setProfile } from '../public/js/crawlerVehicle.js';
import { loadFj40Model } from '../public/js/fj40-model.js';
import { createInput } from '../public/js/input.js';
import { crearIntro } from './intro.js';
import { crearBrujula } from './brujula.js';
import { crearFinal } from './final.js';
import { crearChicharras } from './chicharras.js';
import './pantalla.js';
import { crearEscena, plantasEscena } from './escena.js';
import { crearMando, opacidadMando, ponerOpacidadMando } from './mando2.js';
import * as A from './aspecto.js';
import { crearAgua } from './agua.js';
import { uViva, mojar, fotografiar } from './aguaViva.js';
import { bloque, crearBloques, tierraCols } from './bloques.js';
import { patchCurvature } from '../public/js/curvedWorld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leerCOL, crearColliders, estadoRuta, avanzarRuta, latigazo, rocasDe, ondaPuente } from '../prueba-puentes/circuito.js';
import * as T from './terreno.js';
import { crearMuestra } from './muestra.js';
import { crearZona1 } from './zona1.js';
import { crearZona2 } from './zona2.js';
import { crearEscala } from './escala.js';
import { crearExtras, crearCamaraDinamica, COLORES } from './extras.js';
import { prepararCocheFinal } from './coche-final.js';
import { crearRayasYPolvo } from './coche-rayas.js';      // 12-dic: el coche como quedó en el visor
import { crearSonido } from '../public/js/sonidoRC.js';
import { crearGolpes } from './golpes.js';
import { crearEditor } from './editor.js';
import { crearRampaInicio } from './rampa-inicio.js';
import { crearLucesNoche } from './luces-noche.js';
import { unirCoche } from './unir-coche.js';
import { crearCielo } from './cielo.js';
import { crearDetalles } from './detalles.js';
import { crearSombras } from './sombras.js';
import { crearEquipo } from './equipo.js';
import { crearSuave } from './suave.js';
import { crearEspuma } from './espuma.js';

const $ = (id) => document.getElementById(id);
const DT = 1 / 120, KIT = '../ASSETS/retos/puentes/kit/';
addEventListener('error', (e) => { $('info').textContent = 'Error: ' + e.message; document.body.classList.add('con-datos'); });
addEventListener('unhandledrejection', (e) => { $('info').textContent = 'Error: ' + e.reason; document.body.classList.add('con-datos'); });

await window.avance?.(8);
await RAPIER.init();
setProfile('fj40');
const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 }); world.timestep = DT;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
A.prepararRenderer(renderer);
const CIELO = 0xbfe0ee;
const scene = new THREE.Scene(); scene.background = new THREE.Color(CIELO); scene.fog = new THREE.Fog(CIELO, 90, 340);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
const hemi = new THREE.HemisphereLight(0xdcefff, 0x6f7a4a, 1.5); scene.add(hemi);
const sol = new THREE.DirectionalLight(0xfff2da, 2.2); sol.castShadow = true; sol.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
Object.assign(sol.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.16;
scene.add(sol, sol.target);
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

const kit = await fetch(KIT + 'kit.json').then((r) => r.json());
const circuitos = T.colocarCircuitos(kit), vias = T.caminos(circuitos);
const muestra = new URLSearchParams(location.search).has('muestra') ? crearMuestra() : null;      // ?muestra=1: rincón de prueba de las rocas nuevas
if (muestra) muestra.base(T.crearAltura(circuitos)(muestra.S.x, muestra.S.z));
const z1 = muestra ? null : crearZona1(circuitos);      // la zona 1 entera con el terreno nuevo
const altura = T.crearAltura(circuitos, muestra?.altura, z1);

// ---------------------------------------- caminos, regatos (líneas en planta)
const regatos = T.regatos(circuitos);
const sendas = [...T.SENDAS.map((s) => s.p), T.rutaMirador];
const nivelAgua = (x, z) => { if (muestra && muestra.dentro(x, z)) return muestra.nivelAgua(x, z); const n = T.nivelAgua(x, z); return n > -50 ? n : altura.nivelRio(x, z); };
const lineas = [...vias.paseo, vias.escalada, vias.atajo, vias.noche];
const muestrear = (lista, cada) => {
  const out = [lista[0]];
  for (let i = 1; i < lista.length; i++) { const a = lista[i - 1], b = lista[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / cada)); for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return out;
};
const puntosVia = lineas.flatMap((l) => muestrear(l, 2));

await window.avance?.(14);
// ---------------------------------------- terreno (la misma malla se ve y se pisa)
const trozosVista = [];                   // lo que se puede apagar cuando queda tras el horizonte curvo
let hMalla, terrenoMalla, terrenoCol;
{
  const n = 252, paso = (T.MEDIO * 2) / n, pos = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -T.MEDIO + i * paso, z = -T.MEDIO + j * paso; pos.push(x, altura(x, z), z); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  terrenoCol = world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx)).setFriction(1.2)).handle;
  const tramos = [...lineas, ...T.SENDAS.filter((s) => s.tipo === 'tierra').map((s) => s.p), T.rutaMirador].flatMap((l) => muestrear(l, 1.2)), agua2 = regatos.flatMap((l) => muestrear(l, 1.2));
  const dePista = [...T.SENDAS.filter((s) => s.tipo === 'tierra').map((s) => s.p), T.rutaMirador].flatMap((l) => muestrear(l, 1.2));
  const dePiedra = T.SENDAS.filter((s) => s.tipo === 'roca').flatMap((s) => muestrear(s.p, 1.2));
  const cerca = (lista, x, z) => lista.reduce((m, p) => Math.min(m, (p[0] - x) ** 2 + (p[1] - z) ** 2), 1e9) ** 0.5;
  const ruido = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.23 + 1.7 * Math.sin(z * 0.11)) * Math.cos(z * 0.19 + 1.3 * Math.sin(x * 0.13));
  const pesos = (x, z, y, pend) => {
    if (muestra && muestra.dentro(x, z)) return muestra.pesos(x, z);
    const roca = Math.max(0, Math.min(1, (pend - 0.5) / 0.4)), zona = T.zona(x, z);
    const charcaE = Math.hypot((x - T.CHARCA.x) / T.CHARCA.rx, (z - T.CHARCA.z) / T.CHARCA.rz);
    let tierra = Math.max(0, Math.min(1, (3.2 - cerca(tramos, x, z)) / 1.4), Math.min(1, (5.2 - cerca(agua2, x, z)) / 1.5), charcaE < 1.4 ? 1 : 0), piedra = roca;
    if (z1 && zona === 0) {      // zona 1 nueva: pistas de tierra, cuestas de tierra (algunas colinas de roca), cortados de roca en el borde
      const r = Math.hypot(x, z), a = Math.atan2(z, x) / T.G, cuestaT = Math.max(0, Math.min(1, (pend - 0.4) / 0.35)), orilla = r > T.borde(a) - 6 || r < T.hondo(a) + 4;
      const deRoca = orilla || T.COLINAS.some((c) => c.roca && Math.hypot(x - c.x, z - c.z) < c.R * 1.15);
      const camino = Math.max(0, Math.min(1, (3.4 - cerca(dePista, x, z)) / 1.3));
      const rocaAqui = deRoca ? cuestaT * 0.85 * (1 - camino) : 0;
      tierra = Math.max(tierra, deRoca ? 0 : cuestaT, camino);
      return [Math.max(0, 1 - tierra - rocaAqui), tierra * (1 - rocaAqui), rocaAqui];
    }
    if (zona === 1) { const p = ruido(x, z); piedra = Math.max(piedra, p * 0.8); tierra = Math.max(tierra, (1 - p) * 0.8); }
    if (zona === 1 && Math.max(0, Math.min(1, (3.4 - cerca(dePista, x, z)) / 1.3)) > 0.5) return [0, 1, 0];      // 10-dic (el autor): la gravilla se ve igual al entrar en la montaña
    if (zona === 2) tierra = Math.max(tierra, ruido(x * 0.7, z * 0.7) * 0.45);
    if (zona === 0) {                                   // colinas: roca en las cuestas, calvas de tierra, y caminos de piedra
      const alto = Math.min(1, T.relieve(x, z) / 1.5), calva = ruido(x * 0.9 + 20, z * 0.9);
      const camino = Math.max(0, Math.min(1, (3.4 - cerca(dePista, x, z)) / 1.3));
      piedra = Math.max(roca, alto * Math.min(1, Math.max(0, (pend - 0.6) / 0.35)), Math.min(1, (3.4 - cerca(dePiedra, x, z)) / 1.3)) * (1 - camino);   // la pista se ve siempre, también en la cuesta
      tierra = Math.max(tierra, alto * Math.min(1, Math.max(0, (pend - 0.28) / 0.3)), alto * Math.max(0, calva - 0.55) * 1.8);
      if (camino > 0.5) return [0, 1, 0];
    }
    return [zona === 1 ? 0 : Math.max(0, 1 - tierra - piedra), tierra * (1 - roca), piedra];
  };
  const hecho = A.terrenoPintado({ n, medio: T.MEDIO, pos, idx, pesos, altura });
  hMalla = hecho.hMalla; terrenoMalla = hecho.malla;
  const g = terrenoMalla.geometry, TR = 6, lado = n / TR;
  for (let tj = 0; tj < TR; tj++) for (let ti = 0; ti < TR; ti++) {        // en 36 trozos: lo que no se ve no se dibuja
    const ix = [];
    for (let j = tj * lado; j < (tj + 1) * lado; j++) for (let i = ti * lado; i < (ti + 1) * lado; i++) ix.push(...idx.slice((j * n + i) * 6, (j * n + i) * 6 + 6));
    const t = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'wts']) t.setAttribute(k, g.getAttribute(k));
    t.setIndex(ix);
    const caja = new THREE.Box3(), v = new THREE.Vector3(); for (const k of ix) caja.expandByPoint(v.fromBufferAttribute(g.getAttribute('position'), k));
    t.boundingBox = caja; t.boundingSphere = caja.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(t, terrenoMalla.material); m.receiveShadow = true; m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; m.userData.terreno = true; trozosVista.push(m);
  }
}
if (z1) {
  const antes = terrenoMalla.material.onBeforeCompile;
  terrenoMalla.material.onBeforeCompile = (shader, r) => {
    antes(shader, r);
    // 8-dic (el autor: «sombras raras a picos»): el corte duro de tonos del estilo anime, en las cuestas suaves del suelo, dibujaba manchas
    // oscuras con borde de sierra. SOLO en el suelo el paso de un tono a otro es gradual; rocas y coche siguen igual.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/dotNL = dotNL < [\d.]+ \? 0\.0 : \( dotNL < [\d.]+ \? ([\d.]+) : 1\.0 \);/,
      'dotNL = smoothstep( 0.02, 0.24, dotNL ) * mix( $1, 1.0, smoothstep( 0.25, 0.75, dotNL ) );'));
    shader.fragmentShader = shader.fragmentShader.replace('mix( vec3( 0.22, 0.22, 0.36 ), vec3( 0.46, 0.42, 0.55 )', 'mix( vec3( 0.17, 0.17, 0.25 ), vec3( 0.34, 0.32, 0.41 )');      // roca pintada (paredones) del mismo gris lila que las rocas sueltas (5-dic)
    shader.fragmentShader = shader.fragmentShader.replace('outgoingLight = mix( outgoingLight, uCarpet, zk );', `#if NUM_DIR_LIGHTS > 0
      float relieveLuz = dot( normal, directionalLights[ 0 ].direction ) - dot( normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), directionalLights[ 0 ].direction );
    #else
      float relieveLuz = 0.0;
    #endif
    float sombraSol = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow ds = directionalLightShadows[ 0 ];
      sombraSol = getShadow( directionalShadowMap[ 0 ], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    #endif
    vec3 antesSombra = outgoingLight;
    outgoingLight = mix( outgoingLight * vec3( 0.9, 1.0, 1.25 ) + vec3( 0.006, 0.018, 0.05 ), outgoingLight, sombraSol );      // sombra azulada de anime
    outgoingLight = max( outgoingLight, diffuseColor.rgb * vec3( 0.46, 0.6, 0.98 ) + vec3( 0.012, 0.028, 0.08 ) );      // suelo de las sombras: nunca azul marino cerrado, el color se sigue leyendo
    outgoingLight = mix( outgoingLight, antesSombra, vWts.z * 0.75 );      // los cortados de roca apenas se tiñen de azul
    vec3 alfombra = uCarpet * clamp( 1.0 + relieveLuz * 1.0, 0.72, 1.3 );
    outgoingLight = mix( outgoingLight, mix( alfombra * vec3( 0.46, 0.39, 0.55 ), alfombra, sombraSol ), zk );      // 5-dic: en la hierba la sombra es el MISMO color más oscuro (con azul sumado el amarillo quedaba gris)
    outgoingLight *= mix( vec3( 1.0 ), vec3( 0.38, 0.42, 0.62 ), uNoche );      // 12-dic: de noche el campo se apaga (el brillo mínimo de arriba no depende de la luz)
    // noche cerrada: casi negro, y los faros devuelven el color al suelo que tienen delante
    { vec3 conLuz = outgoingLight; vec2 r = vWxz - uFaroP.xz; float d = dot( r, uFaroD ) / uFaroL, l = abs( r.x * uFaroD.y - r.y * uFaroD.x ), medio = ( 1.0 + clamp( d, 0.0, 1.0 ) * uFaroL * 0.3 ) * uFaroW;
      float cono = smoothstep( -0.1, 0.25, d ) * ( 1.0 - smoothstep( 0.45, 1.15, d ) ) * ( 1.0 - smoothstep( medio * 0.35, medio * 1.5, l ) );
      outgoingLight = conLuz * mix( vec3( 1.0 ), vec3( 0.13, 0.14, 0.22 ), uHonda ) + ( conLuz * 1.3 + mix( diffuseColor.rgb, uCarpet, zk ) * vec3( 0.5, 0.4, 0.27 ) ) * cono * uFaroI * uHonda; }`);
    shader.fragmentShader = 'uniform float uHonda; uniform vec3 uFaroP; uniform vec2 uFaroD; uniform float uFaroL; uniform float uFaroI; uniform float uFaroW;\n' + shader.fragmentShader;
  };
  terrenoMalla.material.customProgramCacheKey = () => 'curved-splat-relieve-sombra-azul6';
}
// cintas pegadas al suelo: caminos y regatos
const cinta = (lista, ancho, sube, color) => {
  const p = muestrear(lista, 1.6), v = [], ix = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    const w = ancho / 2 * (1 + 0.14 * Math.sin(i * 0.37) + 0.08 * Math.sin(i * 0.91));
    for (const s of [1, 0, -1]) { const x = q[0] + nx * w * s, z = q[1] + nz * w * s; v.push(x, altura(x, z) + sube, z); }
    if (i < p.length - 1) { const k = i * 3; for (const o of [0, 1]) ix.push(k + o, k + o + 1, k + o + 3, k + o + 1, k + o + 4, k + o + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, color); m.receiveShadow = true; scene.add(m);
};
const AGUA = crearAgua();
regatos.forEach((r, k) => {
  const limpio = !!z1 && k < 3;
  const puntos = muestrear(r, 1.2).filter((p) => Math.hypot(...p) > T.hondo(Math.atan2(p[1], p[0]) / T.G) - 3);
  scene.add(AGUA.rio(puntos, (x, z) => 3.6 + 4.6 * altura.cauce(x, z), (x, z) => { if (z1 && T.zona(x, z) === 0) return z1.superficie(x, z, altura.liso(x, z)); const m = altura.cauce(x, z); return altura(x, z) + 0.9 * m - 0.35 * m + 0.14 * (1 - m); }, limpio ? (x, z) => hMalla(x, z) : altura, limpio));
});
// dentro de la hondonada siguen hasta la charca por el suelo
regatos.forEach((r) => { const puntos = muestrear(r, 1.2).filter((p) => Math.hypot(...p) <= T.hondo(Math.atan2(p[1], p[0]) / T.G) - 2); if (puntos.length > 1) scene.add(AGUA.rio(puntos, () => 3.6, (x, z) => altura(x, z) + 0.12, altura)); });
// charca y paso hondo
{
  const c = new THREE.RingGeometry(0.001, 1.1, 60, 18).rotateX(-Math.PI / 2).scale(T.CHARCA.rx, 1, T.CHARCA.rz).translate(T.CHARCA.x, T.AGUA_CHARCA, T.CHARCA.z); scene.add(AGUA.balsa(c, altura));
  const o = T.polar(T.BAJADA.a, 82), h = new THREE.PlaneGeometry(44, 20, 30, 14).rotateX(-Math.PI / 2).rotateY(-T.BAJADA.a * T.G).translate(o[0], T.AGUA_HONDA, o[1]); scene.add(AGUA.balsa(h, altura));
}
// rampas de tronco (atajos): en esta prueba se pueden usar siempre
const solidas = [];
const caja = (w, h, d, color, pos, q, colisiona = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 2), 1, Math.ceil(d / 2)), lambert(color)); m.position.copy(pos); if (q) m.quaternion.copy(q); m.castShadow = m.receiveShadow = true; scene.add(m);
  if (colisiona) world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(m.position.x, m.position.y, m.position.z).setRotation(m.quaternion).setFriction(1.3));
  return m;
};
for (const t of T.TRONCOS) {
  const a = new THREE.Vector3(t.p0[0], t.y0 - 0.1, t.p0[1]), b = new THREE.Vector3(t.p1[0], altura(t.p1[0], t.p1[1]) + 0.15, t.p1[1]), d = b.clone().sub(a), largo = d.length();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(d, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
  const centroT = a.clone().add(b).multiplyScalar(0.5).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(q), -0.35);
  caja(t.ancho, 0.7, largo + 1, 0x9a6b3f, centroT, q);
}

await window.avance?.(30);
// ---------------------------------------- circuitos de puentes
const cols = {}, mallas = {}, loader = new GLTFLoader();
await Promise.all(Object.entries(kit.piezas).map(async ([n, d]) => {
  const buf = await fetch(KIT + d.archivo).then((r) => r.arrayBuffer());
  cols[n] = leerCOL(buf);
  const gltf = await loader.parseAsync(buf, '');
  const quitar = []; gltf.scene.traverse((o) => { if (o.name.startsWith('COL_')) quitar.push(o); else if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  quitar.forEach((o) => o.removeFromParent());
  mallas[n] = gltf.scene;
}));
const estiradas = {};
function patasEstiradas(nombre, sy) {      // las patas largas se alargan solo por debajo
  const base = (nombre.endsWith('alta') ? 2 : 1) * kit.nivel - 0.36, h = base * sy, clave = nombre + h.toFixed(2);
  if (!estiradas[clave]) {
    const g = estiradas[clave] = mallas[nombre].clone();
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = o.geometry.clone(); const a = o.geometry.getAttribute('position');
      for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setY(i, h < 1 ? y * sy : y > base - 0.5 ? y + h - base : y * (h - 0.5) / (base - 0.5)); }
      o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
    });
  }
  return estiradas[clave].clone();
}
// 10-dic (editor, modo Quitar): rocas fijas de los circuitos y de las lomas marcadas por el autor; se saltan al colocarlas (así tampoco tienen colisión)
const QUITA_FIJAS = new Set(), fijasReg = [];
try { let q = {}; try { q = await (await fetch(new URL('./editor_quitar.json', import.meta.url), { cache: 'no-store' })).json(); } catch (_) { /* */ } if (!((q.rocas || []).length + (q.objetos || []).length + (q.fijas || []).length)) { const l = localStorage.getItem('rc_editor_quitar'); if (l) q = JSON.parse(l); } (q.fijas || []).forEach((k) => QUITA_FIJAS.add(k)); } catch (_) { /* sin lista */ }
const listasRocas = circuitos.map((c) => (c.datos.rocas || c.datos.enRoca ? rocasDe(c.local, c.datos.rocas || c.local.tramos.length, c.k + 1) : []));
const tiposRoca = {}, matRoca = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
await Promise.all([...new Set(listasRocas.flat().map((r) => r.tipo))].map(async (t) => {
  const g = await loader.loadAsync('./assets/rocas/ROCA_' + t + '.glb'); g.scene.updateMatrixWorld(true);
  const ver = [], col = []; g.scene.traverse((o) => { if (o.isMesh) (o.name.startsWith('COL_') ? col : ver).push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
  const cj = new THREE.Box3(); ver.forEach((x) => { x.computeBoundingBox(); cj.union(x.boundingBox); });
  tiposRoca[t] = { ver, col: col.length ? col : ver, alto: cj.max.y, ancho: Math.max(cj.max.x - cj.min.x, cj.max.z - cj.min.z) };
}));
const puntosCircuito = [];
await Promise.all([...new Set(T.ROCAS_Z1.map((r) => r[2]))].filter((t) => !tiposRoca[t]).map(async (t) => {
  const g = await loader.loadAsync('./assets/rocas/ROCA_' + t + '.glb'); g.scene.updateMatrixWorld(true);
  const ver = [], col = []; g.scene.traverse((o) => { if (o.isMesh) (o.name.startsWith('COL_') ? col : ver).push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
  const cj = new THREE.Box3(); ver.forEach((x) => { x.computeBoundingBox(); cj.union(x.boundingBox); });
  tiposRoca[t] = { ver, col: col.length ? col : ver, alto: cj.max.y, ancho: Math.max(cj.max.x - cj.min.x, cj.max.z - cj.min.z) };
}));
const matMusgo = new Map();
const pintarMusgo = (est) => matMusgo.forEach((m) => m.color.set(est === 'verano' ? 0xc4a24c : 0x86b45e));      // en verano el musgo está seco
const rocas = new Set(), fijos = new THREE.Group(), arriba = new THREE.Vector3(0, 1, 0);
const piezasW = [], patasW = [];
const cuerda = new THREE.MeshLambertMaterial({ color: 0xb09566 }), matMeta = new THREE.MeshLambertMaterial({ color: 0xc8442f });

// Se monta cada circuito "en llano" (como en la prueba de puentes) y después se gira y se lleva a su sitio entero.
for (const c of circuitos) {
  const g = new THREE.Group(), circ = c.local, misRocas = [], grupos = [];
  fijos.add(g);
  const rio = c.datos.arroyo ? new THREE.CatmullRomCurve3(c.datos.arroyo.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(500) : [];
  const enAgua = (x, z) => rio.some((p) => Math.hypot(p.x - x, p.z - z) < 3.1);
  const enRocaSet = new Set(c.datos.enRoca || [...Array(c.datos.rocas || 0).keys()]);
  const patas = [];
  circ.patas.forEach((p, i) => { if (enAgua(p.pos[0], p.pos[2])) return; patas.push({ ...p, enRoca: enRocaSet.has(p.i) }); patasW.push(c.mundo.patas[i]); });
  piezasW.push(...c.mundo.piezas);
  const ponerPieza = (p) => {
    const esPata = p.nombre.startsWith('KIT_patas');
    const m = esPata ? patasEstiradas(p.nombre, p.sy) : mallas[p.nombre].clone(); m.position.set(...p.pos); m.rotation.y = p.rumbo; if (p.sy && !esPata) m.scale.y = p.sy; g.add(m);
    if (p.ramal) m.traverse((o) => { if (!o.isMesh) return; o.material = matMusgo.get(o.material) || matMusgo.set(o.material, o.material.clone()).get(o.material); o.material.color.set(0x86b45e); o.material.userData.musgo = true; });      // madera con musgo: resbala
  };
  circ.piezas.forEach((p) => { if (p.nombre !== 'KIT_colgante' && !kit.piezas[p.nombre].vaiven) ponerPieza(p); });
  const tablillas = [[], [], []];      // se funden en una malla por tono
  for (const k of circ.cunas || []) {      // juntas giradas: tablas en abanico que cierran el hueco de fuera
    const quiebro = k.despues - k.antes, n = 3;
    const borde = (h, ancho, d) => [k.pos[0] + Math.sin(h) * ancho + Math.cos(h) * d, k.pos[1], k.pos[2] + Math.cos(h) * ancho - Math.sin(h) * d];
    const lado = quiebro > 0 ? 1 : -1;      // el hueco queda por el lado de fuera del giro
    for (let i = 0; i < n; i++) {
      const h0 = k.antes + quiebro * i / n, h1 = k.antes + quiebro * (i + 1) / n;
      const esq = [borde(h0, -0.5 * lado, 0), borde(h0, 1.6 * lado, 0), borde(h1, 1.6 * lado, 0), borde(h1, -0.5 * lado, 0)];
      const v = []; for (const baja of [0.012, 0.13]) for (const e of esq) v.push(e[0], e[1] - baja - i * 0.004, e[2]);
      const caras = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(caras.flatMap((j) => v.slice(j * 3, j * 3 + 3)), 3)); geo.computeVertexNormals();
      tablillas[i].push(geo);
      const enMundo = esq.flatMap((e) => c.aMundo([e[0], e[1] - 0.012, e[2]]));
      world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(enMundo), new Uint32Array([0, 1, 2, 0, 2, 3])).setFriction(1.2));
    }
  }
  tablillas.forEach((lista, i) => {
    if (!lista.length) return;
    const m = new THREE.Mesh(mergeGeometries(lista), new THREE.MeshLambertMaterial({ color: [0x6b4426, 0x7a5130, 0x5d3a20][i], side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; g.add(m);
  });
  // rocas del circuito
  const rayo = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0), o3 = new THREE.Vector3(), paso3 = [];
  for (const eje of [circ.eje, circ.ramal || []]) for (let i = 0; i < eje.length; i++) {
    const a = eje[Math.max(0, i - 1)], b = eje[Math.min(eje.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, rx = -(b[2] - a[2]) / l, rz = (b[0] - a[0]) / l;
    for (let u = -3.4; u <= 3.41; u += 0.34) paso3.push([eje[i][0] + rx * u, eje[i][2] + rz * u, eje[i][1], Math.abs(u)]);
  }
  for (const [ri, r] of listasRocas[c.k].entries()) {
    const key = 'c' + c.k + ':' + ri; if (QUITA_FIJAS.has(key)) continue;
    const R = tiposRoca[r.tipo], grupo = new THREE.Group();
    for (const geo of R.ver) { const m = new THREE.Mesh(geo, matRoca); m.castShadow = m.receiveShadow = true; grupo.add(m); }
    let x = r.x, z = r.z, s = r.s, sy = 1;
    const colocarla = () => { grupo.position.set(x, -0.1, z); grupo.rotation.y = r.yaw; grupo.scale.set(s, sy, s); grupo.updateMatrixWorld(true); };
    const alto = (px, pz) => { rayo.set(o3.set(px, 60, pz), abajo); const h = rayo.intersectObject(grupo, true)[0]; return h ? h.point.y : null; };
    if (r.modo === 'debajo') {
      const quiero = Math.max(0.5, r.alto);
      for (let intento = 0; intento < 8; intento++) {
        sy = 1; colocarla();
        let k = quiero / (R.alto - 0.1);
        for (const [px, pz, py, u] of paso3) { if (u > 2.8) continue; const h = alto(px, pz); if (h !== null) k = Math.min(k, (py - 0.55 + 0.1) / (h + 0.1)); }
        sy = Math.max(0, k);
        if (sy * R.alto >= quiero * 0.75) break;
        s *= 0.88;
      }
      if (sy * R.alto < 0.35) continue;
    } else if (r.modo === 'fijo' || r.modo === 'pared') {
      sy = r.alto / R.alto;
      const enRio = () => rio.some((p, i) => i % 6 === 0 && [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].some(([ox, oz]) => alto(p.x + ox, p.z + oz) !== null));
      const libre = () => !enRio() && !paso3.some(([px, pz, py, u]) => { if (u > (r.m ?? 2.1)) return false; const h = alto(px, pz); return h !== null && h > py - 0.55; });
      for (let intento = 0; intento < 40; intento++) { colocarla(); if (libre()) break; if (r.modo === 'pared') { x += r.dx * 0.35; z += r.dz * 0.35; } else s *= 0.93; }
      if (!libre()) continue;
    } else {
      sy = r.alto / R.alto;
      for (let intento = 0; intento < 30; intento++) { colocarla(); if (!paso3.some(([px, pz, py]) => { const h = alto(px, pz); return h !== null && h > py - 0.55; })) break; x += r.dx * 0.5; z += r.dz * 0.5; }
    }
    colocarla(); g.add(grupo); misRocas.push(grupo); grupos.push([grupo, R]); fijasReg.push({ key, g: grupo, r: R.ancho * s / 2 });
  }
  // soportes: donde hay roca cerca, las vigas se sujetan en ella
  const dir = new THREE.Vector3(), tiro = new THREE.Raycaster();
  const puntal = (a, b, grueso = 0.85) => {
    const m = mallas.KIT_poste.clone(), largo = a.distanceTo(b) + 0.12;
    dir.subVectors(a, b).normalize(); m.position.copy(b).addScaledVector(dir, -0.12);
    m.quaternion.setFromUnitVectors(arriba, dir); m.scale.set(grueso, largo / kit.nivel, grueso); g.add(m);
  };
  const aRoca = (a, x, y, z, max) => {
    if (!misRocas.length) return null;
    tiro.set(a, dir.set(x, y, z).normalize()); tiro.far = max;
    const h = tiro.intersectObjects(misRocas, true)[0];
    return h && h.point.y > 0.05 ? h : null;
  };
  const buscar = (a, rumbo, sentido) => {
    const fx = Math.cos(rumbo), fz = -Math.sin(rumbo);
    let mejor = null, nota = 1e9;
    for (const av of [0.75 * sentido, 0.35 * sentido, -0.75 * sentido, 0]) for (const la of [0, 0.5, -0.5, 1.5, -1.5]) for (const baja of [-1, -0.3]) {
      if (!av && !la && baja !== -1) continue;
      const h = aRoca(a, fx * av + fz * la, baja, fz * av - fx * la, 3.8);
      if (!h) continue;
      const n = h.distance + (av * sentido > 0 ? 0 : 0.6) + (av === 0 && la === 0 ? 0.5 : 0);
      if (n < nota) { nota = n; mejor = h.point.clone(); }
    }
    return mejor;
  };
  const piezaDe = (p) => (circ.patas.some((o) => o.pos === p.pos) ? circ.piezas[p.i].nombre : null);
  patas.forEach((p, k) => {
    const suelto = p.nombre === 'KIT_poste', sentido = k % 4 < 2 ? -1 : 1;
    if (suelto && kit.piezas[piezaDe(p)]?.vaiven) { ponerPieza({ nombre: 'KIT_poste', pos: p.pos, rumbo: p.rumbo, sy: p.sy }); return; }
    const puntos = (suelto ? [[p.pos[0], p.pos[2], 0]] : [-1.28, 1.28].map((u) => [p.pos[0] + Math.sin(p.rumbo) * u, p.pos[2] + Math.cos(p.rumbo) * u, u]))
      .map(([x, z, u]) => ({ u, a: new THREE.Vector3(x, p.alto, z), roca: p.alto >= 0.7 ? buscar(new THREE.Vector3(x, p.alto, z), p.rumbo, suelto ? sentido : u < 0 ? -1 : 1) : null }));
    if (!p.enRoca && !puntos.some((q) => q.roca)) { ponerPieza(p); return; }
    p.alSuelo = puntos.filter((q) => !q.roca).map((q) => q.u);      // lo que va a la roca no baja además al suelo
    for (const q of puntos) { if (q.a.y < 0.3) continue; if (q.roca || !enAgua(q.a.x, q.a.z)) puntal(q.a, q.roca || new THREE.Vector3(q.a.x, 0, q.a.z)); }
  });
  for (const p of circ.piezas) {                       // cornisa: vigas tumbadas y oblicuas hasta la pared
    const def = kit.piezas[p.nombre];
    if (!def.cornisa) continue;
    const cm = def.camino;
    [0.08, 0.29, 0.5, 0.71, 0.92].forEach((f, k) => {
      const i = Math.round(f * (cm.length - 1)), a = cm[Math.max(0, i - 1)], b = cm[Math.min(cm.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const aM = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(arriba, p.rumbo);
      const medio = aM(...cm[i].slice(0, 3)).add(new THREE.Vector3(...p.pos)), lado = aM(-(b[2] - a[2]) / d, 0, (b[0] - a[0]) / d);
      let mejor = null;
      for (const s of [1, -1]) { const h = aRoca(new THREE.Vector3(medio.x - lado.x * s * 1.15, medio.y - 0.4, medio.z - lado.z * s * 1.15), lado.x * s, 0, lado.z * s, 5); if (h && (!mejor || h.distance < mejor.h.distance)) mejor = { h, s }; }
      if (!mejor) return;
      const fuera = new THREE.Vector3(medio.x - lado.x * mejor.s * 1.15, medio.y - 0.4, medio.z - lado.z * mejor.s * 1.15), dentro = mejor.h.point.clone().addScaledVector(lado, mejor.s * 0.2);
      puntal(fuera, dentro, 0.7);
      if (k % 2 === 0) { const o = aRoca(fuera.clone().addScaledVector(lado, mejor.s * 0.15), lado.x * mejor.s, -1.1, lado.z * mejor.s, 4.5); if (o) puntal(fuera.clone().addScaledVector(lado, mejor.s * 0.15), o.point, 0.65); }
    });
  }
  for (const p of circ.piezas) {                       // torres del puente largo: cuerdas tensoras
    if (kit.piezas[p.nombre].vaiven !== 'largo') continue;
    const largo = kit.piezas[p.nombre].salidas[0].pos[0];
    const en = (x, y, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(arriba, p.rumbo).add(new THREE.Vector3(p.pos[0], p.pos[1] + y, p.pos[2]));
    for (const [x, s] of [[0, -1], [largo, 1]]) for (const u of [-1.85, 1.85]) {
      const a = en(x, 1.85, u), pie = en(x + s * 3.5, 0, u); pie.y = 0;
      if (enAgua(pie.x, pie.z)) continue;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, a.distanceTo(pie), 5), cuerda);
      m.position.copy(a).add(pie).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(arriba, a.clone().sub(pie).normalize()); m.castShadow = true; g.add(m);
    }
  }
  for (const s of [-1.9, 1.9]) {                       // meta
    const f = circ.fin, h = circ.rumboFin, m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 0.2), matMeta);
    m.position.set(f[0] + Math.cos(h) * 0.5 + Math.sin(h) * s, 0.9, f[2] - Math.sin(h) * 0.5 + Math.cos(h) * s); m.castShadow = true; g.add(m);
  }
  // girar y llevar a su sitio; las colisiones de las rocas salen ya movidas
  g.position.set(...c.t); g.rotation.y = c.giro; g.updateMatrixWorld(true);
  for (const e of circ.eje) if (e[1] < 1.8) { const p = c.aMundo(e); puntosCircuito.push([p[0], p[2]]); }
  if (z1) {
    for (const [grupo, R] of grupos) {
      const { x, z } = grupo.position.clone().applyMatrix4(g.matrixWorld);
      const hueco = c.base - Math.min(...[[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].map(([i, j]) => altura(x + i, z + j)));
      if (hueco < 0.5) continue;
      const alto = R.alto * grupo.scale.y;
      grupo.position.y -= hueco; grupo.scale.y *= (alto + hueco) / alto; grupo.updateMatrixWorld(true);
    }
    for (const p of patas) {
      if (p.nombre === 'KIT_poste' && kit.piezas[piezaDe(p)]?.vaiven) continue;
      for (const u of p.alSuelo || (p.nombre === 'KIT_poste' ? [0] : [-1.28, 1.28])) {
        const [x, , z] = c.aMundo([p.pos[0] + Math.sin(p.rumbo) * u, 0, p.pos[2] + Math.cos(p.rumbo) * u]), suelo = altura(x, z);
        if (suelo > c.base - 0.45) continue;
        const m = mallas.KIT_poste.clone(); m.position.set(x, suelo - 0.25, z); m.scale.set(0.85, (c.base - suelo + 0.4) / kit.nivel, 0.85); fijos.add(m);
      }
    }
  }
  for (const [grupo, R] of grupos) {
    solidas.push(grupo);
    grupo.traverse((o) => { if (!o.isMesh) return; const a = o.geometry.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < a.count; i += 2) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (v.y - c.base < 2.5) puntosCircuito.push([v.x, v.z]); } });
    // 8-dic: junto a las pasarelas se choca con la roca QUE SE VE. El envoltorio simple (convexHull de COL_) era más gordo que la roca e
    // invadía las tablas: paredes invisibles en la cornisa de Las alturas (el coche se clavaba y salía «¡Caída!»).
    for (const geo of R.ver) {
      const g2 = geo.clone().applyMatrix4(grupo.matrixWorld), v = new Float32Array(g2.getAttribute('position').array);
      const idx = g2.index ? new Uint32Array(g2.index.array) : Uint32Array.from({ length: v.length / 3 }, (_, i) => i);
      // la carrocería resbala por la pared en vez de agarrarse a ella (las ruedas no usan esta fricción)
      rocas.add(world.createCollider(RAPIER.ColliderDesc.trimesh(v, idx).setFriction(0.15).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)).handle);
    }
  }
}
const balancines = crearColliders(RAPIER, world, kit, { piezas: piezasW, patas: patasW }, cols, false);
const olas = [];
const tablas = balancines.map((b) => {
  if (b.ola) {
    const g = mallas[b.pieza.nombre].clone(); g.updateMatrixWorld(true);
    const trozos = []; g.traverse((o) => { if (o.isMesh) trozos.push(o); });
    const m = new THREE.Group(); m.position.set(...b.pieza.pos); m.rotation.y = b.pieza.rumbo;
    for (const o of trozos) { const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), malla = new THREE.Mesh(geo, o.material); malla.castShadow = malla.receiveShadow = true; geo.computeBoundingSphere(); geo.boundingSphere.radius += 1; m.add(malla); olas.push({ b, geo, malla, base: Float32Array.from(geo.getAttribute('position').array) }); }
    scene.add(m); return m;
  }
  const m = mallas[b.vaiven ? 'KIT_colgante' : b.nombre].clone();
  if (b.vaiven) { m.position.set(...b.pieza.pos); m.rotation.order = 'YXZ'; m.rotation.set(0, b.pieza.rumbo, 0); }
  else { m.position.set(...b.centro); m.rotation.order = 'YZX'; m.rotation.set(0, b.rumbo, b.ang); }
  scene.add(m); return m;
});
// El puente colgante largo nunca está quieto: se deforma su madera cada fotograma. Para que cueste poco (12-dic): solo si está a la vista y cerca,
// y la onda se calcula una vez cada 10 cm de puente en vez de en cada vértice. La colisión no cambia (va aparte).
const olaVista = new THREE.Frustum(), olaM = new THREE.Matrix4(), olaBola = new THREE.Sphere(), olaTabla = new Float32Array(3 * 252);
function mecer() {
  if (!olas.length) return;
  olaVista.setFromProjectionMatrix(olaM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let de = null;
  for (const { b, geo, base, malla } of olas) {
    olaBola.copy(geo.boundingSphere).applyMatrix4(malla.matrixWorld); olaBola.radius += 3;      // con margen por la curvatura del mundo
    if (olaBola.center.distanceTo(camera.position) - olaBola.radius > 50 || !olaVista.intersectsSphere(olaBola)) continue;
    if (de !== b) { de = b; for (let k = 0; k < 252; k++) { const [g, dy] = ondaPuente(b, k / 10 - 0.5); olaTabla[k * 3] = Math.cos(g); olaTabla[k * 3 + 1] = Math.sin(g); olaTabla[k * 3 + 2] = dy; } }
    const a = geo.getAttribute('position'), v = a.array;
    for (let i = 0; i < v.length; i += 3) {
      const u = Math.max(0, Math.min(250.999, (base[i] + 0.5) * 10)), k = u | 0, f = u - k, p = k * 3;
      const co = olaTabla[p] + (olaTabla[p + 3] - olaTabla[p]) * f, se = olaTabla[p + 1] + (olaTabla[p + 4] - olaTabla[p + 1]) * f, dy = olaTabla[p + 2] + (olaTabla[p + 5] - olaTabla[p + 2]) * f;
      v[i + 1] = base[i + 1] * co - base[i + 2] * se + dy; v[i + 2] = base[i + 1] * se + base[i + 2] * co;
    }
    a.needsUpdate = true;
  }
}
// muestra de rocas nuevas (solo con ?muestra=1)
const piezas = muestra ? muestra.construir({ scene, world, RAPIER, matSuelo: terrenoMalla.material, suelo: altura, agua: AGUA }) : null;
if (piezas) solidas.push(...piezas.mallas);
// zona 1 entera: orillas, rocas, troncos, grava y hierba
const ejes = circuitos.flatMap((c) => [...c.local.eje, ...(c.local.ramal || [])].map((e) => { const p = c.aMundo(e); return [p[0], p[2]]; }));
const zonaUno = z1 ? z1.construir({ scene, world, RAPIER, matSuelo: terrenoMalla.material, hMalla, liso: altura.liso, puntosCircuito: [...puntosCircuito, ...ejes], quita: QUITA_FIJAS }) : null;
if (zonaUno) fijasReg.push(...zonaUno.fijas);
// PRUEBA DE AGUA (5-dic): solo el paso de agua a la hondonada, con unas rocas para ver la espuma
const PASO = { a: T.BAJADA.a * T.G, en: (s, l = 0) => [Math.cos(PASO.a) * s - Math.sin(PASO.a) * l, Math.sin(PASO.a) * s + Math.cos(PASO.a) * l] };
{
  const B = crearBloques({ scene, world, RAPIER, matSuelo: terrenoMalla.material });
  [[66, -4.6, 2.2, 1.2], [69.5, 4.4, 1.5, 1.0], [75.5, -3.9, 1.1, 0.9], [73, 6, 0.9, 0.9], [80, 4.9, 2.4, 1.7], [83, -5.2, 1.7, 1.5], [64.5, 2.6, 0.8, 0.5]].forEach(([s, l, ancho, alto], i) => {
    const [x, z] = PASO.en(s, l);
    B.poner(bloque(ancho * 1.25, alto + 0.3, ancho, 900 + i, { redondo: 3, ruido: 0.1 }), { x, y: hMalla(x, z) - 0.3, z, giro: i * 1.7, piel: 'roca' });
  });
  B.terminar();
}
const verAgua = new URLSearchParams(location.search).get('agua') !== 'antes';
let aguaCuadro = 0, espuma = null, conEspuma = new URLSearchParams(location.search).get('espuma') !== '0';
try { if (localStorage.getItem('rc_espuma') === '0') conEspuma = false; } catch (e) {}
function aguaPrueba(dt) {
  if (++aguaCuadro === 20) {      // con el mundo ya montado y las físicas en marcha
    const [cx, cz] = PASO.en(80);
    fotografiar({ world, RAPIER, cx, cz, nivelAgua, hMalla });
    uViva.uViva.value = verAgua ? 1 : 0;
    const delCoche = new Set(); model.root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => delCoche.add(m)); });
    scene.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { if (!m.isShaderMaterial) mojar(m, delCoche.has(m)); }); });
    const coche = new Set(); model.root.traverse((o) => coche.add(o));
    espuma = crearEspuma({ scene, excluir: coche }); espuma.ver(conEspuma);
  }
  espuma?.actualizar(dt);
  uViva.uVivaT.value += dt; uViva.uHondoC.value.copy(AGUA.uniforms.uDeep.value);
  const p = car.body.translation(), q = car.body.rotation(), v = car.body.linvel();
  const yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
  uViva.uCoche.value.set(p.x, p.z, Math.sin(yaw), Math.cos(yaw));
  const n = nivelAgua(p.x, p.z);
  uViva.uCocheV.value.set(n > -50 && p.y - 1.1 < n ? 1 : 0, Math.hypot(v.x, v.z));
}
if (zonaUno) { solidas.push(...zonaUno.solidas); trozosVista.push(...zonaUno.mallas); }
// rampa pintada junto a la salida, a la derecha del camino
const rampaInicio = z1 ? crearRampaInicio({ scene, world, RAPIER, hMalla, x: -16.98, z: 162.6, fx: -0.423, fz: -0.906 }) : null;
if (rampaInicio) { solidas.push(rampaInicio.grupo); puntosCircuito.push(...rampaInicio.puntos); }
const hierbaUno = rampaInicio && zonaUno ? { ...zonaUno, crece: (x, z) => rampaInicio.pisa(x, z) || zonaUno.crece(x, z), sinHierba: (x, z) => rampaInicio.pisa(x, z) || zonaUno.sinHierba(x, z) } : zonaUno;
// rocas de las colinas (se funden con lo demás)
// En cuesta, una roca puesta recta deja el lado de abajo en el aire (5-dic, el autor: «una roca rara flotando»):
// si pasa, se inclina como el suelo y se hunde lo que aún quede al aire.
function asentar(grupo, x, z, alto) {
  const r = alto * 0.6, base = grupo.position.y;
  const contorno = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.524) * r, 0, Math.sin(i * 0.524) * r));
  if (base - Math.min(...contorno.map((p) => hMalla(x + p.x, z + p.z))) <= 0.15) return;
  const n = new THREE.Vector3((hMalla(x - r, z) - hMalla(x + r, z)) / (2 * r), 1, (hMalla(x, z - r) - hMalla(x, z + r)) / (2 * r)).normalize();
  grupo.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
  const incl = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  const hueco = Math.max(...contorno.map((p) => { const q = p.clone().applyQuaternion(incl); return base + q.y - hMalla(x + q.x, z + q.z); }));
  grupo.position.y -= Math.min(Math.max(0, hueco + 0.05), alto * 0.4);
}
for (const [zi, [x, z, tipo, alto, yaw, sube = 0]] of T.ROCAS_Z1.entries()) {
  if (QUITA_FIJAS.has('z' + zi)) continue;
  if (T.dLineas([...sendas, ...vias.paseo], x, z) < alto * 0.8 + 3 || muestra?.dentro(x, z) || (z1 && T.zona(x, z) === 0 && T.dLineas(z1.rios, x, z) < 8)) continue;      // ninguna roca encima de un camino
  const R = tiposRoca[tipo], grupo = new THREE.Group(), k = Math.min(alto / R.alto, alto * 1.6 / R.ancho);      // las lajas son muy anchas: se limita también el ancho
  for (const geo of R.ver) { const m = new THREE.Mesh(geo, matRoca); m.castShadow = m.receiveShadow = true; grupo.add(m); }
  grupo.position.set(x, altura(x, z) - alto * 0.18 + sube, z); grupo.rotation.y = yaw; grupo.scale.setScalar(k);
  if (!sube) asentar(grupo, x, z, alto);
  grupo.updateMatrixWorld(true); fijos.add(grupo); solidas.push(grupo); fijasReg.push({ key: 'z' + zi, g: grupo, r: R.ancho * k / 2 });
  grupo.traverse((o) => { if (!o.isMesh) return; const a = o.geometry.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < a.count; i += 2) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); puntosCircuito.push([v.x, v.z]); } });
  for (const geo of R.col) { const forma = RAPIER.ColliderDesc.convexHull(new Float32Array(geo.clone().applyMatrix4(grupo.matrixWorld).getAttribute('position').array)); if (forma) rocas.add(world.createCollider(forma.setFriction(1.2)).handle); }
}
// piezas de escala de la zona 1: plantas con color por estación y tesoros (antes de curvar el mundo)
const estacionInicial = (() => { const q = new URLSearchParams(location.search).get('estacion'); let g = null; try { g = localStorage.getItem('rc_mundo_est'); } catch (e) {} return ['primavera', 'verano', 'otono', 'invierno'].includes(q) ? q : ['primavera', 'verano', 'otono', 'invierno'].includes(g) ? g : 'verano'; })();
const escala = zonaUno ? crearEscala({ scene, hMalla, zonaUno, z1, puntosCircuito: [...puntosCircuito, ...ejes], trozosVista, estacion: estacionInicial, caminos: [...sendas, ...lineas], RAPIER, world, extra: z1 ? plantasEscena : null }) : null;
// fundir lo quieto de los circuitos en bloques
const resumen = { sueltas: 0, bloques: 0 };
{ fijos.updateMatrixWorld(true);
  const cubos = new Map();
  fijos.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3()), mt = o.material;
    const clave = [mt.type, mt.userData.musgo ? 'musgo' : '', mt.vertexColors ? 'v' : mt.color.getHexString(), mt.flatShading, mt.side, mt.roughness, Object.keys(g.attributes).sort(), !!g.index, Math.floor(c.x / 24), Math.floor(c.z / 24)].join('|');
    if (!cubos.has(clave)) cubos.set(clave, { mat: mt, geos: [] });
    cubos.get(clave).geos.push(g); resumen.sueltas++;
  });
  for (const { mat, geos } of cubos.values()) { const unida = mergeGeometries(geos); for (const g of unida ? [unida] : geos) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); trozosVista.push(m); resumen.bloques++; } }
}

await window.avance?.(60);
// ---------------------------------------- bloques lisos
// 4-dic (el autor): fuera toda la decoración (troncos, triángulos verdes, cedro, rocas sueltas). Queda el cortado de roca que cierra el anillo.
{
  const dode = new THREE.DodecahedronGeometry(1, 1);
  for (let r = T.hondo(89) + 4, k = 0; r < 212; r += 7, k++) {
    const [x, z] = T.polar(89, r), s = 5 + (k % 3);
    const m = new THREE.Mesh(dode, lambert(0x8c8794)); m.scale.set(s, s * 1.5, s); m.position.set(x, altura(x, z) + 2, z); m.rotation.set(0.3 * k, k, 0); m.castShadow = true; scene.add(m); solidas.push(m);
    // 8-dic: se choca con la roca QUE SE VE (antes era una caja mucho más pequeña y el coche se metía dentro)
    m.updateMatrixWorld(true);
    world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(dode.clone().applyMatrix4(m.matrixWorld).getAttribute('position').array)));
  }
}
// ---------------------------------------- hitos
// puertas (en esta prueba no cierran el paso). Sin carteles (4-dic, el autor: «que la gente investigue»)
const PUERTAS = [
  { p: [-107.9, -92.3], hacia: [-105.7, -91.8], postes: [[-116.7, -85.1], [-120.2, -89.4]] },      // pide neumáticos y potencia (10-dic: puesta al final del camino de gravilla, justo antes de la montaña, atravesada al camino)
  { p: T.polar(318, 140), hacia: T.polar(325, 148) },      // pide barra de luces
  { p: T.polar(48, 112), hacia: T.polar(48, 100) },      // pide snorkel
];
for (const d of PUERTAS) {
  const dx = d.hacia[0] - d.p[0], dz = d.hacia[1] - d.p[1], l = Math.hypot(dx, dz);
  for (const s of d.postes || [-4.4, 4.4]) { const x = d.postes ? s[0] : d.p[0] - dz / l * s, z = d.postes ? s[1] : d.p[1] + dx / l * s, m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 0.5), matMeta); m.position.set(x, altura(x, z) + 1.8, z); m.castShadow = true; scene.add(m); }
}

if (z1) await crearEscena({ scene, loader, hMalla, RAPIER, world, rocas, solidas, matRoca, escala, zonaUno });      // donde para el coche al entrar
// ---------------------------------------- mundo curvo: todo lo construido se curva (el terreno pintado ya lo trae)
A.curvarEscena(scene);
for (const m of trozosVista) if (m.userData.terreno) scene.add(m);

await window.avance?.(70);
// ---------------------------------------- coche
const mirando = (x, z, tx, tz) => ({ x, y: altura(x, z) + 1.2, z, yaw: Math.atan2(tx - x, tz - z) });
// ZONA 2 · la montaña (10-dic): solo con ?zona2=1 por ahora; rocas, rutas y pasarelas propias, y con la luz, el coche y las físicas de este juego
const matsAntes = new Set(); scene.traverse((o) => { if (o.isMesh && o.material) [].concat(o.material).forEach((m) => matsAntes.add(m)); });
const z2 = !muestra && new URLSearchParams(location.search).has('zona2') ? await crearZona2({ world, scene, hMalla, kit }) : null;
// 10-dic: curvarEscena ya pasó (arriba) antes de crear la montaña: sus materiales salían SIN curvatura y las rocas no bajaban con el horizonte = montaña flotando sobre el cielo
if (z2) scene.traverse((o) => { if (o.isMesh && o.material) for (const m of [].concat(o.material)) if (!matsAntes.has(m) && !m.userData.sinCurva) { matsAntes.add(m); patchCurvature(m); m.needsUpdate = true; } });
// 10-dic (el autor): VER LA RUTA SENCILLA en el mapa (tecla V): línea roja sobre el suelo y una etiqueta S1, S2... al empezar cada tramo de 70 m (las del contador de abajo)
const verRuta = z2 ? new THREE.Group() : null;
if (z2) {
  const S = z2.SENCILLA, vv = [], ix = [], mat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.85 });
  S.forEach((q, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l * 0.45, nz = (b.x - a.x) / l * 0.45; vv.push(q.x + nx, q.h + 0.4, q.z + nz, q.x - nx, q.h + 0.4, q.z - nz); if (i < S.length - 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vv, 3)); g.setIndex(ix);
  const cinta = new THREE.Mesh(g, mat); cinta.renderOrder = 998; cinta.frustumCulled = false; verRuta.add(cinta);
  for (let n = 0; n * 70 <= S.at(-1).s; n++) {
    const q = S.find((m) => m.s >= n * 70); if (!q) break;
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const t = c.getContext('2d'); t.fillStyle = '#ff2a2a'; t.fillRect(0, 0, 128, 64); t.fillStyle = '#fff'; t.font = 'bold 44px sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('S' + (n + 1), 64, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sp.position.set(q.x, q.h + 4, q.z); sp.scale.set(5, 2.5, 1); sp.renderOrder = 999; verRuta.add(sp);
  }
  verRuta.visible = false; scene.add(verRuta);
  verRuta.traverse((o) => { if (o.material) { o.material.userData.sinCurva = false; patchCurvature(o.material); } });
  addEventListener('keydown', (e) => { if (e.key === 'v' || e.key === 'V') { verRuta.visible = !verRuta.visible; } });
}
// coordenadas en pantalla para trabajar por zonas (solo con ?zona2=1): x, y, z, y la ruta con su tramo (S1 = primeros 70 m de la sencilla, etc.)
const hudXYZ = z2 ? Object.assign(document.createElement('div'), { id: 'xyz' }) : null;
if (hudXYZ) { hudXYZ.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:5;pointer-events:none;font:700 13px/1.4 ui-monospace,Consolas,monospace;color:#fff;background:rgba(14,22,34,.6);padding:6px 10px;border-radius:8px;white-space:nowrap'; document.body.appendChild(hudXYZ); }
const DESTINOS = [
  ['Salida', mirando(...T.CASA, circuitos[0].inicio.x, circuitos[0].inicio.z)],
  ['Mirador', mirando(...T.SENDAS[0].p.at(-2), ...T.rutaMirador[1])],
  ['Mirador del valle', mirando(...T.MIRADOR2.pie, T.MIRADOR2.x, T.MIRADOR2.z)],
  ...circuitos.map((c) => ['Puentes ' + 'abc'[c.k], { ...c.inicio }]),
  ['Escalada', mirando(...T.polar(223, 140), ...T.polar(235, 165))],
  ['Lo alto', mirando(...T.polar(270, 140), ...T.polar(280, 80))],
  ['Noche', mirando(...T.polar(321, 143), ...T.polar(335, 172))],
  ['Agua honda', mirando(...T.polar(48, 126), ...T.polar(48, 100))],
  ['Hondonada', mirando(...T.polar(130, 52), 36, -14)],
];
DESTINOS.splice(1, 0, ['Agua nueva (prueba)', mirando(...PASO.en(63), ...PASO.en(84))]);
if (z2) DESTINOS.splice(2, 0, ['Montaña · ruta sencilla', { ...z2.CRUCE }], ['Montaña · ruta complicada', z2.alCamino(z2.DIFICIL, 2)]);
if (muestra) DESTINOS.unshift(['Muestra de rocas', mirando(...muestra.inicio)]);
let INICIO = DESTINOS[0][1];
const car = createCrawler(RAPIER, world, INICIO.x, INICIO.y, INICIO.z, INICIO.yaw);
car.setGear(1); car.cuestas = true; car.apoyoRedondo = true; car.freno = true;      // se empieza en la larga; los frenos bloqueados son de la reductora
const model = await loadFj40Model(0.0072, scene); scene.add(model.root); model.estado.noche = 0;
const enBajada = (x, z) => T.nivelAgua(x, z) === T.AGUA_HONDA && altura(x, z) < T.AGUA_HONDA + 0.4;
await window.avance?.(76);
// zona 2: la curvatura del mundo se calcula desde la altura de la cámara sobre el suelo REAL (las rocas están 5-25 m sobre la malla de terreno: con hMalla la curva salía hasta 4 veces más fuerte y la roca de delante tapaba los bajos del coche)
const sueloCamara = z2 ? (p) => {
  let g = hMalla(p.x, p.z), s = 0, n = 0;
  for (let w = 0; w < 4; w++) if (car.vc.wheelIsInContact(w)) { s += car.vc.wheelContactPoint(w).y; n++; }
  const t = car.body.translation(); if (n && Math.hypot(p.x - t.x, p.z - t.z) < 25) g = Math.max(g, s / n);
  return g;
} : undefined;
const aspecto = await A.crearAspecto({
  sueloCamara, renderer, scene, camera, hemi, sun: sol, car, model, altura, hMalla, spawn: { x: T.CASA[0], z: T.CASA[1] }, lineas: [...lineas, ...sendas], regatos, charca: T.CHARCA, enBajada,
  esRoca: (x, z) => T.zona(x, z) === 1 || (T.zona(x, z) === 0 && T.relieve(x, z) > 0.9), circuitos, distCircuito: T.distCircuito, puntosCircuito, agua: AGUA, nivelAgua, zonaDe: T.zona, extraHierba: piezas || hierbaUno,
});
if (muestra) { const antes = car.surfaceAt, suelto = { tipo: 'arena', grip: 0.08, rod: 1, lat: 0.6, vel: 1 }; car.surfaceAt = (x, z) => (muestra.suelta(x, z) ? suelto : antes(x, z)); }
// la arena suelta solo la agarran los neumáticos blandos (premio del nivel 1); con los de serie no se sube
if (z1) { const antes = car.surfaceAt; car.surfaceAt = (x, z) => { const base = antes(x, z), s = z1.agarre(x, z, base); return s.tipo === 'arena' && neumaticos ? base : s; }; }
if (z2) { const antes = car.surfaceAt; car.surfaceAt = (x, z) => z2.agarre(x, z, antes(x, z), car); }      // la montaña: roca firme, barro en dos pasos de la complicada
// NEUMÁTICOS NUEVOS (premio de la zona 1): sin ellos las ruedas patinan en la madera con musgo del ramal a la cima
let neumaticos = false, resbalando = false;      // neumaticos: blandos puestos (suben el musgo); cuál lleva exactamente lo guarda extras.js
const enRamal = (c, x, z) => { if (!c.local.ramal) return false; const l = c.aLocal(x, 0, z); return c.local.ramal.some((e, i) => i > 2 && (e[0] - l.x) ** 2 + (e[2] - l.z) ** 2 < 3.6); };
// devuelve la orden de gas corregida: el motor no empuja cuesta arriba y el coche se escurre hacia abajo
function patinar(st) {
  const p = car.body.translation(), c = neumaticos ? null : circuitos.find((k) => enRamal(k, p.x, p.z) && p.y > k.base + 4.2 && p.y < k.base + 8);
  if (!c) { resbalando = false; return st; }
  if (!resbalando) { resbalando = true; decir('El musgo resbala: faltan neumáticos', 2.5); }
  const e = c.local.ramal, a = c.aMundo(e[0]), b = c.aMundo(e[e.length - 1]), l = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l;
  const q = car.body.rotation(), mira = 2 * (q.x * q.z + q.w * q.y) * ux + (1 - 2 * (q.x * q.x + q.y * q.y)) * uz, k = car.body.mass() * 5 * DT;
  car.body.applyImpulse({ x: -ux * k, y: 0, z: -uz * k }, true);
  return { ...st, sinFreno: true, throttle: st.throttle * mira > 0 ? 0 : st.throttle };
}
// apagar lo que queda detrás del horizonte curvo
if (z2) trozosVista.push(...z2.mallasRoca);      // 10-dic: las rocas de la montaña también se apagan por distancia
for (const m of trozosVista) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; m.userData.caja = { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, r: Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2, y0: b.min.y, y1: b.max.y }; }
let sombras = null;
function recortar() {
  sombras?.actualizar(car.body.translation());
  const c = camera.position, hz = aspecto.horizonteUso, suelo = hMalla(c.x, c.z), ch = Math.max(1, Math.min(12, c.y - suelo));
  for (const m of trozosVista) {
    const k = m.userData.caja, d = Math.hypot(c.x - k.x, c.z - k.z) - k.r;
    m.visible = !hz || d < 22 + hz * Math.sqrt(Math.max(1, (Math.max(0, c.y - k.y0) + Math.max(0, k.y1 - suelo)) / ch));
  }
}

await window.avance?.(90);
// ---------------------------------------- estado
const input = createInput(), mando = crearMando(input);
let act = 0, ruta = estadoRuta(), punto = 0, caidas = 0, terminado = false, enCaida = 0, destino = 0, msgT = 0, camModo = 0, pausado = false, tiempo = 0, metros = 0, saltar = 6, camInit = false;
let seguro = { ...INICIO }, tSeguro = 0, tMal = 0, memLat = {};
const hechos = new Set();
let jugando = false, avisado = false, finPendiente = false;
// final de la demo: con la pantalla ya azul se para todo; «modo libre» lo reanuda
const final = crearFinal({ alTapar: () => sonido.pausar(true), alSeguir: () => { sonido.pausar(false); decir('Modo libre', 3); } });
const decir = (t, s = 2.5) => { $('msg').textContent = t; $('msg').style.opacity = 1; msgT = s; };
// AVISOS (4-dic, referencia de el autor): blancos; sale la categoría y unos segundos después el nombre. Si coinciden dos, el segundo espera su turno.
const cola = [], vistos = new Set(); let avisando = false, relojes = [];
function anunciar(categoria, titulo) { cola.push([categoria, titulo]); if (!avisando) siguienteAviso(); }
function siguienteAviso() {
  const a = cola.shift(); avisando = !!a; if (!a) return;
  const [cat, tit] = document.querySelectorAll('#aviso div'); cat.textContent = a[0]; tit.textContent = a[1]; $('msg').style.opacity = 0; msgT = 0; cat.classList.add('ve');
  relojes = [setTimeout(() => tit.classList.add('ve'), 1800), setTimeout(() => { cat.classList.remove('ve'); tit.classList.remove('ve'); }, 5800), setTimeout(siguienteAviso, 6600)];
}
function callarAvisos() { relojes.forEach(clearTimeout); cola.length = 0; avisando = false; for (const d of document.querySelectorAll('#aviso div')) d.classList.remove('ve'); }
// de los sitios solo se anuncia la atalaya (4-dic, el autor: «solo los justos, el de la atalaya sí»)
const SITIOS = [{ id: 'atalaya', x: T.MIRADOR.x, z: T.MIRADOR.z, r: 9, ymin: 11, cat: 'Mirador', tit: 'La atalaya' }];
function colocar(s) { memLat = {}; car.reset(s.x, s.y, s.z, s.yaw); car.sIn = 0; car.thS = 0; model.estado.descanso = true; saltar = 6; camInit = false; ruta = estadoRuta(); enCaida = 0; tMal = 0; golpes?.aparecer(); }
function activar(k) { act = k; ruta = estadoRuta(); punto = 0; caidas = 0; terminado = false; enCaida = 0; }
function irA(i) {
  destino = (i + DESTINOS.length) % DESTINOS.length;
  const [nombre, s] = DESTINOS[destino];
  balancines.forEach((b) => b.reiniciar()); activar(DESTINOS[destino][0].startsWith('Puentes') ? 'abc'.indexOf(nombre.at(-1)) : act); colocar(s); seguro = { ...s }; jugando = nombre.startsWith('Puentes');
  callarAvisos();
  if (destino === 0) { finPendiente = false; tiempo = 0; metros = 0; hechos.clear(); neumaticos = false; extras.ponerNeumaticos(0); vistos.clear(); aspecto.reiniciarDia(); escala?.reiniciar(); }
  decir(nombre, 1.6);
}
const volverCircuito = () => {
  const c = circuitos[act];
  balancines.forEach((b) => b.reiniciar());
  if (!punto) return colocar(c.inicio);
  const t = c.local.tramos[punto - 1], p = c.aMundo([t.entrada[0] + Math.cos(t.rumbo) * 0.4, t.entrada[1], t.entrada[2] - Math.sin(t.rumbo) * 0.4]);
  colocar({ x: p[0], y: p[1] + 0.9, z: p[2], yaw: t.rumbo + c.giro + Math.PI / 2 }); ruta.i = t.desde;
};
const enCircuito = (p) => circuitos.findIndex((c) => T.distCircuito(c, p.x, p.z, 4) === 0);

let hondo = 0;
function paso(st) {
  const antes = car.body.translation(), ax = antes.x, az = antes.z;
  car.update(patinar(st), DT, nivelAgua(antes.x, antes.z)); balancines.forEach((b) => b.paso(car, DT)); z2?.paso(car, DT); world.step(); latigazo(car, memLat); golpes.paso(DT);
  const p = car.body.translation(), q = car.body.rotation(), upY = 1 - 2 * (q.x * q.x + q.z * q.z);
  tiempo += DT; metros += Math.hypot(p.x - ax, p.z - az) * 0.14;
  let apoyadas = 0, sobreRoca = 0; for (let w = 0; w < 4; w++) { const o = car.vc.wheelGroundObject(w); if (car.vc.wheelIsInContact(w)) { if (o && rocas.has(o.handle)) sobreRoca++; else apoyadas++; } }
  // empezar un circuito al llegar rodando a su salida
  for (const c of circuitos) if ((c.k !== act || terminado) && Math.hypot(p.x - c.inicio.x, p.z - c.inicio.z) < 4 && p.y < c.base + 1.8) { activar(c.k); jugando = true; }
  for (const c of circuitos) {      // aviso al llegar a la salida (también la primera, que ya está activa al empezar)
    const d = Math.hypot(p.x - c.inicio.x, p.z - c.inicio.z), id = 'ruta' + c.k;
    if (d < 4.5 && p.y < c.base + 1.8 && !vistos.has(id)) { vistos.add(id); anunciar('Ruta de desafío', c.datos.nombre); } else if (d > 40) vistos.delete(id);
  }
  const c = circuitos[act], dentro = T.distCircuito(c, p.x, p.z, 4) === 0;
  if (jugando && (terminado || T.distCircuito(c, p.x, p.z, 12) > 0)) jugando = false;
  const enDesvio = enRamal(c, p.x, p.z) && p.y > c.base + 2.4;
  if (enDesvio) ruta.arriba = false;      // subir a la cima no es salirse del circuito
  if (dentro && !terminado && !enDesvio) {
    const l = c.aLocal(p.x, p.y, p.z), eje = c.local.eje;
    const cae = avanzarRuta(eje, ruta, l, q, DT, sobreRoca >= 2, apoyadas, car.speed, st.throttle);
    if (c.datos.control && !punto && !cae && !enCaida && apoyadas >= 3 && ruta.i >= c.local.tramos[c.datos.control - 1].desde + 3) { punto = c.datos.control; decir('Punto de control', 2.5); }
    if (cae && !enCaida && jugando) { caidas++; decir(ruta.motivo === 'encallado' ? '¡Encallado!' : ruta.motivo === 'volcado' ? '¡Vuelco!' : '¡Caída!', 1.6); enCaida = DT; }
    if (ruta.i >= eje.length - 2) {
      terminado = true; hechos.add(c.k);
      anunciar('Desafío completado', c.datos.nombre);
      if (hechos.size === 3) { neumaticos = true; extras.ponerNeumaticos(1); anunciar('Recompensa', 'Neumáticos blandos grandes'); finPendiente = true; }
    }
  } else if (!dentro) ruta.arriba = false;
  if (enCaida > 0) { enCaida += DT; if (enCaida > 1.2) { enCaida = 0; volverCircuito(); } }
  for (const s of SITIOS) if (!vistos.has(s.id) && Math.hypot(p.x - s.x, p.z - s.z) < s.r && p.y > s.ymin) { vistos.add(s.id); anunciar(s.cat, s.tit); }
  // fuera de los circuitos: último sitio bueno, y rescate si vuelcas
  tSeguro += DT;
  const enRio = z1 && T.zona(p.x, p.z) === 0;
  if (tSeguro > 1.5 && upY > 0.92 && apoyadas + sobreRoca === 4 && enCircuito(p) < 0 && nivelAgua(p.x, p.z) < -50 && Math.abs(Math.hypot(p.x, p.z) - T.hondo(Math.atan2(p.z, p.x) / T.G)) > 7
    && !(enRio && (T.dLineas(z1.rios, p.x, p.z) < 7 || z1.suelta(p.x, p.z)))) {
    tSeguro = 0; const f = { x: 2 * (q.x * q.z + q.w * q.y), z: 1 - 2 * (q.x * q.x + q.y * q.y) }; seguro = { x: p.x, y: p.y + 0.4, z: p.z, yaw: Math.atan2(f.x, f.z) };
  }
  // vuelco: jugando una pasarela se vuelve a su inicio; fuera, el coche espera a que lo toques
  tMal = upY < 0.4 ? tMal + DT : 0;
  if (!tMal) avisado = false;
  else if (tMal > 2 && jugando) { tMal = 0; volverCircuito(); decir('Vuelco: vuelves al inicio', 2); }
  else if (tMal > 1 && !jugando && !avisado) { avisado = true; decir('Toca el coche para levantarlo', 4); }
  // agua honda (hace falta el snorkel) y caídas al valle
  hondo = (z1 ? enRio : muestra && muestra.dentro(p.x, p.z)) && car.submersion > 0.55 ? hondo + DT : 0;
  if (hondo > 1.2) { hondo = 0; if (jugando) volverCircuito(); else colocar(seguro); decir('Demasiado hondo sin snorkel', 2.5); }
  if (z1 && T.zona(seguro.x, seguro.z) === 0 && Math.hypot(p.x, p.z) < T.hondo(Math.atan2(p.z, p.x) / T.G) - 6 && p.y < T.FONDO + 4) { if (jugando) volverCircuito(); else colocar(seguro); decir('El valle, todavía no', 2.5); }
  if (p.y < -30) colocar(seguro);
}
// levantar el coche: en el sitio despejado más cercano (5-dic, el autor: debajo de una pasarela volvía a atascarse)
const rayoSuelo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
// despejado = fuera de los circuitos y, en toda la huella del coche (con margen, mire adonde mire), suelo casi llano sin nada encima ni agua
function despejado(x, z) {
  if (circuitos.some((c) => T.distCircuito(c, x, z, 2.5) === 0)) return null;
  const base = altura(x, z); let min = 1e9, max = -1e9;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const px = x + i * 0.9, pz = z + j * 0.9;
    Object.assign(rayoSuelo.origin, { x: px, y: base + 9, z: pz });
    const h = world.castRayAndGetNormal(rayoSuelo, 20, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, car.body);
    if (!h) return null;
    const y = base + 9 - (h.timeOfImpact ?? h.toi);
    if (h.normal.y < 0.86 || y - altura(px, pz) > 0.7 || nivelAgua(px, pz) > y) return null;
    min = Math.min(min, y); max = Math.max(max, y);
    if (max - min > 1) return null;
  }
  return max;
}
function sitioLibre(p) {
  const fuera = (x, z) => Math.hypot(x, z) > T.hondo(Math.atan2(z, x) / T.G) + 3;
  for (let r = 0; r <= 30; r += 1.5) {
    const n = r ? Math.ceil(r * 2.5) : 1;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (z1 && fuera(p.x, p.z) && !fuera(x, z)) continue;      // no dejarlo al borde del valle
      const y = despejado(x, z);
      if (y !== null && y < p.y + 2.5) return { x, y, z };
    }
  }
  return null;
}
function levantar() {
  const p = car.body.translation(), q = car.body.rotation(), yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
  const s = sitioLibre(p);
  colocarSuelto(s ? { x: s.x, y: s.y + 1.3, z: s.z, yaw } : seguro);
  decir('¡Arriba!', 1);
}
function colocarSuelto(s) { memLat = {}; car.reset(s.x, s.y, s.z, s.yaw); car.sIn = 0; car.thS = 0; tMal = 0; model.estado.descanso = true; saltar = 6; camInit = false; golpes.aparecer(); }

// ---------------------------------------- mapa pequeño
const mapa = $('mapa'), mg = mapa.getContext('2d'), E = mapa.width / (T.MEDIO * 2), aMapa = (x, z) => [(x + T.MEDIO) * E, (z + T.MEDIO) * E];
const fondoMapa = document.createElement('canvas'); fondoMapa.width = fondoMapa.height = mapa.width;
{ const g = fondoMapa.getContext('2d'), COL = ['#93b458', '#c9a064', '#4f6c49', '#9db765'];
  for (let j = 0; j < 160; j++) for (let i = 0; i < 160; i++) { const x = -T.MEDIO + (i + 0.5) * 2 * T.MEDIO / 160, z = -T.MEDIO + (j + 0.5) * 2 * T.MEDIO / 160; if (Math.hypot(x, z) > T.borde(Math.atan2(z, x) / T.G)) continue; g.fillStyle = T.nivelAgua(x, z) > altura(x, z) ? '#5fb4cc' : COL[T.zona(x, z)]; g.fillRect(i * 2, j * 2, 2.5, 2.5); }
  const raya = (l, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...aMapa(...p))); g.stroke(); };
  for (const r of regatos) raya(r, '#5fb4cc', 2.5);
  for (const l of sendas) raya(l, '#8d7a58', 1.5);
  for (const l of lineas) raya(l, '#6b4a2a', 2);
  for (const t of T.TRONCOS) raya([t.p0, t.p1], '#d8ae78', 4);
  for (const c of circuitos) raya(c.local.eje.map((e) => { const p = c.aMundo(e); return [p[0], p[2]]; }), '#2e1c10', 2.5);
}
function pintarMapa() {
  if (mapa.style.display !== 'block') return;
  mg.clearRect(0, 0, mapa.width, mapa.height); mg.drawImage(fondoMapa, 0, 0);
  const p = car.body.translation(), q = car.body.rotation(), [x, y] = aMapa(p.x, p.z), a = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
  mg.save(); mg.translate(x, y); mg.rotate(-a); mg.fillStyle = '#e3342f'; mg.strokeStyle = '#fff'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, 9); mg.lineTo(-6, -6); mg.lineTo(6, -6); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

// ---------------------------------------- extras para probar (menú ⋮)
// polvo de las ruedas: solo si pisan el suelo (terreno o bloques de tierra), no tablones ni troncos
const esSuelo = (w) => { const o = car.vc.wheelGroundObject(w); return !o || o.handle === terrenoCol || tierraCols.has(o.handle); };
const extras = crearExtras({ world, scene, car, model, nivelAgua, hMalla, rocas, esSuelo }), camDinamica = crearCamaraDinamica(), metaD = new THREE.Vector3(), miraD = new THREE.Vector3();
let gas = 0;
// motor y servo del juego + rueda patinando (arranca con el primer toque o tecla; M = silencio) y las chicharras, solo en verano y de día
let chicharras = null, chicharrasSi = true;
const sonido = crearSonido({ coche: 0.65, alIniciar: (ctx, salida) => { chicharras = crearChicharras(ctx, salida); chicharrasSi = true; } });
document.addEventListener('visibilitychange', () => { if (sonido.activo) sonido.pausar(document.hidden || pausado || final.tapada); });
const golpes = crearGolpes({ RAPIER, world, car, sonido, terreno: terrenoCol, rocas, nivelAgua, alCaer: (f) => model.botar(f) });
const rayoSol = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
const cielo = crearCielo({ scene, hMalla, lienzo: renderer.domElement,      // nubes de torre, sol y luciérnagas
  tapado: (o, d) => { Object.assign(rayoSol.origin, { x: o.x, y: o.y, z: o.z }); Object.assign(rayoSol.dir, { x: d.x, y: d.y, z: d.z }); return !!world.castRay(rayoSol, 90, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, car.body); } });
const detalles = crearDetalles({ model });      // piezas rojas, brillo, espejos y tulipas
const equipo = crearEquipo({ model, lucesBaca: detalles.lucesBaca });      // sin baca / baca y luces / todo
const rayasPolvo = crearRayasYPolvo({ model, scene, camera, renderer, car });      // rayitas de lápiz, polvo y ruedas
rayasPolvo.polvo(extras.nubes);
const cocheFinal = prepararCocheFinal({ model, equipo, alAsentar: () => { const n = equipo.nivel; equipo.poner(3); rayasPolvo.preparar(); equipo.poner(n); } });      // con todo el equipo puesto se miden las rayitas      // chasis, interior, jaula, baca, calandra... (todo lo aprobado en el visor)
sombras = crearSombras({ scene, coche: model.root });
// batería verde (se ve al abrirse el capó en un golpe)
{ const verde = { azul: 0x2f9e44, mostaza: 0xb6e36a };
  model.root.getObjectByName('bateria')?.traverse((o) => { if (!o.isMesh || !(o.material.name in verde)) return; const m = patchCurvature(o.material.clone()); m.color.setHex(verde[o.material.name]); m.name = 'bateria_verde'; o.material = m; }); }
if (!/[?&]unir=0/.test(location.search)) unirCoche({ model, sueltas: [...equipo.piezas, ...(cocheFinal.bacaExtra || [])] });      // menos órdenes de dibujo

// ---------------------------------------- cámara
const CAMS = [{ n: 'CERCA', atras: 5, alto: 2.1 }, { n: 'LEJOS', atras: 9.7, alto: 4.7 }, { n: 'AÉREA', atras: 2.3, alto: 6.8 }, { n: 'ALTA (trabajo)', atras: 14, alto: 42, plano: true }, { n: 'RUEDA IZQUIERDA', rig: true, pos: [2.1, 1.1, -0.6], mira: [0.4, -0.2, 1.3], fov: 72 }, { n: 'RUEDA DERECHA', rig: true, pos: [-2.1, 1.1, -0.6], mira: [-0.4, -0.2, 1.3], fov: 72 }];
const orbita = { yaw: 0, pitch: 0, zoom: 1, pid: null, x: 0, y: 0 };
const VISTA_ENTRADA = { yaw: -0.04, pitch: 0.36, zoom: 0.8 };      // el encuadre final de la entrada (captura de el autor)
let volverCam = false;
const movida = () => Math.abs(orbita.yaw) > 0.04 || Math.abs(orbita.pitch) > 0.04 || Math.abs(orbita.zoom - 1) > 0.04;
const dedos = new Map(); let pellizco = null, huboPellizco = false;
const separacion = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
$('c').addEventListener('pointerdown', (e) => {
  if (!dedos.size) huboPellizco = false; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { $('c').setPointerCapture(e.pointerId); } catch (_) {}
  if (dedos.size >= 2) { orbita.pid = null; pellizco = { d: Math.max(20, separacion()), zoom: orbita.zoom }; huboPellizco = true; return; }
  orbita.pid = e.pointerId; orbita.x = e.clientX; orbita.y = e.clientY;
});
$('c').addEventListener('pointermove', (e) => {
  const d = dedos.get(e.pointerId); if (!d) return; d.x = e.clientX; d.y = e.clientY;
  if (pellizco && dedos.size >= 2) { volverCam = false; orbita.zoom = Math.max(0.6, Math.min(2, pellizco.zoom * pellizco.d / Math.max(20, separacion()))); }
});
$('c').addEventListener('pointermove', (e) => { if (e.pointerId !== orbita.pid) return; volverCam = false; orbita.yaw -= (e.clientX - orbita.x) * 0.006; orbita.pitch = Math.max(-0.95, Math.min(0.6, orbita.pitch + (e.clientY - orbita.y) * 0.004)); orbita.x = e.clientX; orbita.y = e.clientY; });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('c').addEventListener(ev, (e) => { dedos.delete(e.pointerId); if (dedos.size < 2) pellizco = null; if (orbita.pid === e.pointerId) orbita.pid = null; });
$('c').addEventListener('wheel', (e) => { e.preventDefault(); orbita.zoom = Math.max(0.6, Math.min(3, orbita.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
function botonCamara() {
  if (movida()) { orbita.yaw = 0; orbita.pitch = 0; orbita.zoom = 1; decir('Cámara en su sitio', 1); }
  else { camModo = (camModo + 1) % CAMS.length; camInit = false; decir('Cámara ' + CAMS[camModo].n, 1.2); aspecto.setHorizonte(CAMS[camModo].plano ? 0 : 33); }      // 10-dic: la cámara de trabajo ve el mundo PLANO (sin curvatura ni corte por distancia)
}
const rayoCam = new THREE.Raycaster(), ojo = new THREE.Vector3(), hacia = new THREE.Vector3();
let camYaw = INICIO.yaw; const camPos = new THREE.Vector3(), cq = new THREE.Quaternion(), cf = new THREE.Vector3();
function esquivar(t, subir, minimo) {
  ojo.set(t.x, t.y + subir, t.z); hacia.subVectors(camPos, ojo); const d = hacia.length();
  rayoCam.set(ojo, hacia.divideScalar(d)); rayoCam.far = d;
  const h = rayoCam.intersectObjects(solidas, false).concat(rayoCam.intersectObjects(solidas.filter((o) => o.isGroup), true)).sort((a, b) => a.distance - b.distance)[0];
  if (h) camera.position.copy(ojo).addScaledVector(hacia, Math.max(minimo, h.distance - 0.4));
  camera.position.y = Math.max(camera.position.y, altura(camera.position.x, camera.position.z) + 0.5);
}
// 10-dic: EDITOR DE COLOCACIÓN (tecla O): cámara libre, simulación quieta, horizonte plano mientras se edita
const editor = await crearEditor({ scene, camera, canvas: $('c'), hMalla, rocas: z2 ? z2.mallasRoca : [], solidas, excluir: [model.root], fijas: fijasReg, bloques: trozosVista, hierba: aspecto.hierba, world, RAPIER, decir, alEntrar: () => { aspecto.setHorizonte(0); }, alSalir: () => { camInit = false; aspecto.setHorizonte(CAMS[camModo].plano ? 0 : 33); } });
function camara(dt) {
  if (editor.activo) { editor.camara(dt); return; }
  const t = car.body.translation(), r = car.body.rotation(); cq.set(r.x, r.y, r.z, r.w); cf.set(0, 0, 1).applyQuaternion(cq);
  const quiero = Math.atan2(cf.x, cf.z), d = Math.atan2(Math.sin(quiero - camYaw), Math.cos(quiero - camYaw));
  camYaw = camInit ? camYaw + d * (1 - Math.exp(-2.6 * dt)) : quiero;
  if (camModo === 0) {      // CERCA es la cámara dinámica
    const c = camDinamica(camera, car, dt, !camInit, orbita, metaD, miraD); camInit = true;
    if (Math.abs(camera.fov - c.fov) > 0.05) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    camPos.copy(metaD); camera.position.copy(camPos); esquivar(t, 0.8, 1.2); camera.lookAt(miraD); camera.rotateZ(c.ladeo); return;
  }
  const m = CAMS[camModo], y = camYaw + orbita.yaw, fov = m.fov || 62;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (m.rig) {
    const medio = new THREE.Vector3(t.x, t.y, t.z);
    const meta = new THREE.Vector3(...m.pos).applyAxisAngle(arriba, orbita.yaw).applyQuaternion(cq).add(medio);
    const mira = new THREE.Vector3(...m.mira).applyAxisAngle(arriba, orbita.yaw).applyQuaternion(cq).add(medio);
    if (!camInit) { camPos.copy(meta); camInit = true; } else camPos.lerp(meta, 1 - Math.exp(-14 * dt));
    camera.position.copy(camPos); esquivar(t, 0.6, 0.7); camera.lookAt(mira); return;
  }
  const dist = Math.hypot(m.atras, m.alto) * orbita.zoom, elev = Math.max(-0.25, Math.min(1.45, Math.atan2(m.alto, m.atras) + orbita.pitch));   // se puede mirar hacia arriba (para buscar el cedro)
  const llano = Math.max(0.05, elev);
  const meta = new THREE.Vector3(t.x - Math.sin(y) * dist * Math.cos(llano), t.y + dist * Math.sin(llano), t.z - Math.cos(y) * dist * Math.cos(llano));
  if (!camInit) { camPos.copy(meta); camInit = true; } else camPos.lerp(meta, 1 - Math.exp(-9 * dt));
  camera.position.copy(camPos); esquivar(t, 0.8, 1.2);
  camera.lookAt(t.x + Math.sin(camYaw) * 1.6, t.y + 0.7 + Math.max(0, 0.05 - elev) * 18, t.z + Math.cos(camYaw) * 1.6);
}

// ---------------------------------------- controles y bucle
{ // un toque (sin arrastrar) sobre el coche volcado lo levanta; dos toques fuera del coche paran o siguen el juego
  let x0 = 0, y0 = 0, t0 = 0, toque = null;
  const rayo = new THREE.Raycaster(), punto2 = new THREE.Vector2(), centro = new THREE.Vector3();
  $('c').addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); });
  $('c').addEventListener('pointerup', (e) => {
    if (huboPellizco || Math.hypot(e.clientX - x0, e.clientY - y0) > 10 || performance.now() - t0 > 600) return;      // un pellizco no cuenta como toque (no pausa)
    rayo.setFromCamera(punto2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    if (rayo.ray.distanceToPoint(centro.copy(car.body.translation())) < 2.4) {
      toque = null;
      const q = car.body.rotation();
      if (1 - 2 * (q.x * q.x + q.z * q.z) <= 0.75) levantar();
      return;
    }
    const ahora = performance.now();
    if (toque && ahora - toque.t < 400 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 60) { toque = null; input.pulse('pause'); }
    else toque = { t: ahora, x: e.clientX, y: e.clientY };
  });
}
// dentro del menú se usa «click»: así se puede arrastrar la lista sin pulsar nada
const boton = (id, f) => $(id).addEventListener($(id).closest('#menu') ? 'click' : 'pointerdown', (e) => { e.preventDefault(); f(); });
boton('b-ir', () => irA(destino + 1));
boton('b-volver', () => { if (enCircuito(car.body.translation()) === act && !terminado) volverCircuito(); else colocar(seguro); });
boton('b-mapa', () => { mapa.style.display = mapa.style.display === 'block' ? 'none' : 'block'; pintarMapa(); });
const cambiarMarcha = () => { car.setGear(1 - car.gear); decir(car.gear === 0 ? 'Marcha corta · escalada' : 'Marcha larga · campo', 2); };
boton('b-marcha', cambiarMarcha);
function silencio() { const m = sonido.alternarMudo(); decir(m ? 'Sonido apagado' : 'Sonido activado', 1.5); $('b-sonido').textContent = 'Sonido: ' + (m ? 'no' : 'sí'); }
boton('b-datos', () => { $('b-datos').textContent = 'Datos en pantalla: ' + (document.body.classList.toggle('con-datos') ? 'sí' : 'no'); });
boton('b-final', () => { $('menu').classList.add('hide'); final.abrir(); });
const rotuloBrillo = () => { $('b-brillo').textContent = 'Pintura brillante: ' + (detalles.brillo ? 'sí' : 'no'); };
boton('b-brillo', () => { decir(detalles.alternarBrillo() ? 'Pintura brillante' : 'Pintura mate, como antes', 1.5); rotuloBrillo(); }); rotuloBrillo();
const rotuloEquipo = () => { $('b-equipo').textContent = equipo.texto(); };
boton('b-equipo', () => { equipo.siguiente(); decir(equipo.texto(), 1.5); rotuloEquipo(); }); rotuloEquipo();
// opacidad del mando en pantalla
{ const r = $('r-hud'), v = $('v-hud'), ver = () => { v.textContent = r.value + ' %'; }; r.value = opacidadMando(); ver(); r.addEventListener('input', () => { ponerOpacidadMando(+r.value); ver(); }); r.addEventListener('change', () => r.blur()); }
boton('b-sonido', silencio); $('b-sonido').textContent = 'Sonido: ' + (sonido.mudo ? 'no' : 'sí');
const menu = $('menu');
const rotular = () => { $('b-ruedas').textContent = extras.texto('goma'); $('b-season').textContent = 'Estación: ' + A.NOMBRE_EST[aspecto.estacion]; $('b-rain').textContent = 'Lluvia: ' + (aspecto.fx.clima.lluviaObj > 0.05 ? 'sí' : 'no'); };
boton('b-menu', () => { menu.classList.toggle('hide'); rotular(); });
boton('b-season', () => { decir('Estación: ' + aspecto.siguienteEstacion()); escala?.setEstacion(aspecto.estacion); pintarMusgo(aspecto.estacion); rotular(); });
escala?.setEstacion(aspecto.estacion); pintarMusgo(aspecto.estacion);
boton('b-rain', () => { decir(aspecto.alternarLluvia() ? 'Lluvia' : 'Se despeja'); rotular(); });
boton('b-hora', () => { aspecto.ambiente.avanzar(2); decir('Hora: ' + aspecto.ambiente.texto()); });
boton('b-ruedas', () => { extras.siguiente('goma'); neumaticos = extras.estado.goma > 0; camInit = false; decir(extras.texto('goma'), 1.2); rotular(); });      // para probar sin completar las tres
boton('b-camara', () => botonCamara());
const botonesExtra = [...document.querySelectorAll('[data-extra]')], rotularExtras = () => { for (const b of botonesExtra) b.textContent = extras.texto(b.dataset.extra); };
for (const b of botonesExtra) b.addEventListener('click', (ev) => { ev.preventDefault(); extras.siguiente(b.dataset.extra); camInit = false; rotularExtras(); decir(extras.texto(b.dataset.extra), 1.2); });
rotularExtras();
{ const bt = document.createElement('button'); bt.id = 'b-rayas'; const rot = () => { bt.textContent = 'COOL MODE: ' + (rayasPolvo.on ? 'sí' : 'no'); }; bt.addEventListener('click', (ev) => { ev.preventDefault(); rayasPolvo.poner(!rayasPolvo.on); rot(); }); rot(); const ref = document.getElementById('b-ruedas'); if (ref) ref.after(bt); }
neumaticos = extras.estado.goma > 0;
if (escala) escala.alPremio = (n, total, nombre) => decir('Premio ' + n + ' de ' + total + ' · ' + nombre, 3);
for (const b of document.querySelectorAll('.look')) {
  b.classList.toggle('act', b.dataset.look === A.LOOK);
  b.addEventListener('click', () => {                      // cada luz recarga la página: se guarda dónde está el coche
    const t = car.body.translation(), r = car.body.rotation();
    try { localStorage.setItem('rc_mundo_tono', b.dataset.look); sessionStorage.setItem('rc_mundo_luz', JSON.stringify(aspecto.estadoDia())); sessionStorage.setItem('rc_mundo_pos', JSON.stringify({ x: t.x, y: t.y + 0.4, z: t.z, yaw: Math.atan2(2 * (r.x * r.z + r.w * r.y), 1 - 2 * (r.x * r.x + r.y * r.y)) })); } catch (e) {}
    const u = new URL(location.href); for (const k of ['otth', 'anime', 'botw', 'pintada', 'look']) u.searchParams.delete(k); location.href = u.toString();
  });
}
let volviendo = false;
try { const p = JSON.parse(sessionStorage.getItem('rc_mundo_pos')); volviendo = !!p; sessionStorage.removeItem('rc_mundo_pos'); if (p) { colocar(p); seguro = { ...p }; } } catch (e) {}
// calidad automática: si va justo, menos hierba
let flojos = 0;
setInterval(() => { const h = aspecto.hierba, orden = ['pc', 'movil', 'ligero']; if (!h || !aspecto.conHierba || document.hidden || !fps) return; flojos = fps < 38 ? flojos + 1 : 0; const i = orden.indexOf(h.calidad); if (flojos >= 4 && i < 2) { h.setCalidad(orden[i + 1]); flojos = 0; decir('Hierba: calidad ' + orden[i + 1], 2); } }, 1000);

// LUCES PRO (12-dic): los valores que el autor ajustó en el visor
const brujula = crearBrujula({ escala });
const lucesNoche = crearLucesNoche({ model, scene, renderer, world, RAPIER, car, altura: hMalla, sol });
let intro = null;
const suave = crearSuave(car);
const rotuloEspuma = () => { $('b-espuma').textContent = 'Espuma en las piedras: ' + (conEspuma ? 'sí' : 'no'); };
boton('b-espuma', () => { conEspuma = !conEspuma; espuma?.ver(conEspuma); try { localStorage.setItem('rc_espuma', conEspuma ? '1' : '0'); } catch (e) {} decir(conEspuma ? 'Con espuma' : 'Sin espuma', 1.5); rotuloEspuma(); }); rotuloEspuma();
const rotuloSuave = () => { $('b-suave').textContent = 'Coche suave: ' + (suave.si ? 'sí' : 'no'); };
boton('b-suave', () => { decir(suave.alternar() ? 'Coche suave' : 'Como antes', 1.5); rotuloSuave(); }); rotuloSuave();
function dibujar(dt) {
  const t = car.body.translation(), r = car.body.rotation();
  model.root.position.set(t.x, t.y, t.z); model.root.quaternion.set(r.x, r.y, r.z, r.w);
  model.estado.descanso = saltar > 0; saltar = Math.max(0, saltar - 1);
  model.sync(car, dt);
  cocheFinal.actualizar(car, COLORES[extras.estado.color][0]);
  aspecto.fx.sinPolvo = extras.estado.polvo;
  extras.actualizar(pausado ? 0 : dt, camera, gas, aspecto.ambiente.A.noche);
  zonaUno?.saltarGrava(car, dt);
  escala?.viento(aspecto.fx.clima.viento); escala?.actualizar(dt, car);
  aguaPrueba(dt);
  mecer();
  balancines.forEach((b, i) => { if (b.ola) return; if (b.vaiven) { tablas[i].rotation.x = b.ang; tablas[i].position.y = b.pieza.pos[1] + b.dy; } else tablas[i].rotation.z = b.ang; });
  z2?.dibujar();
  if (hudXYZ) { const mz = z2.masCerca(t.x, t.z, t.y), cerca = mz && (mz.x - t.x) ** 2 + (mz.z - t.z) ** 2 < 900; hudXYZ.textContent = `x ${t.x.toFixed(1)}  y ${t.y.toFixed(1)}  z ${t.z.toFixed(1)}` + (cerca ? `  |  ${mz.ruta === 'C' ? 'Complicada' : 'Sencilla'} ${mz.ruta}${Math.floor(mz.s / 70) + 1}  k=${mz.i}` : '  |  ' + T.ZONAS[T.zona(t.x, t.z)]); }
  camara(dt);
  intro?.camara(camera, dt);
  aspecto.actualizar(dt);
  detalles.actualizar(aspecto.ambiente.A.noche);
  lucesNoche.actualizar(camera, aspecto.ambiente.A.noche);
  { const si = aspecto.estacion === 'verano' && aspecto.ambiente.A.noche < 0.5 && aspecto.fx.clima.lluvia < 0.2; if (chicharras && si !== chicharrasSi) { chicharrasSi = si; chicharras.poner(si); } }
  cielo.actualizar(pausado ? 0 : dt, camera, t, aspecto.ambiente.A.noche, aspecto.ambiente.A.hora, aspecto.fx.clima.lluvia);
  recortar();
  renderer.render(scene, camera);
  brujula.actualizar(camera, car, !intro?.activa && !final.tapada);
  rayasPolvo.dibujar(dt);
  lucesNoche.sol(camera, aspecto.ambiente.A.noche, aspecto.fx.clima.lluvia);
  pintarMapa();
  const c = enCircuito(t), alto = altura(t.x, t.z) * 0.14;
  $('info').innerHTML = `${T.ZONAS[T.zona(t.x, t.z)]}${c >= 0 ? ' · ' + circuitos[c].datos.nombre : ''}<br>Marcha ${car.gear + 1} · altura ${alto >= 0 ? '+' : '−'}${Math.abs(alto).toFixed(1)} m<br>`
    + `${A.NOMBRE_EST[aspecto.estacion]} · ${aspecto.ambiente.texto()} · ${A.NOMBRE_LOOK[A.LOOK]}<br>`
    + `${Math.floor(tiempo / 60)}:${String(Math.floor(tiempo % 60)).padStart(2, '0')} · ${Math.round(metros)} m reales<br>${fps} fps · peor ${peor} ms`;
}
function medir() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', medir); medir();

let acc = 0, previo = performance.now(), fps = 0, fn = 0, ft = 0, peor = 0, peorT = 0, peorCuenta = 0;
// CONTADOR DE FPS (12-dic): arriba a la izquierda, para medir en el móvil y en el PC
const marcaFps = document.body.appendChild(document.createElement('div'));
marcaFps.style.cssText = 'position:fixed;z-index:3;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));font:600 12px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.35);padding:2px 6px;border-radius:6px;pointer-events:none';
setInterval(() => { marcaFps.textContent = fps ? fps + ' fps' : '… fps'; }, 500);
function frame(ahora) { requestAnimationFrame(frame); tic(ahora); }
function tic(ahora) {
  const dt = Math.min(0.05, (ahora - previo) / 1000); previo = ahora;
  fn++; ft += dt; if (ft > 0.5) { fps = Math.round(fn / ft); fn = 0; ft = 0; }
  peorT = Math.max(peorT, dt); if (fn === 0 && (peorCuenta = (peorCuenta + 1) % 4) === 0) { peor = Math.round(peorT * 1000); peorT = 0; }      // el fotograma más lento de los últimos ~2 s
  let e = input.read(); if (intro?.activa) e = intro.control(dt);      // durante la entrada conduce ella
  gas = e.throttle;
  mando.setMarcha(car.gear);      // H / L en la tecla de marchas
  // cuando acaban los avisos de la última ruta, fundido a azul; mientras, el coche frena y no se hace caso al mando
  if (finPendiente && !avisando && !cola.length) { finPendiente = false; final.abrir(); }
  if (final.abierta) { e = { throttle: 0, steer: 0, handbrake: true }; gas = 0; }
  if (e.gear) cambiarMarcha();
  if (e.reset) irA(0);
  if (e.cam) botonCamara();
  if (e.lights) decir(lucesNoche.alternar(), 1.5);      // flecha de arriba del mando (o tecla L)
  if (e.mute) silencio();
  if (e.pause) { pausado = !pausado; mando.setPausa(pausado); sonido.pausar(pausado); }
  if (pausado || final.tapada || editor.activo) acc = 0; else acc += dt;
  if (volverCam && !intro?.activa && Math.abs(car.speed) > 0.6) {
    const k = 1 - Math.exp(-1.3 * dt); orbita.yaw -= orbita.yaw * k; orbita.pitch -= orbita.pitch * k; orbita.zoom += (1 - orbita.zoom) * k;
    if (!movida()) { orbita.yaw = orbita.pitch = 0; orbita.zoom = 1; volverCam = false; }
  }
  let n = 0; while (acc >= DT && n < 6) { suave.guardar(); paso(e); acc -= DT; n++; }
  if (n === 6) acc = 0;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  suave.dibujar(pausado || final.tapada ? 1 : acc / DT, () => dibujar(dt));
  if (!pausado && !final.tapada) sonido.update(car, dt, intro?.activa ? intro.motor(e) : e, extras.atasco.estado.i);
}
// MENÚ Y ENTRADA: no salen con ?directo=1 ni al recargar para cambiar de luz
const bienvenida = () => decir('Marcha larga: campo · marcha corta: escalada', 6);
if (!new URLSearchParams(location.search).has('directo') && !volviendo) {
  intro = crearIntro({ car, sonido, altura, colocar: (s) => { colocar(s); seguro = { ...s }; }, alTerminar: () => { tiempo = 0; metros = 0; camInit = false; Object.assign(orbita, VISTA_ENTRADA); volverCam = true; } });
} else { document.getElementById('portada')?.remove(); document.body.classList.remove('intro'); bienvenida(); }
// antes de ofrecer JUGAR se preparan los materiales, para que la entrada no se atasque en negro
if (intro) { await window.avance?.(95); renderer.compile(scene, camera); dibujar(0.016); await window.avance?.(100); document.getElementById('portada')?.classList.add('listo'); }
requestAnimationFrame(frame);

// gancho de pruebas (el panel oculto no ejecuta requestAnimationFrame)
window.__mundo = { rayas: rayasPolvo, editor, fijas: fijasReg, z2, get espuma() { return espuma; }, paso: (e) => paso({ throttle: 0, steer: 0, handbrake: false, ...e }), suave, tic, model, get ruta() { return ruta; }, get caidas() { return caidas; }, get punto() { return punto; }, get intro() { return intro; }, equipo, detalles, extras, sonido, golpes, cielo, gas: (v) => { gas = v; }, uViva, world, escala, z1, levantar, nivelAgua, aspecto, hMalla, trozosVista, scene, camera, car, circuitos, altura, vias, resumen, renderer, orbita, DESTINOS, irA, T,
  estado: () => ({ act, idx: ruta.i, caidas, terminado, zona: T.zona(car.body.translation().x, car.body.translation().z), pos: Object.values(car.body.translation()).map((v) => +v.toFixed(2)) }),
  colocar: (x, z, tx, tz) => { colocar(mirando(x, z, tx, tz)); },
  avanzar(s, inp = {}) { for (let i = 0; i < Math.round(s / DT); i++) paso({ throttle: 0, steer: 0, handbrake: false, ...inp }); camInit = false; dibujar(0.016); return this.estado(); },
  ver() { camInit = false; dibujar(0.016); } };

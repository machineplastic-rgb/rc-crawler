import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { createNoise2D } from 'simplex-noise';
import { WORLD, mulberry32 } from './terrainGenerator.js';
import { createCrawler, SPEC, GRAVITY, ADVANCED, AYUDAS, MODOS_DIR, setProfile } from './crawlerVehicle.js';
import { crearSonido } from './sonidoRC.js';
import { crearMando } from './mando.js';
import { curveUniforms, setHorizon } from './curvedWorld.js';
import { buildWater, buildSky, buildClouds, COLORS, T, seasonUniforms } from './world.js';
import { createEfectos } from './efectos.js';
import { cargarRocas } from './rocas.js';
import { loadFj40Model } from './fj40-model.js';
import { ANIME } from './anime.js';
import { OTTH, OTTH_CFG, createOtth } from './otth.js';
import { BOTW, BOTW_CFG } from './botw.js';
import { PINTADA } from './pintada.js';
import { crearNubesAnime, NUBES_ACTIVAS } from './nubesAnime.js';
import { createAmbiente } from './ambiente.js';
import { buildRealWorld, REAL } from './realWorld.js';
import { crearZonas } from './zonas.js';
import { createSurfaceField, ESTACIONES } from './superficies.js';
import { createInput, TURBO_SALTO } from './input.js';
import { createHierbaAnime } from './hierbaAnime.js';

export const VERSION = 'v0.10';
const $ = (id) => document.getElementById(id);
const DT = 1 / 120;
// Un solo mundo (el terreno procedural de montañas y ríos a tamaño real, con curvatura Animal Crossing) y un solo coche (el FJ40 amarillo).
// 29-nov (Marcos): quitados los demás coches, el modo carretera y el modo procedural antiguo, y el kit de árboles/rocas ajeno (ahora kitPropio.js).
const QS = new URLSearchParams(location.search);
const MODE = 'real';
const FJ40_K = Math.min(0.0125, Math.max(0.005, (parseFloat(QS.get('tam')) || 3.2) / 450));   // ?tam=4.5 = coche de 4,5 m de largo (por defecto 3,2 m)
const PROFILE = 'fj40';
// opciones de calidad (útiles en ordenadores o móviles justos): ?sombras=0 sin sombras · ?pr=0.6 resolución interna máxima

function showError(err) {
  console.error(err);
  const el = $('loading');
  el.style.display = 'flex';
  el.innerHTML = '<div><b>Ups, algo ha fallado</b><br><small>' + String(err && err.stack ? err.stack : err).replace(/</g, '&lt;') + '</small></div>';
}
addEventListener('error', (e) => showError(e.error || e.message));
addEventListener('unhandledrejection', (e) => showError(e.reason));

start().catch(showError);

async function start() {
  const loadingMsg = (t) => { const el = $('loading'); if (el.firstChild) el.firstChild.textContent = t; };
  // si el navegador no tiene WebGL2 lo decimos claro, en vez de dejar la pantalla en blanco
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('Este navegador no tiene WebGL 2 (o tiene la aceleración por hardware desactivada). Prueba con Chrome o Edge actualizados.');
  await RAPIER.init();
  setProfile(PROFILE, { k: FJ40_K });

  // ------------------------------------------------ mundo (datos + físicas)
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = DT;
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const isTouch = matchMedia('(pointer: coarse)').matches;
  let maxPR = QS.get('pr') ? Math.max(0.3, +QS.get('pr')) : Math.min(devicePixelRatio || 1, isTouch ? 1.5 : 2);
  let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.toneMapping = (OTTH || BOTW) ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = QS.get('sombras') !== '0';
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.horizon);
  const camera = new THREE.PerspectiveCamera(62, 1, MODE !== 'procedural' ? 0.1 : 0.04, 900);

  const hemi = new THREE.HemisphereLight(T.hemiSky, T.hemiGround, T.hemiI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(T.sun, T.sunI);
  const sunDir = new THREE.Vector3(...T.sunDir).normalize();
  sun.castShadow = QS.get('sombras') !== '0';
  const big = MODE !== 'procedural';
  const smap = isTouch ? 1024 : 2048;
  sun.shadow.mapSize.set(smap, smap);
  const sh = big ? 40 : 6;
  Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 1, far: big ? 260 : 50 });
  sun.shadow.bias = big ? -0.0004 : -0.0005; sun.shadow.normalBias = big ? 0.12 : 0.02;
  scene.add(sun, sun.target);
  const sunDist = big ? 110 : 25;
  // SOMBRA ESTABLE (30-nov): la cámara de sombras sigue al coche pero «a saltos» de un píxel del mapa de sombras, para que la sombra no se mueva ni cambie al ir adelante o atrás
  const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sc = new THREE.Vector3(), _tu = new THREE.Vector3(0, 1, 0);
  function colocarSol(t) {
    const ts = (2 * sh) / smap; _sc.set(t.x, t.y, t.z);
    _sr.crossVectors(_tu, sunDir).normalize(); _su.crossVectors(sunDir, _sr).normalize();
    const px = _sc.dot(_sr), py = _sc.dot(_su), dx = px - Math.round(px / ts) * ts, dy = py - Math.round(py / ts) * ts;
    _sc.addScaledVector(_sr, -dx).addScaledVector(_su, -dy);
    sun.target.position.copy(_sc); sun.position.set(_sc.x + sunDir.x * sunDist, _sc.y + sunDir.y * sunDist, _sc.z + sunDir.z * sunDist);
  }

  // contexto del mundo según el modo
  let hierba = null, h = () => 0, riverZ = () => 0, start = WORLD.start, waterLevel = -100, water = null, hullInfo = {}, bounds = 60, carModel;
  let fogNear = 30 * T.fogK, fogFar = 115 * T.fogK;
  loadingMsg('CARGANDO EL MUNDO…');
  // solo terreno, río y puente: la vegetación, los árboles, troncos y piedras los crea otro departamento y se integrarán después (rw.utils)
  // mapa diseñado (30-nov): alturas 321x321 + datos (ríos, salida, puente, caminos). ?mapa=funciones usa el terreno antiguo por funciones.
  let datos = null, huellasRocas = [];
  if (QS.get('mapa') !== 'funciones') { try { const [bin, meta] = await Promise.all([fetch('./assets/mundo/alturas.f32').then((r) => r.arrayBuffer()), fetch('./assets/mundo/meta.json').then((r) => r.json())]); datos = { H: new Float32Array(bin), meta };
      if (QS.get('prueba')) { const H = datos.H, V = meta.V, cs = meta.cell, hf = meta.size / 2; for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const x = -hf + i * cs, z = -hf + j * cs, k = 1 - Math.min(1, Math.max(0, Math.max(Math.max(8 - x, x - 78), Math.max(66 - z, z - 196)) / 10)); if (k > 0) H[j * V + i] = H[j * V + i] * (1 - k) + 1.0 * k; } } } catch (err) { console.warn('Sin mapa diseñado, uso el terreno por funciones', err); } }
  // RUTAS DE PRUEBA (30-nov, Marcos: «varios caminos por todo el circuito» con la hierba formando pasillos): tools/generar_rutas.js las traza sobre el terreno (A*); se suman a los caminos del mapa
  // para que el terreno se pinte de tierra, el coche note el camino y la hierba deje pasillos. ?rutas=0 las quita.
  if (datos && QS.get('rutas') !== '0') { try { const extra = await fetch('./assets/mundo/rutas_hierba.json').then((r) => (r.ok ? r.json() : [])); datos.meta.caminos = datos.meta.caminos.concat(extra); } catch (err) { console.warn('Sin rutas de prueba', err); } }
  const zonas = crearZonas({ scene, size: REAL.size, chunk: 40 });   // 30-nov: todo se reparte en zonas de 40 m y solo se dibuja lo visible (zonas.js)
  const rw = buildRealWorld({ RAPIER, world, scene, noise2D: createNoise2D(mulberry32(1234)), datos, zonas });
  try { const listas = await Promise.all(['rocas.json', 'rocas_terreno.json'].concat(QS.get('prueba') ? ['rocas_prueba.json'] : []).map((f) => fetch('./assets/mundo/' + f).then((r) => (r.ok ? r.json() : [])).catch(() => []))); const lista = listas.flat(); window.__rocas = await cargarRocas({ scene, utils: rw.utils, h: rw.h, lista, zonas }); huellasRocas = window.__rocas.huellas || []; } catch (err) { console.warn('Sin rocas colocadas', err); }   // 30-nov: kit de rocas (assets/rocas/*.glb) colocado desde datos
  h = rw.h; riverZ = rw.riverZ; hierba = (OTTH || BOTW || ANIME || PINTADA) ? createOtth({ scene, h: rw.h, utils: rw.utils, puente: rw.puente, cfg: { ...(BOTW ? BOTW_CFG : OTTH_CFG), sinHierba: QS.get('hierba') !== 'vieja' }, sunDir }) : rw.hierba; start = rw.spawn; bounds = rw.half + 14; water = rw.water; waterLevel = 0;
  hullInfo = { rocks: rw.info.penascos, trees: rw.info.arboles, hullFails: rw.info.hullFails };
  fogNear = 80; fogFar = 340;
  loadingMsg('CARGANDO EL COCHE…');
  carModel = await loadFj40Model(FJ40_K, scene);
  scene.fog = new THREE.Fog(COLORS.horizon, fogNear, fogFar);
  // 28-nov (Marcos): sin niebla en el mundo real; la curvatura ya esconde la lejanía. Los modos antiguos la conservan.
  const setFog = (hz) => { if (MODE === 'real') { scene.fog.near = 1e6; scene.fog.far = 2e6; return; } scene.fog.near = hz.d ? hz.d * 0.55 : fogNear; scene.fog.far = hz.d ? Math.max(hz.d * 2, 45) : fogFar; };
  const sky = buildSky(); scene.add(sky);
  const clouds = buildClouds(mulberry32(7)); scene.add(clouds);
  const nubesAnime = ANIME && NUBES_ACTIVAS ? crearNubesAnime({ scene }) : null;   // 1-dic: Iluminación 1 = nubes bajas pintadas en el horizonte (nubesAnime.js); las de siempre se ocultan
  if (ANIME) clouds.visible = false;   // Iluminación 1: cielo sin nubes (por ahora)
  if (PINTADA) { const redonda = new THREE.IcosahedronGeometry(1, 2); clouds.traverse((o) => { if (o.isMesh) { o.geometry = redonda; o.material.flatShading = false; o.material.needsUpdate = true; o.scale.multiplyScalar(1.25); } }); }   // 1-dic: cúmulos redondos (Iluminación 4)
  // ciclo de día y noche (solo en el mundo real): mueve cielo, luces, nubes y agua; ambiente.A.noche (0-1) enciende los faros solos
  const ambiente = MODE === 'real' ? createAmbiente({ scene, renderer, hemi, sun, sunDir, sunDirBase: new THREE.Vector3(...T.sunDir).normalize(), sky, clouds, water, horizonColor: COLORS.horizon, estacion: ESTACIONES.includes(QS.get('estacion')) ? QS.get('estacion') : ((ANIME || OTTH || BOTW) ? 'verano' : 'primavera'), seasonUniforms }) : null;

  const spawnY = MODE !== 'procedural' ? 1.0 : 0.35;   // 28-nov: antes 2,6 m; la caída desde tan alto hundía el chasis al aterrizar con la suspensión blanda
  const car = createCrawler(RAPIER, world, start.x, h(start.x, start.z) + spawnY, start.z, start.yaw);
  if (QS.get('clasico') === '1') AYUDAS.clasico = true;   // 1-dic: ?clasico=1 = sin las ayudas de crawler (4WS, crabeo, dirección progresiva, diferenciales)
  let pausado = false;
  const sonido = crearSonido();   // 1-dic: motor eléctrico + servo (arranca con el primer toque/tecla; M = silencio)
  // estaciones (30-nov): ?estacion=primavera|verano|otono|invierno (por defecto primavera); solo físicas por ahora
  const estQ = new URLSearchParams(location.search).get('estacion');
  const campo = createSurfaceField({ h, slopeAt: rw.utils.slopeAt, dRiver: rw.utils.dRiver, pathDistance: rw.utils.pathDistance, PATH_W: rw.utils.PATH_W, estacion: ESTACIONES.includes(estQ) ? estQ : ((ANIME || OTTH || BOTW) ? 'verano' : 'primavera') });
  car.surfaceAt = campo.at;
  // HIERBA ANIME (30-nov): mechones con el aspecto de la demo, en manchas, con hierba alta junto a las rocas altas; colores por estación (invierno: sin hierba). ?hierba=0 la quita · ?hierba=movil|ligero fuerza la calidad · ?hierba=vieja = la de antes
  let hierbaA = null;
  if (QS.get('hierba') !== '0' && QS.get('hierba') !== 'vieja') {
    try { const tl = new THREE.TextureLoader(), [mapaH, mascaraH] = await Promise.all([tl.loadAsync('./assets/tex/hierba_mapa.png'), tl.loadAsync('./assets/tex/hierba_mascara.png')]); const qh = QS.get('hierba'); hierbaA = createHierbaAnime({ scene, h, utils: rw.utils, puente: rw.puente, spawn: start, rocas: huellasRocas, mapa: mapaH, mascara: mascaraH, estacion: campo.estacion, preset: ['pc', 'movil', 'ligero'].includes(qh) ? qh : null }); } catch (err) { console.warn('Sin hierba anime', err); }
  }
  // EFECTOS (30-nov): agua que salpica y hace ondas, barro y huellas, nieve, suciedad del coche, lluvia, viento y partículas de estación
  const fx = createEfectos({ scene, h, waterLevel, estacion: campo.estacion });
  fx.setLluvia(parseFloat(QS.get('lluvia')) || 0); fx.clima.lluvia = fx.clima.lluviaObj; if (QS.get('viento') !== null) fx.setViento(parseFloat(QS.get('viento')) || 0);
  const NOMBRES_EST = { primavera: 'Primavera', verano: 'Verano', otono: 'Otoño', invierno: 'Invierno' };
  function cambiarEstacion(e) { campo.setEstacion(e); fx.setEstacion(e); hierbaA && hierbaA.setEstacion(e); ambiente && ambiente.setEstacion(e); say('Estación: ' + NOMBRES_EST[e]); }
  const siguienteEstacion = () => cambiarEstacion(ESTACIONES[(ESTACIONES.indexOf(campo.estacion) + 1) % 4]);
  const alternarLluvia = () => { fx.setLluvia(fx.clima.lluviaObj > 0.05 ? 0 : 0.85); say(fx.clima.lluviaObj > 0.05 ? 'Lluvia' : 'Se despeja'); };
  scene.add(carModel.root);
  const model = carModel;

  // ------------------------------------------------ controles y HUD
  const input = createInput();
  // HUD minimalista: dos sticks (círculos) y un menú de tres puntos con luces, cámara, enderezar y créditos
  const mando = crearMando(input);   // 1-dic: cruceta (dirección, luces, cámara) + X acelerar, B frenar, A marcha, Start pausa; sustituye a los sticks y botones redondos
  const menu = $('menu'), cerrarMenu = () => { menu.classList.add('hide'); $('b-menu').classList.remove('on'); };
  $('b-menu').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const abrir = menu.classList.contains('hide'); menu.classList.toggle('hide', !abrir); $('b-menu').classList.toggle('on', abrir); });
  // MENÚ ⋮ (1-dic, Marcos): las 4 iluminaciones una debajo de otra para compararlas (se guarda la elección y se recarga), más Estación y Lluvia. Luces, cámara, enderezar y créditos se quitan del menú (siguen en el mando y el teclado: R, H).
  { const act = OTTH ? 2 : BOTW ? 3 : PINTADA ? 4 : 1; document.querySelectorAll('#menu .ilum').forEach((b) => { const n = Number(b.dataset.ilum); b.classList.toggle('act', n === act); b.addEventListener('click', () => { try { localStorage.setItem('rc_ilum', String(n)); } catch (e) {} const u = new URL(location.href); for (const k of ['otth', 'anime', 'botw', 'pintada']) u.searchParams.delete(k); location.href = u.toString(); }); }); }

  $('b-rain').addEventListener('pointerdown', () => { alternarLluvia(); cerrarMenu(); }); $('b-season').addEventListener('pointerdown', () => { siguienteEstacion(); cerrarMenu(); });
  addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'KeyP') alternarLluvia(); else if (e.code === 'KeyE') siguienteEstacion(); else if (e.code === 'KeyV') { fx.setViento(fx.clima.viento > 1 ? 0.3 : fx.clima.viento + 0.5); say('Viento ' + fx.clima.viento.toFixed(1)); } });

  addEventListener('pointerdown', (e) => { if (!menu.classList.contains('hide') && !menu.contains(e.target) && e.target !== $('b-menu') && !$('b-menu').contains(e.target)) cerrarMenu(); });

  const hud = { speed: $('speed'), gear: $('gear'), diff: $('diff'), msg: $('msg'), fps: $('fps'), water: $('water') };
  const verBase = 'RC CRAWLER · demo ' + VERSION + ' · mundo';
  $('ver').textContent = verBase;
  let msgT = 0, clockT = 0;
  const say = (t, secs = 2) => { hud.msg.textContent = t; hud.msg.style.opacity = 1; msgT = secs; };
  const updateHud = () => {
    hud.gear.textContent = ADVANCED.gears ? 'MARCHA ' + SPEC.gears[car.gear].name : 'ARCADE';
    const nomDir = AYUDAS.modo === 'auto' ? (car.gear === 0 ? '4WS (traseras al revés)' : 'DELANTERA') : { delantera: 'DELANTERA', '4ws': '4WS (traseras al revés)', crabeo: 'CRABEO' }[AYUDAS.modo];
    const clasicoYa = AYUDAS.clasico || (AYUDAS.porMarcha && ADVANCED.gears && car.gear === 1);
    hud.diff.textContent = clasicoYa ? (AYUDAS.clasico ? 'MODO CLÁSICO' : '') : (ADVANCED.diffLock ? (car.diffLock ? 'DIFERENCIALES BLOQUEADOS' : 'DIFERENCIALES LIBRES') : '') + ' · DIRECCIÓN ' + nomDir;
    hud.diff.classList.toggle('lock', car.diffLock);
  };
  updateHud();
  const gearUI = () => { const t = $('gear-txt'); if (t) t.textContent = car.gear === 0 ? '1' : '2'; };
  gearUI();
  say('Arrastra para girar la cámara', 4);

  // ------------------------------------------------ cámara (distancias según el tamaño del coche)
  const ck = FJ40_K / 0.0072;   // escala del coche (1 = 3,2 m)
  const cs = PROFILE === 'fj40' ? 0.72 * FJ40_K / 0.0072 : PROFILE === 'jeep' ? 0.85 : 1;   // el coche del desierto es más corto que el camión
  const camModes = MODE !== 'procedural' ? [
    { name: 'CERCA', back: 7 * cs, up: 2.9 * cs, look: 2.2 * cs, lookUp: 1.2 * cs },   // 30-nov (Marcos: acercar un poco la cámara): antes 9 / 3,6 / 2,6 / 1,3 (≈ 7 m del coche, ahora ≈ 5,5 m)
    { name: 'LEJOS', back: 13.5 * cs, up: 6.5 * cs, look: 2.8 * cs, lookUp: 1.4 * cs },
    { name: 'AÉREA', back: 3.2 * cs, up: 9.5 * cs, look: 1.6 * cs, lookUp: 0 },   // 30-nov: desde arriba, para ver las ruedas y el borde de un puente o una subida
    { name: 'RUEDAS', rig: true, pos: [2.1 * ck, 1.1 * ck, -0.6 * ck], target: [0.4 * ck, -0.2 * ck, 1.3 * ck], fov: 72 },   // pegada al coche, a la izquierda y algo detrás de la rueda delantera: se ve la rueda, el terreno y el obstáculo
  ] : [
    { name: 'CERCA', back: 1.15, up: 0.55, look: 0.35, lookUp: 0.1 },
    { name: 'LEJOS', back: 2.4, up: 1.15, look: 0.5, lookUp: 0.1 },
    { name: 'PILOTO', fpv: true, pos: [0, 0.06, 0.3], fov: 78 },
  ];
  const camMinH = big ? 0.7 : 0.16, camAbove = big ? 1.4 : 0.12, camMinDist = big ? 1.8 : 0.35, camGap = big ? 0.5 : 0.15;
  // PRUEBA de curvatura (apagada por defecto): distancia a la que el suelo se pierde en el horizonte (0 = mundo plano)
  // En el mundo real la curvatura Animal Crossing va ENCENDIDA (tecla K para probar otros horizontes); en los modos antiguos, apagada.
  const horizons = MODE === 'real'
    ? [{ name: 'Horizonte 28 m', d: 28 }, { name: 'Horizonte 70 m', d: 70 }, { name: 'Horizonte 150 m', d: 150 }, { name: 'PLANO (sin curva)', d: 0 }]
    : [{ name: 'PLANO (sin curva)', d: 0 }, { name: '35 m', d: 35 }, { name: '60 m', d: 60 }, { name: '20 m', d: 20 }];
  let horizonIdx = 0, curvH = big ? 3.5 : 0.6;
  let camMode = 0, camYaw = start.yaw, camInit = false;
  const camPos = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), camQ = new THREE.Quaternion();

  // CÁMARA ORBITAL: arrastra con el ratón o con el dedo sobre la pantalla para girar alrededor del coche (rueda del ratón = zoom).
  // Al conducir, el giro vuelve solo detrás del coche; parado, se queda donde lo dejes.
  const orbit = { yaw: 0, pitch: 0, zoom: 1, dragging: false };
  {
    let pid = null, lx = 0, ly = 0;
    let sx = 0, sy = 0, st0 = 0, moved = 0;
    canvas.addEventListener('pointerdown', (e) => { pid = e.pointerId; lx = e.clientX; ly = e.clientY; orbit.dragging = true; sx = e.clientX; sy = e.clientY; st0 = performance.now(); moved = 0; try { canvas.setPointerCapture?.(e.pointerId); } catch (_) {} });
    canvas.addEventListener('pointermove', (e) => {
      if (!orbit.dragging || e.pointerId !== pid) return;
      orbit.yaw -= (e.clientX - lx) * 0.006; orbit.pitch = Math.max(-0.45, Math.min(1.0, orbit.pitch + (e.clientY - ly) * 0.004));
      moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); lx = e.clientX; ly = e.clientY;
    });
    // 30-nov (Marcos): si el coche está volcado, tocarlo (un toque, sin arrastrar) lo endereza
    const tocarCoche = (e) => {
      if (!car || car.telemetry.upY >= 0.5 || rescue || moved > 12 || performance.now() - st0 > 500) return;
      const t = car.body.translation(), r = canvas.getBoundingClientRect(), p = new THREE.Vector3(t.x, t.y + 0.5, t.z).project(camera);
      if (p.z > 1) return;
      const px = r.left + (p.x + 1) / 2 * r.width, py = r.top + (1 - p.y) / 2 * r.height;
      if (Math.hypot(e.clientX - px, e.clientY - py) < Math.max(110, r.height * 0.18)) { resetCar(false); model.reparar && model.reparar(); say('¡Arriba!'); }
    };
    const end = (e) => { if (e.pointerId === pid) { if (e.type === 'pointerup') tocarCoche(e); orbit.dragging = false; pid = null; } };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); orbit.zoom = Math.max(0.5, Math.min(2.2, orbit.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
  }

  function updateCamera(dt) {
    const t = car.body.translation(), r = car.body.rotation();
    const carPos = tmpV.set(t.x, t.y, t.z).clone();
    tmpQ.set(r.x, r.y, r.z, r.w);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(tmpQ);
    const mode = camModes[camMode];
    if (mode.fpv) {
      const p = new THREE.Vector3(...mode.pos).applyQuaternion(tmpQ).add(carPos);
      camera.position.copy(p);
      camQ.slerp(tmpQ, 1 - Math.exp(-14 * dt));
      camera.quaternion.copy(camQ);
      camera.rotateY(Math.PI + orbit.yaw); camera.rotateX(-orbit.pitch * 0.6);   // mirar alrededor desde la cabina; los 180° porque el coche avanza por +Z y la cámara mira por su -Z (sin ellos el piloto miraba hacia atrás)
      camera.fov = mode.fov;
    } else if (mode.rig) {
      // Cámara pegada al coche (RUEDAS). 30-nov: ya no atraviesa el coche ni el terreno: (1) un rayo desde el coche hacia la cámara la acerca si hay algo sólido en medio
      // (ladera, muro, roca), (2) si queda dentro de la caja del coche se empuja hacia fuera, (3) durante el enderezado no se retrasa (así no cruza el coche al girar).
      const Y = new THREE.Vector3(0, 1, 0);
      const lp = new THREE.Vector3(...mode.pos).applyAxisAngle(Y, orbit.yaw).applyQuaternion(tmpQ).add(carPos);
      const lt = new THREE.Vector3(...mode.target).applyAxisAngle(Y, orbit.yaw).applyQuaternion(tmpQ).add(carPos);
      const from = carPos.clone().add(new THREE.Vector3(0, 0.6 * ck, 0).applyQuaternion(tmpQ));
      const dir = lp.clone().sub(from), len = dir.length(); dir.divideScalar(len);
      const hit = world.castRay(new RAPIER.Ray({ x: from.x, y: from.y, z: from.z }, { x: dir.x, y: dir.y, z: dir.z }), len, true, undefined, undefined, undefined, car.body);
      const want = hit ? from.clone().addScaledVector(dir, Math.max(0.7, hit.timeOfImpact - 0.3)) : lp;
      if (!camInit || rescue) { camPos.copy(want); camInit = true; } else camPos.lerp(want, 1 - Math.exp(-14 * dt));
      // fuera de la caja del coche (en ejes del coche): lado ±1,45 · largo ±2,35 (0,6 m por fuera de la carrocería y del repuesto) · alto -0,6 a 2,1 (en unidades del coche × ck)
      const inv = tmpQ.clone().invert(), loc = camPos.clone().sub(carPos).applyQuaternion(inv), hx = 1.45 * ck, hz = 2.35 * ck, y0 = -0.6 * ck, y1 = 2.1 * ck;
      if (Math.abs(loc.x) < hx && Math.abs(loc.z) < hz && loc.y > y0 && loc.y < y1) {
        const px = hx - Math.abs(loc.x), pz = hz - Math.abs(loc.z), py = Math.min(loc.y - y0, y1 - loc.y);
        if (py <= px && py <= pz) loc.y = (loc.y - y0 < y1 - loc.y) ? y0 : y1; else if (px <= pz) loc.x = Math.sign(loc.x || 1) * hx; else loc.z = Math.sign(loc.z || 1) * hz;
        camPos.copy(loc.applyQuaternion(tmpQ)).add(carPos);
      }
      const minY2 = h(camPos.x, camPos.z) + 0.25; if (camPos.y < minY2) camPos.y = minY2;
      camera.position.copy(camPos); camera.up.set(0, 1, 0); camera.lookAt(lt);
      camera.fov = mode.fov;
      if (!orbit.dragging && (Math.abs(car.speed) > 1.5 || Math.abs(inputState.throttle) > 0.1)) orbit.yaw -= orbit.yaw * (1 - Math.exp(-0.7 * dt));
    } else {
      const wantYaw = Math.atan2(fwd.x, fwd.z);
      let d = wantYaw - camYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      camYaw += d * (1 - Math.exp(-2.6 * dt));
      // el giro manual vuelve poco a poco detrás del coche mientras se conduce
      if (!orbit.dragging && (Math.abs(car.speed) > 1.5 || Math.abs(inputState.throttle) > 0.1)) { orbit.yaw -= orbit.yaw * (1 - Math.exp(-0.7 * dt)); orbit.pitch -= orbit.pitch * (1 - Math.exp(-0.3 * dt)); }
      const yawT = camYaw + orbit.yaw, dist = Math.hypot(mode.back, mode.up) * orbit.zoom, elev = Math.max(0.04, Math.min(1.45, Math.atan2(mode.up, mode.back) + orbit.pitch));
      const behind = new THREE.Vector3(-Math.sin(yawT) * dist * Math.cos(elev), dist * Math.sin(elev), -Math.cos(yawT) * dist * Math.cos(elev));
      const target = carPos.clone().add(behind);
      // si algo sólido (tronco, roca, suelo) queda entre el coche y la cámara, la acercamos
      const from = new THREE.Vector3(carPos.x, carPos.y + camAbove, carPos.z);
      const dir = target.clone().sub(from), len = dir.length();
      dir.divideScalar(len);
      const hit = world.castRay(new RAPIER.Ray({ x: from.x, y: from.y, z: from.z }, { x: dir.x, y: dir.y, z: dir.z }), len, true, undefined, undefined, undefined, car.body);
      if (hit) target.copy(from).addScaledVector(dir, Math.max(camMinDist, hit.timeOfImpact - camGap));
      if (!camInit) { camPos.copy(target); camInit = true; }
      camPos.lerp(target, 1 - Math.exp(-9 * dt));
      const minY = h(camPos.x, camPos.z) + camMinH;
      if (camPos.y < minY) camPos.y = minY;
      camera.position.copy(camPos);
      const look = carPos.clone(); look.y += mode.lookUp;
      look.x += Math.sin(camYaw) * mode.look; look.z += Math.cos(camYaw) * mode.look;
      camera.lookAt(look);
      camera.fov = 62;
    }
    camera.updateProjectionMatrix();
  }

  // ------------------------------------------------ bucle
  let acc = 0, last = performance.now(), flipT = 0, fpsAcc = 0, fpsN = 0, qualT = 0, simMs = 0;
  // PARPADEO EN BLANCO (29-nov): la resolución dinámica cambiaba el tamaño del lienzo DESPUÉS de dibujar, dentro del mismo fotograma: el lienzo se vaciaba y salía un fotograma en blanco.
  // Ahora el cambio se aplica al PRINCIPIO del siguiente fotograma (se dibuja justo después) y con histéresis: baja si va justo, sube solo tras 12 s buenos y 20 s sin bajar.
  let prPending = null, bajoDesde = -99, buenosT = 0, tReloj = 0, hierbaCool = -99;
  const inputState = { throttle: 0, steer: 0, handbrake: false, turbo: false };

  function resize() {
    const w = innerWidth, hgt = innerHeight;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();
  $('loading').style.display = 'none';

  // ENDEREZAR (28-nov, Marcos: «no me gusta el estilo»): antes era un teletransporte seco. Ahora el coche se eleva, gira en el aire hasta quedar de pie
  // (sin cambiar hacia dónde mira) y se posa suavemente sobre el punto MÁS ALTO del suelo bajo su huella, así nunca aparece metido en el terreno ni en una roca baja.
  let rescue = null, skipImpact = 0;   // skipImpact: fotogramas sin medir golpes tras reaparecer
  const RESCUE_DUR = 0.95;
  // PUESTA EN CAMINO (1-dic, Marcos: se quedó atascado en el borde del puente y «enderezar» no lo sacaba, porque lo dejaba de pie en el mismo sitio): si el coche está en el puente, en el agua o
  // ya se enderezó hace poco en el mismo sitio, se coloca en el punto del CAMINO más cercano que sea suelo firme (fuera del puente y del río, poca pendiente), mirando a lo largo del camino.
  let caminoPts = null, ultimoEnderezado = { t: -99, x: 1e9, z: 1e9 };
  function puntosDeCamino() {
    if (caminoPts) return caminoPts; caminoPts = [];
    const L = (datos && datos.meta && datos.meta.caminos) || rw.utils.PATHS || [], pu = rw.puente;
    for (const p of L) for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.ceil(len / 4));
      for (let k = 0; k < n; k++) {
        const x = ax + dx * k / n, z = az + dz * k / n, y = h(x, z), enPuente = pu && Math.abs(x - pu.x) < (pu.ancho || 4) / 2 + 10 && z > pu.zA - 12 && z < pu.zB + 12;
        if (y < 0.7 || enPuente || rw.utils.dRiver(x, z) < 7 || rw.utils.slopeAt(x, z) > 0.5) continue;
        caminoPts.push({ x, z, tx: dx / len, tz: dz / len });
      }
    }
    return caminoPts;
  }
  function puntoDeCamino(x, z, fx, fz) {
    let mejor = null, dmin = 1e18; for (const p of puntosDeCamino()) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < dmin) { dmin = d; mejor = p; } }
    if (!mejor) return null; const sgn = mejor.tx * fx + mejor.tz * fz < 0 ? -1 : 1;   // mira a lo largo del camino, en el sentido más parecido al que llevaba
    return { x: mejor.x, z: mejor.z, yaw: Math.atan2(mejor.tx * sgn, mejor.tz * sgn) };
  }
  function resetCar(toStart) {
    if (toStart) {
      rescue = null; skipImpact = 4; model.reparar && model.reparar();
      car.reset(start.x, h(start.x, start.z) + spawnY, start.z, start.yaw);
    } else {
      const t = car.body.translation(), r = car.body.rotation();
      tmpQ.set(r.x, r.y, r.z, r.w);
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(tmpQ);
      const yaw = Math.hypot(f.x, f.z) > 0.35 ? Math.atan2(f.x, f.z) : camYaw;   // si está de punta o boca abajo, se usa hacia donde miraba la cámara
      const pu = rw.puente, alPuente = pu && Math.abs(t.x - pu.x) < (pu.ancho || 4) / 2 + 8 && t.z > pu.zA - 10 && t.z < pu.zB + 10, enAgua = h(t.x, t.z) < 0.6;
      const repetido = tReloj - ultimoEnderezado.t < 20 && Math.hypot(t.x - ultimoEnderezado.x, t.z - ultimoEnderezado.z) < 10; ultimoEnderezado = { t: tReloj, x: t.x, z: t.z };
      if (alPuente || enAgua || repetido) {   // se queda atascado en el puente/agua o «enderezar» no basta -> al camino
        const pc = puntoDeCamino(t.x, t.z, Math.sin(yaw), Math.cos(yaw));
        if (pc) { rescue = null; skipImpact = 4; model.reparar && model.reparar(); car.reset(pc.x, h(pc.x, pc.z) + spawnY, pc.z, pc.yaw); camYaw = pc.yaw; camInit = false; car.steer = 0; flipT = 0; camQ.copy(tmpQ.identity()); ultimoEnderezado = { t: -99, x: 1e9, z: 1e9 }; say('Te hemos puesto en el camino', 2.5); return; }
      }
      let top = h(t.x, t.z);
      for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 2.2], [0, -2.2], [1.2, 2.2], [-1.2, 2.2], [1.2, -2.2], [-1.2, -2.2]]) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        top = Math.max(top, h(t.x + dx * c + dz * s, t.z - dx * s + dz * c));
      }
      rescue = { t: 0, p0: new THREE.Vector3(t.x, t.y, t.z), q0: new THREE.Quaternion(r.x, r.y, r.z, r.w), q1: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), y1: top + 1.0, x: t.x, z: t.z, qt: new THREE.Quaternion() };
    }
    car.steer = 0; flipT = 0; camQ.copy(tmpQ.identity());
  }
  function stepRescue() {   // llamado en cada paso de física mientras dura el enderezado
    const R = rescue; R.t += DT;
    const k = Math.min(1, R.t / RESCUE_DUR), e = k * k * (3 - 2 * k);
    const y = Math.max(R.p0.y + (R.y1 - R.p0.y) * e, R.p0.y) + Math.sin(Math.PI * k) * 0.9;   // sube más de lo necesario y se posa
    R.qt.slerpQuaternions(R.q0, R.q1, e);
    car.body.setTranslation({ x: R.x, y: y, z: R.z }, true);
    car.body.setRotation({ x: R.qt.x, y: R.qt.y, z: R.qt.z, w: R.qt.w }, true);
    car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); car.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    if (R.t >= RESCUE_DUR) rescue = null;
  }
  const simStep = (st) => { if (rescue) stepRescue(); else car.update(st, DT, waterLevel); world.step(); };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt; tReloj += dt;
    if (prPending !== null) { pr = prPending; prPending = null; renderer.setPixelRatio(pr); resize(); }

    const inp = window.__rcInput || input.read();
    if (window.__rcInput) { inp.gear = inp.diff = inp.reset = inp.cam = inp.horizon = inp.hop = false; }
    if (inp.gear && ADVANCED.gears) { car.setGear(1 - car.gear); updateHud(); gearUI(); say(car.gear === 0 ? 'Marcha 1 · reductora: más fuerza, menos velocidad (subidas y rocas)' : 'Marcha 2 · larga'); }
    if (inp.diff && ADVANCED.diffLock) { car.diffLock = !car.diffLock; updateHud(); say(car.diffLock ? 'Diferenciales BLOQUEADOS: las 4 ruedas empujan' : 'Diferenciales libres'); }
    if (inp.steerMode) { AYUDAS.modo = MODOS_DIR[(MODOS_DIR.indexOf(AYUDAS.modo) + 1) % MODOS_DIR.length]; updateHud(); say({ auto: 'Dirección AUTO: 4 ruedas directrices en la marcha 1, solo delanteras en la 2', delantera: 'Dirección solo en las ruedas delanteras', '4ws': 'Dirección 4WS: las traseras giran al revés (giro más cerrado)', crabeo: 'CRABEO: las traseras giran en el mismo sentido (avance en diagonal)' }[AYUDAS.modo], 3); }
    if (inp.classic) { AYUDAS.clasico = !AYUDAS.clasico; updateHud(); say(AYUDAS.clasico ? 'MODO CLÁSICO: sin 4WS, ni crabeo, ni dirección progresiva, ni diferenciales' : 'Ayudas de crawler ACTIVADAS', 3); }
    if (inp.mute) say(sonido.alternarMudo() ? 'Sonido apagado' : 'Sonido activado', 1.5);
    if (inp.pause) { pausado = !pausado; mando.setPausa(pausado); sonido.pausar(pausado); }
    if (inp.cam) { camMode = (camMode + 1) % camModes.length; say('Cámara ' + camModes[camMode].name); }
    if (inp.reset) { resetCar(false); model.reparar && model.reparar(); say('¡Arriba!'); }
    if (inp.lights && model.estado) { model.estado.luces = ((model.estado.luces + 2) % 4) - 1; say(['Luces automáticas (se encienden de noche)', 'Luces apagadas', 'Faros', 'Faros y antinieblas'][model.estado.luces + 1]); }
    if (inp.time && ambiente) { ambiente.avanzar(2); say('Hora: ' + ambiente.texto()); }
    if (inp.horizon) { horizonIdx = (horizonIdx + 1) % horizons.length; say('Horizonte: ' + horizons[horizonIdx].name); }
    if (inp.hop && TURBO_SALTO) car.hop();
    if (inp.help) $('help').classList.toggle('hide');
    inputState.throttle = inp.throttle; inputState.steer = inp.steer; inputState.handbrake = inp.handbrake; inputState.turbo = TURBO_SALTO && !!inp.turbo;

    if (pausado) acc = 0;   // 1-dic: Start / Esc congela la simulación (la imagen sigue dibujándose)
    const t0 = performance.now();
    let steps = 0;
    while (acc >= DT && steps < 5) {
      simStep(inputState);
      acc -= DT; steps++;
    }
    if (steps === 5) acc = 0;
    if (!pausado) sonido.update(car, dt, inputState);
    simMs = simMs * 0.9 + (performance.now() - t0) * 0.1;

    if (car.assist) say('¡Impulso para salir del atasco!', 1.5);
    // vigilancia: caída al vacío / volcado
    const t = car.body.translation();
    if (t.y < -6 || Math.abs(t.x) > bounds || Math.abs(t.z) > bounds) { resetCar(true); say('Te has salido del mundo: vuelta a la salida'); }
    if (car.telemetry.upY < 0.25) { flipT += dt; if (flipT > 2.5) { say('Toca el coche para enderezarlo', 1.5); } } else flipT = 0;

    // visual
    const r = car.body.rotation();
    model.root.position.set(t.x, t.y, t.z);
    model.root.quaternion.set(r.x, r.y, r.z, r.w);
    if (model.estado) { model.estado.throttle = inputState.throttle; model.estado.descanso = !!rescue || skipImpact > 0; skipImpact = Math.max(0, skipImpact - 1); }
    model.sync(car, dt);
    if (hierba) { if (hierba.setLuz && ambiente) hierba.setLuz(ambiente.A.noche, sunDir.y); hierba.update(car, dt); }   // 2-dic: las motas toman el color de la hora (luciérnagas de noche)
    fx.update(dt, car, camera, model); campo.setMojado(fx.clima.lluvia); ambiente && ambiente.setLluvia(fx.clima.lluvia);
    if (water) water.uniforms.uTime.value = now / 1000;
    updateCamera(dt);
    if (hierbaA) hierbaA.update(camera.position, t, dt, { sunDir, noche: ambiente ? ambiente.A.noche : 0, lluvia: fx.clima.lluvia, viento: fx.clima.viento });
    zonas.update(camera.position, h(camera.position.x, camera.position.z), horizons[horizonIdx].d, curvH, t);
    if (nubesAnime) nubesAnime.update(camera.position, sunDir, ambiente ? ambiente.A.noche : 0, dt);
    if (ambiente) { ambiente.update(dt, camera.position); if (model.estado) model.estado.noche = ambiente.A.noche; clockT -= dt; if (clockT < 0) { clockT = 1; $('ver').textContent = verBase + ' · ' + ambiente.texto(); } }
    // curvatura centrada en la CÁMARA y calculada desde su altura (apagada por defecto)
    const camH = Math.min(big ? 12 : 2.5, Math.max(big ? 1 : 0.15, camera.position.y - h(camera.position.x, camera.position.z)));
    curvH += (camH - curvH) * (1 - Math.exp(-4 * dt));
    const hz = horizons[horizonIdx];
    setHorizon(hz.d, curvH);
    curveUniforms.uPlayerPos.value.copy(camera.position);
    setFog(hz);
    sky.position.copy(camera.position);
    clouds.position.set(t.x, 0, t.z);
    clouds.rotation.y += dt * (0.004 + 0.006 * fx.viento.length());
    colocarSol(t);

    renderer.render(scene, camera);

    // HUD
    hud.gear.textContent = (ADVANCED.gears ? 'MARCHA ' + SPEC.gears[car.gear].name : 'ARCADE') + (car.turbo ? ' · TURBO' : '');
    hud.speed.textContent = Math.abs(car.speed * 3.6).toFixed(1);
    hud.water.style.opacity = car.submersion > 0.15 ? 1 : 0;
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) hud.msg.style.opacity = 0; }
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5) {
      const fps = fpsN / fpsAcc;
      hud.fps.textContent = fps.toFixed(0) + ' fps · fís ' + simMs.toFixed(1) + ' ms · res ' + pr.toFixed(2);
      // resolución dinámica: baja si va justo, sube solo tras un rato bueno (sin oscilar)
      qualT += fpsAcc;
      if (fps > 56) buenosT += fpsAcc; else buenosT = 0;
      if (qualT > 2) {
        // CALIDAD AUTOMÁTICA DE LA HIERBA (1-dic): si los fps caen, primero baja la hierba (pc -> móvil -> ligero) y luego la resolución
        const ordenH = ['pc', 'movil', 'ligero'], iH = hierbaA ? ordenH.indexOf(hierbaA.calidad) : 9;
        if (fps < 38 && hierbaA && iH < 2 && tReloj - hierbaCool > 5) { hierbaA.setCalidad(ordenH[iH + 1]); hierbaCool = tReloj; buenosT = 0; say('Hierba: calidad ' + ordenH[iH + 1], 2); }
        else if (fps < 40 && pr > 0.6) { prPending = Math.max(0.6, pr - 0.15); bajoDesde = tReloj; buenosT = 0; }
        else if (fps < 26 && pr <= 0.61 && sun.castShadow) { sun.castShadow = false; say('Sombras desactivadas para ir más fluido', 3); }
        else if (buenosT > 12 && pr < maxPR && tReloj - bajoDesde > 20) { prPending = Math.min(maxPR, pr + 0.1); buenosT = 0; }
        qualT = 0;
      }
      fpsAcc = 0; fpsN = 0;
    }
  }
  requestAnimationFrame(frame);

  // gancho de pruebas: avanza la simulación N segundos con una entrada dada y dibuja un fotograma, sin depender de requestAnimationFrame
  // (útil cuando el navegador del panel está oculto y va a 1 fps)
  function advance(secs, inp = {}, cam = 0) {
    const st = { throttle: 0, steer: 0, handbrake: false, turbo: false, ...inp };
    for (let i = 0; i < Math.round(secs / DT); i++) { simStep(st); if (hierba && i % 12 === 0) hierba.update(car, 12 * DT); if (i % 6 === 0) fx.update(6 * DT, car, camera, model); }
    const t = car.body.translation(), r = car.body.rotation();
    model.root.position.set(t.x, t.y, t.z); model.root.quaternion.set(r.x, r.y, r.z, r.w); model.sync(car);
    for (let i = 0; i < 40; i++) updateCamera(0.05);
    if (hierbaA) { for (let i = 0; i < 12; i++) hierbaA.update(camera.position, t, 0.02, { sunDir, noche: ambiente ? ambiente.A.noche : 0, lluvia: 0, viento: 0.5 }); }
    zonas.update(camera.position, h(camera.position.x, camera.position.z), horizons[horizonIdx].d, curvH, t);
    curvH = Math.min(big ? 12 : 2.5, Math.max(big ? 1 : 0.15, camera.position.y - h(camera.position.x, camera.position.z)));
    setHorizon(horizons[horizonIdx].d, curvH); curveUniforms.uPlayerPos.value.copy(camera.position);
    setFog(horizons[horizonIdx]);
    sky.position.copy(camera.position);
    colocarSol(t);
    renderer.render(scene, camera);
    return { pos: [t.x, t.y, t.z].map((v) => +v.toFixed(2)), speed: +car.speed.toFixed(2), upY: +car.telemetry.upY.toFixed(2), contacts: car.telemetry.contacts };
  }
  window.__rc = { SPEC, zonas, fx, cambiarEstacion, campo, car, world, camera, scene, renderer, h, THREE, RAPIER, hullInfo, resetCar, model, riverZ, hierba, hierbaA, ambiente, input, curveUniforms, mode: MODE, water, setCam: (i) => { camMode = i; }, advance };
}

// ASPECTO DEL MUNDO (4-dic, el autor): se traen del juego publicado las tres iluminaciones (anime de verano, hierba cálida, pintada), las estaciones, la hierba y el mundo curvo tipo Animal Crossing.
// Usa los mismos módulos de public/js (no se copia nada); aquí solo se conectan con el terreno del mundo en anillo.
import * as THREE from 'three';
import { ANIME } from '../public/js/anime.js';
import { OTTH, OTTH_CFG, createOtth } from '../public/js/otth.js';
import { BOTW } from '../public/js/botw.js';
import { PINTADA } from '../public/js/pintada.js';
import { curveUniforms, patchCurvature, setHorizon } from '../public/js/curvedWorld.js';
import { buildPaintedTerrain, buildSky, buildClouds, seasonUniforms, T as TEMA, COLORS } from '../public/js/world.js';
import { createAmbiente, GRADOS } from '../public/js/ambiente.js';
import { createEfectos } from '../public/js/efectos.js';
import { createSurfaceField, ESTACIONES } from '../public/js/superficies.js';
import { createHierbaAnime } from '../public/js/hierbaAnime.js';
import { carpetUniforms } from '../public/js/world.js';
import { mulberry32 } from '../public/js/terrainGenerator.js';
import { LOOK, NOMBRE_LOOK, prepararPaleta, tintarSuelo } from './paleta.js';
export { LOOK, NOMBRE_LOOK };



export const NOMBRE_EST = { primavera: 'Primavera', verano: 'Verano', otono: 'Otoño', invierno: 'Invierno' };
export const HORIZONTES = [28, 33, 40, 50, 70, 150, 0];      // 5-dic, el autor: probar 33 y 40 frente a 28 y 50

const guardado = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

export function prepararRenderer(renderer) {
  renderer.toneMapping = (OTTH || BOTW) ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
}

// ---------------------------------------- terreno pintado (hierba / tierra / roca con texturas, como el juego)
// pesos(x, z, y, pendiente) -> [hierba, tierra, roca]
export function terrenoPintado({ n, medio, pos, idx, pesos, altura }) {
  const vertices = new Float32Array(pos), paso = (medio * 2) / n;
  const malla = buildPaintedTerrain({ n, vertices, indices: new Uint32Array(idx) }, 1, { tile: 10 });
  const wts = malla.geometry.getAttribute('wts');
  for (let k = 0; k < wts.count; k++) {
    const x = vertices[k * 3], y = vertices[k * 3 + 1], z = vertices[k * 3 + 2];
    const pend = Math.hypot(altura(x + 1, z) - altura(x - 1, z), altura(x, z + 1) - altura(x, z - 1)) / 2;
    const [g, t, r] = pesos(x, z, y, pend), s = g + t + r || 1;
    wts.setXYZ(k, g / s, t / s, r / s);
  }
  // altura exacta de la malla (la misma que se pisa): la usan la hierba y los efectos, y es mucho más barata que la fórmula
  const V = n + 1;
  const hMalla = (x, z) => {
    const fx = Math.max(0, Math.min(n - 1e-6, (x + medio) / paso)), fz = Math.max(0, Math.min(n - 1e-6, (z + medio) / paso)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
    const A = vertices[(j * V + i) * 3 + 1], B = vertices[(j * V + i + 1) * 3 + 1], D = vertices[((j + 1) * V + i) * 3 + 1], E = vertices[((j + 1) * V + i + 1) * 3 + 1];
    return u + v <= 1 ? A + (B - A) * u + (D - A) * v : E + (D - E) * (1 - u) + (B - E) * (1 - v);
  };
  return { malla, hMalla };
}

// ---------------------------------------- curvatura: se aplica a todo lo ya construido
export function curvarEscena(raiz) {
  const hechos = new Set();
  raiz.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of [].concat(o.material)) if (!hechos.has(m) && !m.userData.sinCurva) { hechos.add(m); patchCurvature(m); m.needsUpdate = true; }
  });
}

export async function crearAspecto({ renderer, scene, camera, hemi, sun, car, model, altura, hMalla, spawn, lineas, regatos, charca, enBajada, esRoca, circuitos, distCircuito, puntosCircuito, agua, nivelAgua, zonaDe, extraHierba, sueloCamara }) {
  const q = new URLSearchParams(location.search);
  let estacion = ESTACIONES.includes(q.get('estacion')) ? q.get('estacion') : (ESTACIONES.includes(guardado('rc_mundo_est')) ? guardado('rc_mundo_est') : 'verano');
  let hz = 33;                 // 5-dic, el autor: horizonte fijo
  let conHierba = true;        // 5-dic, el autor: hierba siempre

  // cielo, nubes y ciclo de día
  const sunDir = new THREE.Vector3(...TEMA.sunDir).normalize();
  scene.background = new THREE.Color(COLORS.horizon); scene.fog = null;
  const sky = buildSky(); scene.add(sky);
  const nubes = buildClouds(mulberry32(7)); scene.add(nubes);
  if (ANIME) nubes.visible = false;
  if (PINTADA) { const redonda = new THREE.IcosahedronGeometry(1, 2); nubes.traverse((o) => { if (o.isMesh) { o.geometry = redonda; o.material.flatShading = false; o.material.needsUpdate = true; o.scale.multiplyScalar(1.25); } }); }
  prepararPaleta(estacion);
  const ambiente = createAmbiente({ scene, renderer, hemi, sun, sunDir, sunDirBase: sunDir.clone(), sky, clouds: nubes, water: null, horizonColor: COLORS.horizon, estacion, seasonUniforms, suave: true });
  const motas = createOtth({ scene, h: hMalla, cfg: { ...OTTH_CFG, sinHierba: true }, sunDir });
  const fx = createEfectos({ scene, h: hMalla, waterLevel: -100, nivel: nivelAgua, estacion });     // salpicaduras: cada tramo de agua a su altura

  // distancias para la hierba y el agarre
  const dSegmento = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  const dLineas = (ls, x, z) => { let m = 99; for (const l of ls) for (let i = 1; i < l.length; i++) { const d = dSegmento(x, z, l[i - 1], l[i]); if (d < m) m = d; } return m; };
  const celdas = new Map();                                  // dónde hay madera baja o roca de los circuitos: ahí no crece hierba
  for (const [x, z] of puntosCircuito) { const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); (celdas.get(k) || celdas.set(k, []).get(k)).push([x, z]); }
  const dOcupado = (x, z) => { let m = 99; const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of celdas.get((i + a) + ',' + (j + b)) || []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) m = d; } return m; };
  const utils = {
    PATH_W: 4,
    pathDistance: (x, z) => Math.min(dLineas(lineas, x, z), dOcupado(x, z) + 2.2),
    dRiver: (x, z) => Math.min(dLineas(regatos, x, z), (Math.hypot((x - charca.x) / charca.rx, (z - charca.z) / charca.rz) - 1.15) * charca.rz + 5, enBajada(x, z) ? 0 : 99),
    slopeAt: (x, z) => (esRoca(x, z) ? 1.2 : Math.hypot(hMalla(x + 1, z) - hMalla(x - 1, z), hMalla(x, z + 1) - hMalla(x, z - 1)) / 2),
  };
  // agarre según estación (solo en el campo: en los circuitos se queda como estaba ajustado)
  const campo = createSurfaceField({ h: (x, z) => hMalla(x, z), slopeAt: utils.slopeAt, dRiver: (x, z) => dLineas(regatos, x, z), pathDistance: (x, z) => dLineas(lineas, x, z), PATH_W: 4, estacion });
  const firme = { tipo: 'roca', grip: 1, rod: 0, lat: 1, vel: 1 };
  car.surfaceAt = (x, z) => (circuitos.some((c) => distCircuito(c, x, z, 2) === 0) ? firme : campo.at(x, z));

  let hierba = null;
  const SELLOS = q.get('pintado') !== '0' && q.get('flores') !== '0';      // 14-dic: atlas de sellos (hierba + flores); ?flores=0 = la de antes
  try {
    const tl = new THREE.TextureLoader(), [mapa, mascara] = await Promise.all([tl.loadAsync('./assets/tex/hierba_mapa.png'), tl.loadAsync(SELLOS ? '../visor-assets/tex/' + (matchMedia('(pointer: coarse)').matches ? 'baja' : 'alta') + '/hierba_sellos.png' : './assets/tex/hierba_mascara.png')]);
    // con bloques encima del suelo, la hierba nace sobre lo que se pisa
    const E = extraHierba, hH = E ? E.alto : hMalla;
    const uH = E ? { ...utils, pathDistance: (x, z) => (E.crece(x, z) ? (E.sinHierba(x, z) ? 0 : 99) : utils.pathDistance(x, z)), dRiver: (x, z) => (E.crece(x, z) ? 99 : utils.dRiver(x, z)), slopeAt: (x, z) => (E.crece(x, z) ? 0 : utils.slopeAt(x, z)) } : utils;
    hierba = createHierbaAnime({ scene, h: hH, utils: uH, spawn, mapa, mascara, estacion, preset: q.get('calidad'), cfg: { sellos: SELLOS, parche: 16, alto: +q.get('altoHierba') || 1.35, alturaMin: -100, zonaUmbral: 0.6, pasillo: 0, anchoCamino: 5, ...(E ? { extra: E.crece, anchoCamino: 2 } : {}) } });
  } catch (err) { console.warn('Sin hierba', err); }
  const mallasHierba = () => scene.children.filter((o) => o.name === 'hierba_anime' || o.name === 'hierba_alta');
  const ponerHierba = (si) => {
    conHierba = si; guardar('rc_mundo_hierba', si ? '1' : '0');
    if (!si && hierba) { hierba.liberar(); for (const m of mallasHierba()) m.visible = false; }
    if (si && hierba) hierba.setEstacion(estacion);
  };
  if (!conHierba) ponerHierba(false);

  const pintarAgua = () => { agua.uniforms.uShallow.value.setHex(GRADOS[estacion].agua[0]); agua.uniforms.uDeep.value.setHex(GRADOS[estacion].agua[1]); };
  pintarAgua();
  tintarSuelo(estacion);

  function setEstacion(e) { prepararPaleta(e); estacion = e; guardar('rc_mundo_est', e); campo.setEstacion(e); fx.setEstacion(e); ambiente.setEstacion(e); tintarSuelo(e); if (hierba && conHierba) hierba.setEstacion(e); pintarAgua(); }

  // ---------- por fotograma ----------
  let curvH = 3.5, hzUso = hz;
  // LUZ SEGÚN LA ZONA (el autor): puentes = verano de día · escalada = atardecer · bosque = noche (cambios de 10 s). Al bajar al valle amanece y desde ahí la hora corre sola.
  const HORA_ZONA = [12, 18.2, 21.8];
  const HORA_INICIO = Number(new URLSearchParams(location.search).get('hora')) || 21.8;      // 12-dic, el autor: la demo empieza de noche
  const HORA_FIJA = true;      // 5-dic, el autor, para la demo: sin hora dinámica (se queda en la de inicio; false la recupera)
  const dia = { fase: 'zonas', zona: 0, tramo: null, espera: 0 };
  try { const g = JSON.parse(sessionStorage.getItem('rc_mundo_luz')); sessionStorage.removeItem('rc_mundo_luz'); if (g) Object.assign(dia, { fase: g.fase, zona: g.zona }); ambiente.set(g ? g.hora : HORA_INICIO); } catch (e) { ambiente.set(HORA_INICIO); }
  ambiente.A.dia = dia.fase === 'libre' ? 600 : 0;
  // un tramo es una lista de pasos [segundos, hora de llegada]
  const mover = (pasos, luego) => { dia.tramo = { pasos, i: 0, t: 0, de: ambiente.A.hora, luego }; };
  function relojZonas(dt) {
    if (!HORA_FIJA && dia.fase !== 'libre') {
      const t = car.body.translation(), zPlano = zonaDe(t.x, t.z), z = zPlano === 3 && t.y > -3 ? dia.zona : zPlano;      // el valle solo cuenta si de verdad se ha bajado (asomarse desde un mirador no cambia la hora)
      dia.espera = z !== dia.zona && dia.fase === 'zonas' ? dia.espera + dt : 0;
      if (dia.espera > 0.6 || (dia.espera > 0 && dt > 0.3)) {
        dia.espera = 0; dia.zona = z;
        const h = ambiente.A.hora;
        if (z === 3) {                                   // el valle: amanece
          dia.fase = 'amanecer';
          if (h > 17 || h < 5) mover([[4, 29], [30, 8]], () => { dia.fase = 'libre'; ambiente.A.dia = 600; });
          else { dia.fase = 'libre'; ambiente.A.dia = 600; dia.tramo = null; }
        } else if (z === 1 && h < 16) mover([[2, 16], [8, HORA_ZONA[1]]]);      // casi todo el cambio de color se ve repartido en los 10 s
        else if (z === 0 && h > 16 && h < 19) mover([[8, 16], [2, HORA_ZONA[0]]]);
        else mover([[10, HORA_ZONA[z]]]);
      }
    }
    const m = dia.tramo;
    if (!m) return;
    m.t += dt;
    const [dur, hasta] = m.pasos[m.i], u = Math.min(1, m.t / dur);
    ambiente.set((m.de + (hasta - m.de) * u) % 24);
    if (u >= 1) { m.i++; m.t = 0; m.de = hasta % 24; if (m.i >= m.pasos.length) { dia.tramo = null; m.luego && m.luego(); } }
  }
  const sd = new THREE.Vector3(), suW = new THREE.Vector3(), colAgua = new THREE.Color();
  // SOL MÁS REALISTA (4-dic, el autor): luz más baja (sombras largas), más contraste entre sol y sombra, y sombra sobre la hierba
  const SOL_ALTO = Math.sin(36 * Math.PI / 180), luzDir = new THREE.Vector3();
  const sombraU = { uSombra: { value: null }, uSombraM: { value: sun.shadow.matrix }, uSombraOn: { value: 0 } }, parcheados = new WeakSet();
  const base = { hemi: null, sol: null };
  function contraste(luz, clave, factor) { const b = base[clave]; if (!b || Math.abs(luz.intensity - b.puesto) > 1e-6) base[clave] = { orig: luz.intensity, puesto: 0 }; luz.intensity = base[clave].puesto = base[clave].orig * factor; }
  function sombraEnHierba() {
    for (const o of scene.children) {
      const m = o.material;
      if (!m || !m.isShaderMaterial || !o.name.startsWith('hierba_') || parcheados.has(m)) continue;
      parcheados.add(m);
      Object.assign(m.uniforms, sombraU);
      m.vertexShader = 'uniform mat4 uSombraM; varying vec4 vSombra;\n' + m.vertexShader.replace('vec2 dd = wp.xz - uPlayerPos.xz;', 'vSombra = uSombraM * vec4(wp.xyz + vec3(0.0, 0.3, 0.0), 1.0);\n      vec2 dd = wp.xz - uPlayerPos.xz;');
      m.fragmentShader = 'precision highp sampler2DShadow; uniform sampler2DShadow uSombra; uniform float uSombraOn; varying vec4 vSombra;\n' + m.fragmentShader.replace(/\}\s*$/, `
      vec3 sc = vSombra.xyz / vSombra.w;
      if (uSombraOn > 0.0 && sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0) {
        vec2 px = vec2(1.0 / 1400.0);
        float luz = 0.25 * (texture(uSombra, vec3(sc.xy + px * vec2(-1.0, -0.4), sc.z - 0.0015)) + texture(uSombra, vec3(sc.xy + px * vec2(0.4, -1.0), sc.z - 0.0015))
          + texture(uSombra, vec3(sc.xy + px * vec2(1.0, 0.4), sc.z - 0.0015)) + texture(uSombra, vec3(sc.xy + px * vec2(-0.4, 1.0), sc.z - 0.0015)));
        vec3 azul = gl_FragColor.rgb * vec3(0.70, 0.65, 0.77);      // en la hierba, su mismo color más oscuro (a juego con el suelo)
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(azul, gl_FragColor.rgb, luz), uSombraOn);
      } }`);
      m.needsUpdate = true;
    }
  }
  function actualizar(dt, inp) {
    const t = car.body.translation();
    motas.setLuz(ambiente.A.noche, sunDir.y); motas.update(car, dt);
    fx.update(dt, car, camera, model); campo.setMojado(fx.clima.lluvia); ambiente.setLluvia(fx.clima.lluvia);
    relojZonas(dt);
    ambiente.update(dt, camera.position);
    model.estado.noche = ambiente.A.noche;
    carpetUniforms.uNoche.value = ambiente.A.noche; carpetUniforms.uHonda.value = ambiente.A.honda || 0;      // apaga el suelo y la hierba de noche (aunque se quite la hierba)
    // la curva se centra en la cámara y se calcula desde su altura
    const camH = Math.min(12, Math.max(1, camera.position.y - (sueloCamara ? sueloCamara(camera.position) : hMalla(camera.position.x, camera.position.z))));      // 10-dic: sueloCamara (solo zona 2) = el suelo REAL bajo la cámara (rocas), no la malla de terreno
    curvH = dt > 0.3 ? camH : curvH + (camH - curvH) * (1 - Math.exp(-4 * dt));
    hzUso = hz;
    setHorizon(hzUso, curvH); curveUniforms.uPlayerPos.value.copy(camera.position);
    if (hierba && conHierba) hierba.update(camera.position, t, dt, { sunDir, noche: ambiente.A.noche, lluvia: fx.clima.lluvia, viento: fx.clima.viento });
    sky.position.copy(camera.position);
    nubes.position.set(t.x, 0, t.z); nubes.rotation.y += dt * 0.006;
    // agua: corriente, y más oscura de noche
    agua.uniforms.uTime.value += dt; agua.uniforms.uLuz.value = (1 - 0.7 * ambiente.A.noche) * (1 - 0.8 * (ambiente.A.honda || 0)) * (1 - 0.25 * fx.clima.lluvia);
    sombraEnHierba();
    const dia01 = 1 - ambiente.A.noche;
    sombraU.uSombra.value = sun.shadow.map ? sun.shadow.map.depthTexture : null; sombraU.uSombraOn.value = sun.shadow.map ? dia01 * (1 - 0.7 * fx.clima.lluvia) : 0;
    contraste(hemi, 'hemi', 1 - 0.06 * dia01); contraste(sun, 'sol', 1 + 0.3 * dia01);
    luzDir.copy(sunDir);
    if (luzDir.y > SOL_ALTO) { const k = Math.sqrt(1 - SOL_ALTO * SOL_ALTO) / (Math.hypot(luzDir.x, luzDir.z) || 1); luzDir.set(luzDir.x * k, SOL_ALTO, luzDir.z * k); }
    // sombra estable: la cámara de sombras sigue al coche a saltos de un píxel
    const cam = sun.shadow.camera, ts = (cam.right - cam.left) / sun.shadow.mapSize.x;
    sd.crossVectors(THREE.Object3D.DEFAULT_UP, luzDir).normalize(); suW.crossVectors(luzDir, sd).normalize();
    const c = new THREE.Vector3(t.x, t.y, t.z), px = c.dot(sd), py = c.dot(suW);
    c.addScaledVector(sd, -(px - Math.round(px / ts) * ts)).addScaledVector(suW, -(py - Math.round(py / ts) * ts));
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(luzDir, 90);
  }

  return {
    ambiente, fx, hierba, campo, actualizar, dia,
    reiniciarDia() { dia.fase = 'zonas'; dia.zona = 0; dia.tramo = null; ambiente.A.dia = 0; ambiente.set(HORA_INICIO); },
    estadoDia: () => ({ fase: dia.fase === 'amanecer' ? 'libre' : dia.fase, zona: dia.zona, hora: ambiente.A.hora }),
    get estacion() { return estacion; }, get horizonte() { return hz; }, get horizonteUso() { return hzUso; }, get conHierba() { return conHierba; }, get curva() { return curveUniforms.uCurvature.value; },
    setEstacion,
    siguienteEstacion() { setEstacion(ESTACIONES[(ESTACIONES.indexOf(estacion) + 1) % 4]); return NOMBRE_EST[estacion]; },
    siguienteHorizonte() { hz = HORIZONTES[(HORIZONTES.indexOf(hz) + 1) % HORIZONTES.length]; guardar('rc_mundo_hz', String(hz)); return hz; },
    setHorizonte(d) { hz = d; },
    alternarHierba() { ponerHierba(!conHierba); return conHierba; },
    alternarLluvia() { fx.setLluvia(fx.clima.lluviaObj > 0.05 ? 0 : 0.85); return fx.clima.lluviaObj > 0.05; },
  };
}

// CICLO DE DÍA Y NOCHE (29-nov, referencia: Over the Hill): amanecer rosado, día claro, tarde dorada, crepúsculo rosa-lila, noche azul con estrellas y luna.
// Mueve el cielo (degradado), la luz hemisférica, el sol (que de noche pasa a ser la luna), el color de las nubes y del agua, y expone `noche` (0 día … 1 noche)
// para que el coche encienda los faros solo. Reloj en horas 0-24. ?hora=17.5 fija la hora de salida · ?dia=300 segundos que dura un día completo (0 = congelado).
import * as THREE from 'three';
import { ANIME, ANIME_CFG } from './anime.js';
import { OTTH, OTTH_CFG } from './otth.js';
import { BOTW, BOTW_CFG } from './botw.js';
const AC = BOTW ? BOTW_CFG : OTTH ? OTTH_CFG : ANIME_CFG, ON = ANIME || OTTH || BOTW;   // look activo (?anime=1 o ?otth=1)

const C = (h) => new THREE.Color(h);
// hora, cielo arriba, horizonte, hemisférica cielo, hemisférica suelo, intensidad hemisférica, color del sol/luna, intensidad, nubes, brillo del agua, noche (0-1)
const KEYS = [
  [0,    0x060b1e, 0x17224a, 0x42549a, 0x1a1d30, 0.55, 0x86a0e0, 0.55, 0x222c55, 0.26, 1.0],
  [5,    0x070d22, 0x1b2752, 0x44569c, 0x1c1f33, 0.55, 0x86a0e0, 0.55, 0x242e58, 0.26, 1.0],
  [6.3,  0x3e5290, 0xf29a80, 0xffc9ae, 0x7d5d52, 1.15, 0xff9b66, 1.15, 0xe8a090, 0.62, 0.35],
  [8,    0x8dc1ea, 0xf6e2c4, 0xfff0dd, 0xc9b94a, 1.85, 0xffe2b0, 1.8, 0xf2f2ff, 0.95, 0.0],
  [12,   0x9fcbe8, 0xf3e8d4, 0xfff6e6, 0xd2c34a, 2.1, 0xfff3d0, 1.9, 0xe8f0ff, 1.0, 0.0],
  [16,   0x98c6e6, 0xf5e6cc, 0xfff2de, 0xcdbb48, 2.0, 0xffeac0, 1.9, 0xeaf0ff, 1.0, 0.0],
  [18,   0x7390d0, 0xffc490, 0xffdab4, 0xb28c42, 1.55, 0xffa860, 1.7, 0xf4b898, 0.82, 0.06],
  [19.6, 0x3b407c, 0xd9829f, 0xb89ccb, 0x5c4862, 0.95, 0xff7e56, 0.7, 0xc57ca4, 0.5, 0.5],
  [21,   0x0b1028, 0x2a2f62, 0x4a5aa0, 0x1d2034, 0.62, 0x86a0e0, 0.55, 0x2a3464, 0.3, 0.95],
  [24,   0x060b1e, 0x17224a, 0x42549a, 0x1a1d30, 0.55, 0x86a0e0, 0.55, 0x222c55, 0.26, 1.0],
];
const K = KEYS.map((k) => ({ t: k[0], top: C(k[1]), hor: C(k[2]), hSky: C(k[3]), hGnd: C(k[4]), hI: k[5], sun: C(k[6]), sunI: k[7], cloud: C(k[8]), water: k[9], noche: k[10] }));

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// GRADOS ARTÍSTICOS POR ESTACIÓN (30-nov, Marcos: «llevar los colores a su máxima expresión»: veranos blancos y cielos azules, otoños naranjas con sombras azules).
// Se mezclan con el ciclo de día/noche solo de día (w · (1 - noche)); de noche mandan las claves nocturnas. tinte* = multiplicador del color del suelo (hierba/tierra/roca), nieve = 0..1, agua = [orilla, fondo].
export const GRADOS = {
  primavera: { top: 0x4ea8ff, hor: 0xffe0e8, hSky: 0xfff0f2, hGnd: 0x9ad76a, sun: 0xfff1dc, sunK: 1.0, tinteH: [0.9, 1.14, 0.78], tinteT: [1.05, 0.98, 0.9], tinteR: [1, 1, 1.06], nieve: 0, agua: [0x45f2e2, 0x0a9bc4], w: 0.7 },
  verano: { top: 0x0a62ff, hor: 0xcdeaff, hSky: 0xffffff, hGnd: 0xffe7a0, sun: 0xffffff, sunK: 1.2, tinteH: [1.25, 1.12, 0.66], tinteT: [1.15, 1.04, 0.82], tinteR: [1.12, 1.06, 1], nieve: 0, agua: [0x3af0f0, 0x0a86d0], w: 0.82 },
  otono: { top: 0x3a86e8, hor: 0xffd2a8, hSky: 0xffb36e, hGnd: 0x3c5cc2, sun: 0xff9a40, sunK: 1.05, tinteH: [1.3, 1.02, 0.5], tinteT: [1.1, 0.88, 0.7], tinteR: [1.05, 0.96, 1.12], nieve: 0, agua: [0x38b8a8, 0x1a6478], w: 0.82 },
  invierno: { top: 0x4f92ff, hor: 0xc9e2ff, hSky: 0xd2e6ff, hGnd: 0x7f9be0, sun: 0xfff4e6, sunK: 0.95, tinteH: [1, 1, 1], tinteT: [1, 1, 1], tinteR: [1, 1, 1], nieve: 1, agua: [0xb4e8f2, 0x5aa0c4], w: 0.78 },
};
const GRIS_LLUVIA = new THREE.Color(0x7f8da0);

export function createAmbiente({ scene, renderer, hemi, sun, sunDir, sunDirBase, sky, clouds, water, horizonColor, estacion = 'primavera', seasonUniforms = null }) {
  const q = new URLSearchParams(location.search);
  const dia = q.get('dia') !== null && !isNaN(parseFloat(q.get('dia'))) ? parseFloat(q.get('dia')) : 360;   // segundos por día completo
  let G = GRADOS[estacion] || GRADOS.primavera;
  const A = { lluvia: 0, hora: q.get('hora') !== null && !isNaN(parseFloat(q.get('hora'))) ? parseFloat(q.get('hora')) % 24 : (ON ? AC.hora : 9.5), noche: 0, dia: (ON && q.get('dia') === null ? 0 : dia) };
  // cielo: recalcula el degradado de la esfera
  const skyGeo = sky.geometry, skyPos = skyGeo.attributes.position, skyCol = skyGeo.attributes.color;
  // estrellas y luna (visibles solo de noche)
  const N = 520, sp = new Float32Array(N * 3); let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, e = Math.asin(0.05 + rnd() * 0.95), r = 430; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const estrellas = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  estrellas.renderOrder = -9; estrellas.frustumCulled = false; scene.add(estrellas);
  const luna = new THREE.Mesh(new THREE.CircleGeometry(15, 24), new THREE.MeshBasicMaterial({ color: 0xf2f4ff, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  luna.renderOrder = -8; luna.frustumCulled = false; scene.add(luna);
  // vía láctea: banda de estrellas tenues violeta-azuladas (aditivas) y estrellas fugaces
  const NV = 1800, vp = new Float32Array(NV * 3), vc = new Float32Array(NV * 3), tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.9, 0.4, 0.3)), vv = new THREE.Vector3(), cv = new THREE.Color();
  for (let i = 0; i < NV; i++) { const a = rnd() * Math.PI * 2, off = (rnd() + rnd() + rnd() - 1.5) * 0.22, r = 428; vv.set(Math.cos(a) * Math.cos(off), Math.sin(off), Math.sin(a) * Math.cos(off)).applyMatrix4(tilt); if (vv.y < 0.02) vv.y = Math.abs(vv.y) + 0.02; vv.normalize().multiplyScalar(r); vp[i * 3] = vv.x; vp[i * 3 + 1] = vv.y; vp[i * 3 + 2] = vv.z; cv.setHSL(0.62 + rnd() * 0.12, 0.5, 0.45 + rnd() * 0.3); vc[i * 3] = cv.r; vc[i * 3 + 1] = cv.g; vc[i * 3 + 2] = cv.b; }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.BufferAttribute(vp, 3)); vg.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  const lactea = new THREE.Points(vg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  lactea.renderOrder = -9; lactea.frustumCulled = false; scene.add(lactea);
  const fug = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  fug.renderOrder = -7; fug.frustumCulled = false; scene.add(fug);
  const fg = { t: 99, dur: 0.9, next: 6, p: new THREE.Vector3(), d: new THREE.Vector3() };
  const cloudMat = clouds && clouds.children[0] && clouds.children[0].children[0] ? clouds.children[0].children[0].material : null;
  const waterBase = water ? [new THREE.Color(), new THREE.Color()] : null;
  const gc = new THREE.Color(), gc2 = new THREE.Color();
  const top = new THREE.Color(), hor = new THREE.Color(), tmp = new THREE.Color(), dayDir = new THREE.Vector3(), moonDir = new THREE.Vector3(0.45, 0.75, -0.35).normalize();
  let skyT = 99, last = { hora: -1 };

  function interp(hora) {
    let i = 0; while (i < K.length - 2 && hora >= K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], f = smooth(0, 1, (hora - a.t) / (b.t - a.t));
    return { a, b, f };
  }
  function aplicar() {
    const { a, b, f } = interp(A.hora);
    top.copy(a.top).lerp(b.top, f); hor.copy(a.hor).lerp(b.hor, f);
    A.noche = a.noche + (b.noche - a.noche) * f;
    const wd = G.w * (1 - A.noche), ll = A.lluvia;
    top.lerp(gc.setHex(G.top), wd); hor.lerp(gc.setHex(G.hor), wd);
    if (ll > 0.01) { top.lerp(GRIS_LLUVIA, 0.55 * ll * (1 - A.noche * 0.6)); hor.lerp(GRIS_LLUVIA, 0.7 * ll * (1 - A.noche * 0.6)); }
    if (ON && A.noche < 0.3) { top.setHex(AC.skyTop); hor.setHex(AC.skyHorizon); }   // cielo anime: cobalto arriba, celeste en medio, blanco azulado abajo
    for (let i = 0; i < skyPos.count; i++) {
      const t = Math.min(1, Math.max(0, skyPos.getY(i) / 450));
      if (ON && A.noche < 0.3) { if (t < 0.35) tmp.copy(hor).lerp(gc2.setHex(AC.skyMid), Math.pow(t / 0.35, 0.7)); else tmp.setHex(AC.skyMid).lerp(top, (t - 0.35) / 0.65); }
      else tmp.copy(hor).lerp(top, Math.pow(t, 0.6));
      skyCol.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    skyCol.needsUpdate = true;
    scene.background = hor.clone();
    document.documentElement.style.background = document.body.style.background = '#' + hor.getHexString();   // si el lienzo se vacía un instante, se ve el color del cielo y no blanco
    hemi.color.copy(a.hSky).lerp(b.hSky, f); hemi.groundColor.copy(a.hGnd).lerp(b.hGnd, f); hemi.intensity = (a.hI + (b.hI - a.hI) * f) * (1 - 0.3 * ll);
    hemi.color.lerp(gc.setHex(G.hSky), wd); hemi.groundColor.lerp(gc.setHex(G.hGnd), wd);
    sun.color.copy(a.sun).lerp(b.sun, f); sun.intensity = (a.sunI + (b.sunI - a.sunI) * f) * (1 + (G.sunK - 1) * wd) * (1 - 0.65 * ll);
    sun.color.lerp(gc.setHex(G.sun), wd);
    if (ON && A.noche < 0.3) { const k = 1 - A.noche / 0.3; sun.color.lerp(gc.setHex(AC.sunColor), k); sun.intensity += (AC.sunI - sun.intensity) * k * (1 - 0.65 * ll); hemi.color.lerp(gc.setHex(AC.hemiSky), k); hemi.groundColor.lerp(gc.setHex(AC.hemiGround), k); hemi.intensity += (AC.hemiI * (1 - 0.3 * ll) - hemi.intensity) * k; }
    // dirección: arco del sol de 6 h a 18 h; de noche, la luna (se mezcla en el amanecer y el crepúsculo)
    const ang = Math.min(1, Math.max(0, (A.hora - 6) / 12)), elev = (6 + Math.sin(Math.PI * ang) * 62) * Math.PI / 180;
    dayDir.set((-0.9 + 1.4 * ang) * Math.cos(elev), Math.sin(elev), 0.35 * Math.cos(elev)).normalize();   // sale por un lado, sube y se pone por el otro
    const wMoon = Math.max(smooth(20, 21.2, A.hora), 1 - smooth(5, 6.3, A.hora));
    sunDir.copy(dayDir).lerp(moonDir, wMoon).normalize();
    if (cloudMat) cloudMat.emissive.copy(a.cloud).lerp(b.cloud, f);
    if (waterBase) { const k = (a.water + (b.water - a.water) * f) * (1 - 0.25 * ll); waterBase[0].setHex(G.agua[0]); waterBase[1].setHex(G.agua[1]); water.uniforms.uShallow.value.copy(waterBase[0]).multiplyScalar(k); water.uniforms.uDeep.value.copy(waterBase[1]).multiplyScalar(k); }
    estrellas.material.opacity = smooth(0.55, 0.95, A.noche) * 0.95 * (1 - 0.9 * A.lluvia);
    lactea.material.opacity = smooth(0.7, 1.0, A.noche) * 0.8 * (1 - A.lluvia);
    luna.material.opacity = smooth(0.6, 0.95, A.noche);
    renderer.toneMappingExposure = (AC.exposure || 1.0) + 0.1 * A.noche;
  }
  aplicar();

  function update(dt, camPos) {
    if (A.dia > 0) A.hora = (A.hora + dt * 24 / A.dia) % 24;
    skyT += dt;
    if (skyT > 0.2) { skyT = 0; aplicar(); }
    estrellas.position.copy(camPos); lactea.position.copy(camPos); fug.position.copy(camPos);
    // estrella fugaz de vez en cuando (solo de noche y sin lluvia)
    fg.next -= dt;
    if (fg.next < 0 && A.noche > 0.85 && A.lluvia < 0.2) { fg.next = 12 + Math.random() * 22; fg.t = 0; const az = Math.random() * 6.28, el = 0.35 + Math.random() * 0.6; fg.p.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(420); fg.d.set(Math.random() - 0.5, -0.35 - Math.random() * 0.3, Math.random() - 0.5).normalize().multiplyScalar(90); }
    else if (fg.next < 0) fg.next = 3;
    if (fg.t < fg.dur) { fg.t += dt; const u = fg.t / fg.dur; fug.position.copy(camPos).addScaledVector(fg.d, u * fg.dur).add(fg.p); fug.scale.set(1, 1, 1); fug.lookAt(fug.position.clone().add(fg.d)); fug.scale.z = 26; fug.material.opacity = Math.sin(Math.PI * u) * 0.95; } else fug.material.opacity = 0;
    luna.position.copy(camPos).addScaledVector(moonDir, 400); luna.lookAt(camPos);
  }
  const texto = () => { const h = Math.floor(A.hora), m = Math.floor((A.hora - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
  function setEstacion(e) {
    if (!GRADOS[e]) return; G = GRADOS[e];
    if ((ANIME || BOTW) && e === 'verano') G = { ...G, tinteH: [1.32, 1.1, 0.58], tinteT: [1.0, 0.95, 0.85], w: 1 };   // 30-nov (Marcos): verano = campos de hierba amarilla dorada (antes verde saturado); el suelo bajo la hierba anime va dorado
    if (seasonUniforms) { seasonUniforms.uTinteHierba.value.set(...G.tinteH); seasonUniforms.uTinteTierra.value.set(...G.tinteT); seasonUniforms.uTinteRoca.value.set(...G.tinteR); seasonUniforms.uNieve.value = G.nieve; }
    aplicar();
  }
  setEstacion(estacion);
  return { A, setEstacion, setLluvia: (v) => { A.lluvia = v; if (seasonUniforms) seasonUniforms.uMojado.value = v; }, update, aplicar, texto, avanzar: (horas) => { A.hora = (A.hora + horas) % 24; aplicar(); }, set: (h) => { A.hora = h % 24; aplicar(); } };
}

// CICLO DE DÍA Y NOCHE (29-nov, referencia: Over the Hill): amanecer rosado, día claro, tarde dorada, crepúsculo rosa-lila, noche azul con estrellas y luna.
// Mueve el cielo (degradado), la luz hemisférica, el sol (que de noche pasa a ser la luna), el color de las nubes y del agua, y expone `noche` (0 día … 1 noche)
// para que el coche encienda los faros solo. Reloj en horas 0-24. ?hora=17.5 fija la hora de salida · ?dia=300 segundos que dura un día completo (0 = congelado).
import * as THREE from 'three';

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

export function createAmbiente({ scene, renderer, hemi, sun, sunDir, sunDirBase, sky, clouds, water, horizonColor }) {
  const q = new URLSearchParams(location.search);
  const dia = q.get('dia') !== null && !isNaN(parseFloat(q.get('dia'))) ? parseFloat(q.get('dia')) : 360;   // segundos por día completo
  const A = { hora: q.get('hora') !== null && !isNaN(parseFloat(q.get('hora'))) ? parseFloat(q.get('hora')) % 24 : 9.5, noche: 0, dia };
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
  const cloudMat = clouds && clouds.children[0] && clouds.children[0].children[0] ? clouds.children[0].children[0].material : null;
  const waterBase = water ? [water.uniforms.uShallow.value.clone(), water.uniforms.uDeep.value.clone()] : null;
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
    for (let i = 0; i < skyPos.count; i++) {
      const t = Math.min(1, Math.max(0, skyPos.getY(i) / 450));
      tmp.copy(hor).lerp(top, Math.pow(t, 0.6)); skyCol.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    skyCol.needsUpdate = true;
    scene.background = hor.clone();
    document.documentElement.style.background = document.body.style.background = '#' + hor.getHexString();   // si el lienzo se vacía un instante, se ve el color del cielo y no blanco
    hemi.color.copy(a.hSky).lerp(b.hSky, f); hemi.groundColor.copy(a.hGnd).lerp(b.hGnd, f); hemi.intensity = a.hI + (b.hI - a.hI) * f;
    sun.color.copy(a.sun).lerp(b.sun, f); sun.intensity = a.sunI + (b.sunI - a.sunI) * f;
    // dirección: arco del sol de 6 h a 18 h; de noche, la luna (se mezcla en el amanecer y el crepúsculo)
    const ang = Math.min(1, Math.max(0, (A.hora - 6) / 12)), elev = (6 + Math.sin(Math.PI * ang) * 62) * Math.PI / 180;
    dayDir.set((-0.9 + 1.4 * ang) * Math.cos(elev), Math.sin(elev), 0.35 * Math.cos(elev)).normalize();   // sale por un lado, sube y se pone por el otro
    const wMoon = Math.max(smooth(20, 21.2, A.hora), 1 - smooth(5, 6.3, A.hora));
    sunDir.copy(dayDir).lerp(moonDir, wMoon).normalize();
    if (cloudMat) cloudMat.emissive.copy(a.cloud).lerp(b.cloud, f);
    if (waterBase) { const k = a.water + (b.water - a.water) * f; water.uniforms.uShallow.value.copy(waterBase[0]).multiplyScalar(k); water.uniforms.uDeep.value.copy(waterBase[1]).multiplyScalar(k); }
    estrellas.material.opacity = smooth(0.55, 0.95, A.noche) * 0.95;
    luna.material.opacity = smooth(0.6, 0.95, A.noche);
    renderer.toneMappingExposure = 1.0 + 0.1 * A.noche;
  }
  aplicar();

  function update(dt, camPos) {
    if (A.dia > 0) A.hora = (A.hora + dt * 24 / A.dia) % 24;
    skyT += dt;
    if (skyT > 0.2) { skyT = 0; aplicar(); }
    estrellas.position.copy(camPos);
    luna.position.copy(camPos).addScaledVector(moonDir, 400); luna.lookAt(camPos);
  }
  const texto = () => { const h = Math.floor(A.hora), m = Math.floor((A.hora - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
  return { A, update, aplicar, texto, avanzar: (horas) => { A.hora = (A.hora + horas) % 24; aplicar(); }, set: (h) => { A.hora = h % 24; aplicar(); } };
}

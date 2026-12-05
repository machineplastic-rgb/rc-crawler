// EFECTOS DEL MUNDO (30-nov, el autor): el agua, el barro y la nieve reaccionan al coche, y el tiempo (lluvia, viento, partículas de estación) da vida al terreno.
//  · Agua: salpicaduras, ondas que se abren desde las ruedas, estela y chapuzón al entrar a velocidad. Lluvia: ondas por todo el río.
//  · Barro: trozos que saltan hacia atrás, caen y dejan manchas; el coche se ensucia en el barro y se lava en el agua.
//  · Nieve (invierno) y polvo (verano): nubes de partículas en las ruedas. Huellas de las ruedas en barro y nieve.
//  · Partículas de estación: pétalos (primavera), polen dorado (verano), hojas (otoño), copos (invierno). Lluvia y viento.
// Todo se dibuja con InstancedMesh y la curvatura del mundo (patchCurvature) para ser barato y coherente con el resto.
import * as THREE from 'three';
import { patchCurvature } from './curvedWorld.js';
import { SPEC } from './crawlerVehicle.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export const PARTICULAS_ESTACION = {   // color(es), tamaño, caída (m/s), cuántas, deriva lateral
  primavera: { colores: [0xffb7d0, 0xffd6e4, 0xffffff], size: 0.11, caida: 0.55, n: 0, sway: 1.2 },
  verano: { colores: [0xfff3b0, 0xffe27a], size: 0.06, caida: -0.05, n: 0, sway: 0.5 },
  otono: { colores: [0xff8a2a, 0xd9501e, 0xf2b630, 0xb83a14], size: 0.2, caida: 1.0, n: 0, sway: 1.8 },
  invierno: { colores: [0xffffff, 0xe6f1ff], size: 0.08, caida: 1.2, n: 0, sway: 0.9 },
};
const COLOR_BARRO = [0x7a5a3a, 0x8a6a46, 0x6a4c30], COLOR_AGUA = [0xe6faff, 0xbfeaf5, 0xffffff], COLOR_NIEVE = [0xffffff, 0xeaf3ff], COLOR_POLVO = [0xecd9a6, 0xd9c28a];

export function createEfectos({ scene, h, waterLevel = 0, nivel = null, estacion = 'primavera' }) {
  const nv = nivel || (() => waterLevel);   // altura del agua en cada punto (por defecto, la misma en todas partes)
  const E = { estacion, suciedad: 0, clima: { lluvia: 0, lluviaObj: 0, viento: 0.5 }, viento: new THREE.Vector2(0.6, 0.2) };
  let tiempo = 0;
  const mat = (opts = {}) => patchCurvature(new THREE.MeshBasicMaterial({ fog: false, ...opts }));
  const normalEn = (x, z, out) => { const d = 0.6; out.set(h(x - d, z) - h(x + d, z), 2 * d, h(x, z - d) - h(x, z + d)).normalize(); return out; };

  // ---------------------------------------------------------------- partículas físicas (gotas, barro, nieve, polvo)
  const NP = 420, P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), life: new Float32Array(NP), max: new Float32Array(NP), s: new Float32Array(NP), kind: new Uint8Array(NP) };   // kind 0 gota · 1 barro · 2 puff
  const pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(), NP);
  pMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3).fill(1), 3);
  pMesh.frustumCulled = false; pMesh.renderOrder = 4;
  for (let i = 0; i < NP; i++) pMesh.setMatrixAt(i, ZERO);
  scene.add(pMesh);
  let pNext = 0;
  const col = new THREE.Color();
  function spawn(kind, x, y, z, vx, vy, vz, s, life, palette) {
    const i = pNext; pNext = (pNext + 1) % NP;
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.s[i] = s; P.life[i] = P.max[i] = life; P.kind[i] = kind;
    col.setHex(palette[(Math.random() * palette.length) | 0]); pMesh.setColorAt(i, col); pMesh.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- ondas en el agua (aditivas: se apagan al desvanecerse)
  const NR = 56, R = { x: new Float32Array(NR), z: new Float32Array(NR), t: new Float32Array(NR).fill(9), dur: new Float32Array(NR), r: new Float32Array(NR), a: new Float32Array(NR) };
  const rGeo = new THREE.RingGeometry(0.4, 0.5, 28); rGeo.rotateX(-Math.PI / 2);
  const rMesh = new THREE.InstancedMesh(rGeo, mat({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NR);
  rMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NR * 3), 3);
  rMesh.frustumCulled = false; rMesh.renderOrder = 3;
  for (let i = 0; i < NR; i++) rMesh.setMatrixAt(i, ZERO);
  scene.add(rMesh);
  let rNext = 0;
  function onda(x, z, maxR, dur, a = 1) { const i = rNext; rNext = (rNext + 1) % NR; R.x[i] = x; R.z[i] = z; R.t[i] = 0; R.dur[i] = dur; R.r[i] = maxR; R.a[i] = a; }

  // ---------------------------------------------------------------- huellas y manchas (decals en el suelo)
  const NT = 1500, NM = 420;
  const tGeo = new THREE.PlaneGeometry(1, 1); tGeo.rotateX(-Math.PI / 2);
  const mGeo = new THREE.CircleGeometry(0.5, 9); mGeo.rotateX(-Math.PI / 2);
  const decalMat = () => mat({ transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const tMesh = new THREE.InstancedMesh(tGeo, decalMat(), NT), mMesh = new THREE.InstancedMesh(mGeo, decalMat(), NM);
  for (const m of [tMesh, mMesh]) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((m === tMesh ? NT : NM) * 3).fill(1), 3); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
  for (let i = 0; i < NT; i++) tMesh.setMatrixAt(i, ZERO);
  for (let i = 0; i < NM; i++) mMesh.setMatrixAt(i, ZERO);
  let tNext = 0, mNext = 0;
  const nrm = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3();
  function decal(mesh, idx, x, z, yaw, w, l, hex) {
    normalEn(x, z, nrm); fw.set(Math.sin(yaw), 0, Math.cos(yaw)); rt.crossVectors(nrm, fw).normalize(); fw.crossVectors(rt, nrm).normalize();
    tmpM.makeBasis(rt.multiplyScalar(w), nrm, fw.multiplyScalar(l)); tmpM.setPosition(x, h(x, z) + 0.035, z);
    mesh.setMatrixAt(idx, tmpM); col.setHex(hex); mesh.setColorAt(idx, col); mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  const huella = (x, z, yaw, w, l, hex) => { decal(tMesh, tNext, x, z, yaw, w, l, hex); tNext = (tNext + 1) % NT; };
  const mancha = (x, z, s, hex) => { decal(mMesh, mNext, x, z, Math.random() * 6.28, s * rnd(0.8, 1.5), s * rnd(0.8, 1.5), hex); mNext = (mNext + 1) % NM; };

  // ---------------------------------------------------------------- partículas de estación (pétalos, polen, hojas, copos)
  const NA = 440, A = { x: new Float32Array(NA), y: new Float32Array(NA), z: new Float32Array(NA), ph: new Float32Array(NA), sp: new Float32Array(NA), n: 0 };
  const aMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat({ side: THREE.DoubleSide }), NA);
  aMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NA * 3).fill(1), 3);
  aMesh.frustumCulled = false; aMesh.renderOrder = 4; scene.add(aMesh);
  const BOX = 20;
  function configurarEstacion() {
    const c = PARTICULAS_ESTACION[E.estacion]; A.n = c.n; A.cfg = c;
    for (let i = 0; i < NA; i++) { A.x[i] = rnd(-BOX, BOX); A.z[i] = rnd(-BOX, BOX); A.y[i] = rnd(-2, 9); A.ph[i] = rnd(0, 6.28); A.sp[i] = rnd(0.7, 1.3); col.setHex(c.colores[(Math.random() * c.colores.length) | 0]); aMesh.setColorAt(i, col); aMesh.setMatrixAt(i, ZERO); }
    aMesh.instanceColor.needsUpdate = true;
  }
  configurarEstacion();

  // ---------------------------------------------------------------- lluvia (rayitas alrededor de la cámara)
  const NL = 1600, lPos = new Float32Array(NL * 6), lp = new Float32Array(NL * 3);
  for (let i = 0; i < NL; i++) { lp[i * 3] = rnd(-30, 30); lp[i * 3 + 1] = rnd(-4, 16); lp[i * 3 + 2] = rnd(-30, 30); }
  const lGeo = new THREE.BufferGeometry(); lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  const lMat = new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.5, fog: false, depthWrite: false });
  const lluvia = new THREE.LineSegments(lGeo, lMat); lluvia.frustumCulled = false; lluvia.renderOrder = 5; lluvia.visible = false; scene.add(lluvia);

  // ---------------------------------------------------------------- suciedad del coche (el barro lo ensucia, el agua lo lava)
  // La suciedad se pinta en el SHADER de la carrocería (30-nov, ejemplo de Over the Hill: manchas grisáceas moteadas, más densas abajo —paragolpes, bajos, pasos de rueda, neumáticos— y casi nada arriba).
  // Ruido 3D fijado a la carrocería (no se desliza al mover el coche) + máscara por altura; la cantidad la da E.suciedad (0..1).
  const uSuc = { value: 0 }, uCarInv = { value: new THREE.Matrix4() };
  let mats = null;
  function prepararMateriales(model) {
    mats = [];
    model.root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (!m || !m.color || mats.includes(m)) continue;
        if (/glass|vidrio|cristal|luz|light|lens|faro|chrome|cromo|intermit/i.test(m.name || '')) continue;
        if (m.emissive && m.emissive.getHex() > 0x222222) continue;
        const previo = m.onBeforeCompile, clave = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
        m.onBeforeCompile = (shader, renderer) => {
          if (previo) previo.call(m, shader, renderer);
          shader.uniforms.uSuc = uSuc; shader.uniforms.uCarInv = uCarInv;
          shader.vertexShader = 'uniform mat4 uCarInv;\nvarying vec3 vDirtP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDirtP = ( uCarInv * modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
          shader.fragmentShader = 'uniform float uSuc;\nvarying vec3 vDirtP;\n' +
            'float dh( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }\n' +
            'float dn3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( dh( i ), dh( i + vec3( 1, 0, 0 ) ), f.x ), mix( dh( i + vec3( 0, 1, 0 ) ), dh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( dh( i + vec3( 0, 0, 1 ) ), dh( i + vec3( 1, 0, 1 ) ), f.x ), mix( dh( i + vec3( 0, 1, 1 ) ), dh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }\n' +
            shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float low = 1.0 - smoothstep( -0.25, 0.85, vDirtP.y ); float nz = dn3( vDirtP * 6.0 ) * 0.55 + dn3( vDirtP * 17.0 ) * 0.45; float dirt = uSuc * smoothstep( 0.42, 0.72, nz + low * 0.5 - 0.1 ) * ( 0.25 + 0.75 * low ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.30, 0.26, 0.23 ), clamp( dirt, 0.0, 1.0 ) * 0.8 ); }');
        };
        m.customProgramCacheKey = () => clave + 'sucio';
        m.needsUpdate = true;
        mats.push(m);
      }
    });
  }
  function aplicarSuciedad(model) { uSuc.value = E.suciedad; if (model) { model.root.updateMatrixWorld(true); uCarInv.value.copy(model.root.matrixWorld).invert(); } }

  // ---------------------------------------------------------------- por rueda
  // NEUMÁTICOS MOJADOS / CON BARRO (30-nov, prompt de el autor): por rueda, humedad (agua) y barro (0..1). En el agua se mojan en seguida (oscuros y brillantes); el barro se pega con la distancia en terreno de barro
  // y ambos se van con el recorrido sobre suelo seco. Constantes: SECA_POR_METRO (humedad), LIMPIA_POR_METRO (barro).
  const SECA_POR_METRO = 0.045, LIMPIA_POR_METRO = 0.03, humedad = [0, 0, 0, 0], barroR = [0, 0, 0, 0], BARRO_TINTE = new THREE.Color(0x4a3525), tmpC = new THREE.Color();
  function aplicarNeumaticos(model) {
    if (!model || !model.neumaticos) return;
    for (let i = 0; i < 4; i++) { const m = model.neumaticos[i]; if (!m) continue; const w = humedad[i], b = barroR[i], base = m.userData.base;
      tmpC.copy(base).multiplyScalar(1 - 0.35 * w); tmpC.lerp(BARRO_TINTE, b * 0.85); m.color.copy(tmpC);
      m.roughness = Math.max(0.2, m.userData.rough * (1 - w) + 0.2 * w) * (1 - b) + 0.45 * b; }
  }
  const W = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  const wq = new THREE.Quaternion(), wp = new THREE.Vector3(), last = [{}, {}, {}, {}], enAgua = [false, false, false, false], ondaT = [0, 0, 0, 0];
  const wf = new THREE.Vector3(), ws = new THREE.Vector3();
  function ruedas(car, dt) {
    const q = car.body.rotation(), p = car.body.translation(), speed = Math.abs(car.speed);
    wq.set(q.x, q.y, q.z, q.w);
    wf.set(0, 0, 1).applyQuaternion(wq); const yaw = Math.atan2(wf.x, wf.z); const dir = Math.sign(car.speed) || 1;
    let alguna = false, barro = 0;
    for (let i = 0; i < 4; i++) {
      wp.set(W[i][0] * SPEC.wheelX, 0, W[i][1] * SPEC.wheelZ).applyQuaternion(wq); const x = p.x + wp.x, z = p.z + wp.z, gy = h(x, z);
      const rad = SPEC.radii ? SPEC.radii[i] : 0.3, contacto = car.vc.wheelIsInContact(i);
      const aq = nv(x, z), agua = gy < aq - 0.03 && p.y - aq < rad * 2.2;   // la rueda está metida en el agua
      ws.set(W[i][0], 0, 0).applyQuaternion(wq);   // hacia el lado de esa rueda
      if (agua) {
        alguna = true;
        const nuevo = !enAgua[i];
        if (nuevo && speed > 2) {   // chapuzón al entrar
          const n = Math.min(26, 8 + speed * 1.5);
          for (let k = 0; k < n; k++) spawn(0, x, aq + 0.05, z, ws.x * rnd(0.5, 2.5) + wf.x * dir * rnd(0, speed * 0.3), rnd(2, 4.5 + speed * 0.12), ws.z * rnd(0.5, 2.5) + wf.z * dir * rnd(0, speed * 0.3), rnd(0.035, 0.07), rnd(0.5, 0.9), COLOR_AGUA);
          onda(x, z, 2.4 + speed * 0.12, 1.3, 1);
        }
        if (speed > 0.35) {
          const rate = 8 + speed * 6; let n = rate * dt; while (n > 0) { if (Math.random() < n) spawn(0, x, aq + 0.05, z, ws.x * rnd(0.3, 1.8) - wf.x * dir * rnd(0, speed * 0.15) + E.viento.x * 0.2, rnd(1.2, 2.4 + speed * 0.14), ws.z * rnd(0.3, 1.8) - wf.z * dir * rnd(0, speed * 0.15) + E.viento.y * 0.2, rnd(0.03, 0.06), rnd(0.4, 0.8), COLOR_AGUA); n -= 1; }
          ondaT[i] -= dt; if (ondaT[i] < 0) { ondaT[i] = 0.2; onda(x, z, 1.1 + speed * 0.14, 1.0, 0.8); }
        }
      }
      enAgua[i] = agua;
      { const rec = speed * dt; const tp = car.surfaces ? car.surfaces[i] : null;
        if (agua) { humedad[i] = Math.min(1, humedad[i] + dt * 2.5); barroR[i] = Math.max(0, barroR[i] - dt * 0.6); }
        else if (contacto && tp === 'barro') { barroR[i] = Math.min(1, barroR[i] + rec * 0.12); humedad[i] = Math.min(1, humedad[i] + rec * 0.1); }
        else { humedad[i] = Math.max(0, humedad[i] - rec * SECA_POR_METRO - dt * 0.004); if (contacto) barroR[i] = Math.max(0, barroR[i] - rec * LIMPIA_POR_METRO); } }
      const tipo = car.surfaces ? car.surfaces[i] : null;
      if (!agua && contacto && speed > 0.5) {
        // barro: trozos que saltan hacia atrás y dejan manchas
        if (tipo === 'barro') {
          barro++;
          let n = (1.6 + speed * 1.6) * dt; while (n > 0) { if (Math.random() < n) spawn(1, x, gy + rad * 0.9, z, -wf.x * dir * rnd(0.4, 1.0) * speed * 0.5 + ws.x * rnd(0, 1.4), rnd(1.6, 3.6), -wf.z * dir * rnd(0.4, 1.0) * speed * 0.5 + ws.z * rnd(0, 1.4), rnd(0.035, 0.08), rnd(0.7, 1.1), COLOR_BARRO); n -= 1; }
        } else if (E.estacion === 'invierno' && (tipo === 'hierba' || tipo === 'tierra')) {
          let n = (8 + speed * 4) * dt; while (n > 0) { if (Math.random() < n) spawn(2, x, gy + 0.1, z, -wf.x * dir * rnd(0.2, 1.2) + ws.x * rnd(0, 0.9), rnd(0.8, 1.9), -wf.z * dir * rnd(0.2, 1.2) + ws.z * rnd(0, 0.9), rnd(0.08, 0.2), rnd(0.5, 0.9), COLOR_NIEVE); n -= 1; }
        } else if (E.estacion === 'verano' && tipo === 'tierra' && !E.sinPolvo) {      // sinPolvo: lo sustituye el polvo anime (prueba-mundo/extras.js)
          let n = (5 + speed * 3) * dt; while (n > 0) { if (Math.random() < n) spawn(2, x, gy + 0.1, z, -wf.x * dir * rnd(0.2, 1.2) + ws.x * rnd(0, 0.9), rnd(0.5, 1.4), -wf.z * dir * rnd(0.2, 1.2) + ws.z * rnd(0, 0.9), rnd(0.1, 0.25), rnd(0.7, 1.2), COLOR_POLVO); n -= 1; }
        }
      }
      // huella: cada ~0.45 m de recorrido, solo en barro y nieve (y en tierra mojada)
      if (contacto && !agua) {
        const L = last[i], mojada = E.clima.lluvia > 0.3 && tipo === 'tierra';
        const hueller = tipo === 'barro' ? 0x6a4a30 : (E.estacion === 'invierno' && (tipo === 'hierba' || tipo === 'tierra')) ? 0x93a9d2 : mojada ? 0x7a5a3c : null;
        if (hueller !== null && (L.x === undefined || Math.hypot(x - L.x, z - L.z) > 0.42)) {
          const w = rad * 0.62, yw = L.x === undefined ? yaw : Math.atan2(x - L.x, z - L.z);
          if (L.x === undefined || Math.hypot(x - L.x, z - L.z) < 3) huella(x, z, yw, w, 0.62, hueller);
          L.x = x; L.z = z;
        } else if (hueller === null) L.x = undefined;
      }
    }
    // el barro ensucia, el agua lava
    if (barro) E.suciedad = Math.min(1, E.suciedad + speed * dt * 0.035 * barro);
    if (alguna) E.suciedad = Math.max(0, E.suciedad - dt * 0.3 * (speed > 0.3 ? 1.5 : 0.6));
    E.suciedad = Math.max(0, E.suciedad - dt * 0.002 * (0.2 + E.clima.lluvia * 4));
  }

  // ---------------------------------------------------------------- update
  function update(dt, car, camera, model) {
    dt = Math.min(dt, 0.05); tiempo += dt;
    // viento con rachas lentas
    const rach = 0.6 + 0.4 * Math.sin(tiempo * 0.23) + 0.25 * Math.sin(tiempo * 0.71 + 2);
    E.viento.set((1.0 + 0.35 * Math.sin(tiempo * 0.05)) * E.clima.viento * rach * 2.2, 0.5 * Math.cos(tiempo * 0.04) * E.clima.viento * rach * 2.2);
    E.clima.lluvia += (E.clima.lluviaObj - E.clima.lluvia) * Math.min(1, dt * 0.5);
    if (car) ruedas(car, dt);
    if (model && !mats) prepararMateriales(model);
    aplicarSuciedad(model); aplicarNeumaticos(model);

    // partículas físicas
    for (let i = 0; i < NP; i++) {
      if (P.life[i] <= 0) { if (P.s[i] !== 0) { pMesh.setMatrixAt(i, ZERO); P.s[i] = 0; } continue; }
      P.life[i] -= dt; const k = P.kind[i], g = k === 2 ? 2.2 : 9.8;
      P.vy[i] -= g * dt; P.vx[i] += E.viento.x * 0.4 * dt; P.vz[i] += E.viento.y * 0.4 * dt;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
      const gy = h(P.x[i], P.z[i]), aq = nv(P.x[i], P.z[i]), aguaAqui = gy < aq - 0.03, suelo = aguaAqui ? aq : gy;
      if (P.y[i] < suelo + 0.02 && P.vy[i] < 0 && k !== 2) {
        if (k === 1) mancha(P.x[i], P.z[i], P.s[i] * 1.8, 0x6e5034);
        else if (aguaAqui) onda(P.x[i], P.z[i], 0.35, 0.5, 0.6);
        P.life[i] = 0; pMesh.setMatrixAt(i, ZERO); P.s[i] = 0; continue;
      }
      const f = k === 2 ? Math.min(1, P.life[i] / P.max[i] * 2) * (1.3 - P.life[i] / P.max[i] * 0.3) : Math.min(1, P.life[i] / (P.max[i] * 0.25));
      const s = P.s[i] * (k === 2 ? (1 + (1 - P.life[i] / P.max[i]) * 1.6) * f : f || 0.01);
      tmpM.compose(tmpV.set(P.x[i], P.y[i], P.z[i]), tmpQ.identity(), tmpS.set(s, s, s)); pMesh.setMatrixAt(i, tmpM); pMesh.instanceMatrix.needsUpdate = true;
      if (P.s[i] === 0) P.s[i] = 0.001;
    }
    pMesh.instanceMatrix.needsUpdate = true;

    // ondas
    for (let i = 0; i < NR; i++) {
      if (R.t[i] >= R.dur[i]) { if (R.t[i] < 99) { rMesh.setMatrixAt(i, ZERO); R.t[i] = 99; } continue; }
      R.t[i] += dt; const u = Math.min(1, R.t[i] / R.dur[i]), s = R.r[i] * (0.25 + 0.75 * Math.sqrt(u)), a = R.a[i] * Math.pow(1 - u, 1.6);
      tmpM.compose(tmpV.set(R.x[i], nv(R.x[i], R.z[i]) + 0.035, R.z[i]), tmpQ.identity(), tmpS.set(s, 1, s)); rMesh.setMatrixAt(i, tmpM);
      col.setRGB(0.55 * a, 0.9 * a, 1.0 * a); rMesh.setColorAt(i, col);
    }
    rMesh.instanceMatrix.needsUpdate = true; rMesh.instanceColor.needsUpdate = true;

    // lluvia
    const ll = E.clima.lluvia; lluvia.visible = ll > 0.02;
    if (lluvia.visible) {
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, vx = E.viento.x * 0.9, vz = E.viento.y * 0.9, nL = Math.floor(NL * Math.min(1, ll)), v = 17;
      lGeo.setDrawRange(0, nL * 2);
      for (let i = 0; i < nL; i++) {
        lp[i * 3 + 1] -= v * dt; lp[i * 3] += vx * dt; lp[i * 3 + 2] += vz * dt;
        if (lp[i * 3 + 1] < -5) { lp[i * 3 + 1] = 15 + Math.random() * 3; lp[i * 3] = rnd(-30, 30); lp[i * 3 + 2] = rnd(-30, 30); }
        const px = cx + ((lp[i * 3] + 30) % 60 + 60) % 60 - 30, pz = cz + ((lp[i * 3 + 2] + 30) % 60 + 60) % 60 - 30, py = cy + lp[i * 3 + 1];
        const j = i * 6; lPos[j] = px; lPos[j + 1] = py; lPos[j + 2] = pz; lPos[j + 3] = px - vx * 0.05; lPos[j + 4] = py + 0.55; lPos[j + 5] = pz - vz * 0.05;
      }
      lGeo.attributes.position.needsUpdate = true; lMat.opacity = 0.3 + 0.5 * ll;
      // gotas sobre el río
      let n = 18 * ll * dt; while (n > 0) { if (Math.random() < n) { const x = cx + rnd(-22, 22), z = cz + rnd(-22, 22); if (h(x, z) < nv(x, z) - 0.05) onda(x, z, rnd(0.3, 0.6), rnd(0.45, 0.8), 0.55); } n -= 1; }
    }

    // partículas de estación
    const c = A.cfg, cam = camera.position, sway = c.sway, vx = E.viento.x, vz = E.viento.y, esc = 1 - Math.min(0.85, ll * 0.7);
    for (let i = 0; i < NA; i++) {
      if (i >= A.n) { if (A.sp[i] !== 0) { aMesh.setMatrixAt(i, ZERO); A.sp[i] = 0; } continue; }
      if (A.sp[i] === 0) A.sp[i] = rnd(0.7, 1.3);
      A.ph[i] += dt * A.sp[i] * 1.7;
      A.y[i] -= c.caida * A.sp[i] * dt; A.x[i] += (vx * 0.9 + Math.sin(A.ph[i]) * sway * 0.5) * dt; A.z[i] += (vz * 0.9 + Math.cos(A.ph[i] * 0.8) * sway * 0.5) * dt;
      const wx = cam.x + ((A.x[i] - cam.x + BOX) % (2 * BOX) + 2 * BOX) % (2 * BOX) - BOX, wz = cam.z + ((A.z[i] - cam.z + BOX) % (2 * BOX) + 2 * BOX) % (2 * BOX) - BOX;
      A.x[i] = wx; A.z[i] = wz;
      const gy = Math.max(h(wx, wz), nv(wx, wz));
      if (A.y[i] < gy + 0.05 && c.caida > 0) A.y[i] = gy + 9 + Math.random() * 2;
      if (c.caida < 0 && A.y[i] > gy + 6) A.y[i] = gy + 0.4;
      if (A.y[i] > gy + 12) A.y[i] = gy + 0.5;
      tmpE.set(A.ph[i] * 1.3, A.ph[i] * 0.9, A.ph[i] * 0.6); tmpQ.setFromEuler(tmpE); const s = c.size * esc * (0.75 + 0.5 * A.sp[i] / 1.3);
      tmpM.compose(tmpV.set(wx, A.y[i], wz), tmpQ, tmpS.set(s, s, s)); aMesh.setMatrixAt(i, tmpM);
    }
    aMesh.instanceMatrix.needsUpdate = true;
  }

  E.update = update; E.debug = { tMesh, mMesh, pMesh, rMesh };
  E.setEstacion = (e) => { if (!PARTICULAS_ESTACION[e]) return; E.estacion = e; configurarEstacion(); };
  E.setLluvia = (v) => { E.clima.lluviaObj = Math.max(0, Math.min(1, v)); };
  E.setViento = (v) => { E.clima.viento = Math.max(0, Math.min(1.5, v)); };
  E.limpiar = () => { E.suciedad = 0; humedad.fill(0); barroR.fill(0); };
  E.neumaticos = { humedad, barro: barroR };
  return E;
}

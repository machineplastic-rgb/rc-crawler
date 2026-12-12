// LUCES DE NOCHE (12-dic): todas las opciones para probar en el visor y luego pasar al juego.
// Delante: charco en el suelo, haz (cono liso o haz con polvo), motas, halos, destello, cortas/largas, antinieblas y foco real con sombras.
// Detrás: freno, intermitentes y marcha atrás (halo + mancha de color en el suelo). Todo son formas que suman luz, sin efectos de pantalla.
// const l = crearLuzFaros({ model, scene, parche });  l.actualizar(cfg, st, camara, segundos, altura)  -> altura(x,z) opcional para seguir el terreno.
import * as THREE from 'three';

export const LUZ_SERIE = {
  largas: false, haz: 'cono', calido: true,
  charco: 55, largo: 7, ancho: 4.5, cono: 30, motas: 40,
  foco: 40, sombras: false,
  halo: 100, brillo: 60, destello: 50,
  trasHalo: 100, trasBrillo: 80, trasSuelo: 55,
};

function lienzo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const s = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// charco: dos haces que salen de los faros y se funden a lo lejos (v = 0 junto al coche)
const texCharco = () => lienzo(128, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = 1 - j / (h - 1), u = i / (w - 1) * 2 - 1, medio = 0.24 + 0.72 * v;
    let haz = 0; for (const c of [-0.17, 0.17]) { const d = Math.abs(u - c * (1 + 0.6 * v)) / (medio * 0.72); haz += 1 - s(0.25, 1, d); }
    const a = Math.min(1, haz * 0.62) * s(0, 0.12, v) * (1 - s(0.45, 1, v)) * (1 - s(0.82, 1, Math.abs(u)));
    const p = (j * w + i) * 4; img.data[p] = img.data[p + 1] = img.data[p + 2] = 255; img.data[p + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
});
const radial = (paradas) => lienzo(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, a] of paradas) r.addColorStop(p, `rgba(255,255,255,${a})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const texDestello = () => lienzo(256, 64, (g) => {
  g.translate(128, 32); for (const [sx, sy, a] of [[1, 0.06, 1], [0.6, 0.16, 0.5], [0.09, 0.45, 0.8]]) { g.save(); g.scale(sx, sy); const r = g.createRadialGradient(0, 0, 0, 0, 0, 128); r.addColorStop(0, `rgba(255,255,255,${a})`); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-128, -128, 256, 256); g.restore(); }
});

const RUIDO = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }';

export function crearLuzFaros({ model, scene, parche = (m) => m, curva = { uPlayerPos: { value: new THREE.Vector3() }, uCurvature: { value: 0 } } }) {
  const root = model.root, cuerpo = model.bodyGroup;
  root.updateMatrixWorld(true);
  const local = (a) => cuerpo.worldToLocal(a.getWorldPosition(new THREE.Vector3()));
  const anclas = (pre) => { const r = []; root.traverse((o) => { if (o.name && o.name.startsWith(pre)) r.push({ p: local(o), lado: o.name.endsWith('-1') ? 'dcha' : 'izq' }); }); return r; };
  const aditivo = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false };
  const halo = radial([[0, 1], [0.12, 0.55], [0.4, 0.14], [1, 0]]), mancha = radial([[0, 0.9], [0.35, 0.55], [1, 0]]), destello = texDestello();
  const sprite = (tex, p, dz, orden) => { const mat = new THREE.SpriteMaterial({ ...aditivo, map: tex });
    // los brillos tienen que bajar con la curvatura del mundo como el resto del coche; si no, flotan por encima de su foco
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uCur); sh.vertexShader = CURVA + sh.vertexShader.replace('vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = viewMatrix * curvar(vec4(modelMatrix[ 3 ].xyz, 1.0));'); };
    mat.customProgramCacheKey = () => 'brillo_curvo';
    const sp = new THREE.Sprite(mat); sp.position.copy(p).z += dz; sp.renderOrder = orden; cuerpo.add(sp); return sp; };
  const CURVA = 'uniform vec3 uLuzPos; uniform float uLuzCurva; vec4 curvar(vec4 w){ vec2 dd = w.xz - uLuzPos.xz; w.y -= dot(dd, dd) * uLuzCurva; return w; } ';      // nombres propios: el juego ya declara los suyos en todos los materiales
  const uCur = { uLuzPos: curva.uPlayerPos, uLuzCurva: curva.uCurvature };
  const comun = { uColor: { value: new THREE.Color() }, uT: { value: 0 } };

  // ---- cono liso
  const conoU = { uColor: comun.uColor, uI: { value: 0 } };
  const matCono = parche(new THREE.ShaderMaterial({ ...aditivo, side: THREE.DoubleSide, uniforms: { ...conoU, ...uCur },
    vertexShader: CURVA + 'varying float vT; varying vec3 vN; varying vec3 vV; void main(){ vT = uv.y; vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * curvar(modelMatrix * vec4(position, 1.0)); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uI; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ float borde = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(uColor, uI * pow(vT, 1.8) * borde); }' }));
  const conoG = new THREE.CylinderGeometry(0.07, 0.62, 1, 28, 1, true); conoG.translate(0, -0.5, 0); conoG.rotateX(-Math.PI / 2);      // boca en el faro y se abre hacia +z
  // ---- haz con polvo: una lámina que gira sobre el eje del haz para mirar siempre a la cámara (idea de Half-Life 2), con humo y polvo por ruido
  const hazU = { uColor: comun.uColor, uT: comun.uT, uI: { value: 0 }, uLen: { value: 4 }, uW: { value: 1.3 } };
  const matHaz = parche(new THREE.ShaderMaterial({ ...aditivo, side: THREE.DoubleSide, uniforms: { ...hazU, ...uCur },
    vertexShader: CURVA + `uniform float uLen; uniform float uW; varying vec2 vU; varying vec3 vP; varying float vF;
      void main(){ vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec3 e = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        float v = uv.y; vec3 c = o + e * uLen * v; vec3 ver = normalize(cameraPosition - c); vec3 lado = normalize(cross(e, ver));
        vec3 w = c + lado * (uv.x - 0.5) * mix(0.16, uW, v); vU = uv; vP = w; vF = 1.0 - smoothstep(0.75, 0.98, abs(dot(normalize(cameraPosition - o - e * uLen * 0.4), e)));
        gl_Position = projectionMatrix * viewMatrix * curvar(vec4(w, 1.0)); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uT; uniform float uI; varying vec2 vU; varying vec3 vP; varying float vF; ${RUIDO}
      void main(){ float x = abs(vU.x - 0.5) * 2.0; float forma = (1.0 - smoothstep(0.15, 1.0, x)) * pow(1.0 - vU.y, 1.5) * smoothstep(0.0, 0.04, vU.y);
        float humo = 0.55 + 0.9 * n(vec2(vU.y * 5.0 - uT * 0.5, vU.x * 3.0 + uT * 0.12)) * n(vec2(vU.y * 11.0 - uT * 0.9, vU.x * 7.0 - uT * 0.2));
        gl_FragColor = vec4(uColor, uI * forma * humo * vF); }` }));
  const hazG = new THREE.PlaneGeometry(1, 1, 1, 24); hazG.translate(0, 0.5, 0);
  // ---- motas de polvo dentro del haz (posición = azar; el movimiento lo hace la tarjeta gráfica)
  const N = 140, azar = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) azar[i] = Math.random();
  const motaG = new THREE.BufferGeometry(); motaG.setAttribute('position', new THREE.BufferAttribute(azar, 3));
  const motaU = { uColor: comun.uColor, uT: comun.uT, uI: { value: 0 }, uLen: hazU.uLen, uW: hazU.uW, uPx: { value: 1 } };
  const matMota = parche(new THREE.ShaderMaterial({ ...aditivo, uniforms: { ...motaU, ...uCur },
    vertexShader: CURVA + `uniform float uT; uniform float uLen; uniform float uW; uniform float uPx; varying float vA;
      void main(){ float v = fract(position.z + uT * (0.015 + 0.03 * position.x)); float r = mix(0.08, uW * 0.42, v) * sqrt(position.x);
        float a = position.y * 6.2831 + uT * (position.x - 0.5) * 0.7; vec3 p = vec3(cos(a) * r, sin(a) * r * 0.7 + sin(uT * 0.9 + position.y * 20.0) * 0.04, v * uLen);
        vec4 mv = viewMatrix * curvar(modelMatrix * vec4(p, 1.0)); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.0, uPx * (0.018 + 0.022 * position.y) / -mv.z);
        vA = (1.0 - v) * smoothstep(0.02, 0.12, v) * (0.5 + 0.5 * sin(uT * 2.0 + position.x * 40.0)); }`,
    fragmentShader: 'uniform vec3 uColor; uniform float uI; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uColor, uI * vA * (1.0 - smoothstep(0.3, 1.0, d))); }' }));

  function montarHaz(p) {
    const g = new THREE.Group(); g.position.copy(p).z += 0.03; cuerpo.add(g);
    const cono = new THREE.Mesh(conoG, matCono), haz = new THREE.Mesh(hazG, matHaz), motas = new THREE.Points(motaG, matMota);
    for (const m of [cono, haz, motas]) { m.frustumCulled = false; m.renderOrder = 5; g.add(m); }
    return { g, cono, haz, motas, p, h: sprite(halo, p, 0.07, 7), d: sprite(destello, p, 0.09, 8) };
  }
  const faros = anclas('ancla_faro_').map((a) => montarHaz(a.p));
  const niebla = [['frontal', 'ancla_antiniebla_frontal_'], ['baca', 'ancla_antiniebla_baca_']].flatMap(([tipo, pre]) => anclas(pre).map((a) => ({ tipo, p: a.p, h: sprite(halo, a.p, 0.07, 7) })));

  // las anclas de la baca quedaron más bajas que los focos del juego: el halo se pone a la altura de su cristal
  { const caja = new THREE.Box3(), v = new THREE.Vector3(); root.updateMatrixWorld(true);
    root.traverse((o) => { if (!o.isMesh || ![].concat(o.material)[0]?.name?.startsWith('lente_antiniebla_baca')) return;
      const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i++) caja.expandByPoint(cuerpo.worldToLocal(v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld))); });
    if (!caja.isEmpty()) for (const n of niebla) if (n.tipo === 'baca') n.h.position.y = n.p.y = (caja.min.y + caja.max.y) / 2; }

  // ---- manchas en el suelo: el charco delantero y una por cada luz trasera
  const suelos = [];
  function lamina(tex, x0, z0, ancho, largo, atras, orden = 4) {      // x0,z0 = dónde empieza, en los ejes del coche
    const geo = new THREE.PlaneGeometry(1, 1, 14, 28); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -0.5); if (!atras) geo.rotateY(Math.PI);
    const mesh = new THREE.Mesh(geo, parche(new THREE.MeshBasicMaterial({ ...aditivo, map: tex, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    mesh.frustumCulled = false; mesh.renderOrder = orden; scene.add(mesh);
    const l = { mesh, base: geo.attributes.position.array.slice(), x0, z0, ancho, largo }; suelos.push(l); return l;
  }
  const medio = new THREE.Vector3(); for (const f of faros) medio.add(f.p); medio.divideScalar(faros.length || 1);
  const charco = lamina(texCharco(), 0, medio.z + 0.25, 1, 1, false);
  const charcoN = lamina(mancha, 0, medio.z + 0.1, 5.5, 3.2, false);
  const trasera = (pre, color, tipo) => anclas(pre).map((a) => ({ tipo, lado: a.lado, color, h: sprite(halo, a.p, -0.09, 7), l: lamina(mancha, a.p.x * 1.5, a.p.z - 0.05, 2.2, 2.6, true) }));
  const traseras = [...trasera('ancla_freno_', 0xff1808, 'freno'), ...trasera('ancla_intermitente_trasero_', 0xff8a1e, 'inter'), ...trasera('ancla_marcha_atras_', 0xeef4ff, 'atras')];

  // ---- las dos luces pequeñas de las esquinas delanteras (mitad blanca de posición, mitad intermitente): el modelo no trae anclas, así que se miden sus lentes
  function lentesDelante(nombre) {
    const cajas = [new THREE.Box3(), new THREE.Box3()], v = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh || ![].concat(o.material)[0]?.name?.startsWith(nombre)) return;
      const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); cuerpo.worldToLocal(v); if (v.z > 0.9) cajas[v.x < 0 ? 0 : 1].expandByPoint(v); }
    });
    return cajas.filter((c) => !c.isEmpty()).map((c) => { const p = c.getCenter(new THREE.Vector3()); return { p, lado: p.x < 0 ? 'dcha' : 'izq' }; });
  }
  const posicion = lentesDelante('lente_posicion_delantera').map((a) => ({ h: sprite(halo, a.p, 0.04, 7), lado: a.lado }));
  const interDel = lentesDelante('lente_intermitente').map((a) => ({ lado: a.lado, h: sprite(halo, a.p, 0.05, 8), l: lamina(mancha, a.p.x * 1.6, a.p.z + 0.05, 1.8, 2.0, false) }));

  const q = new THREE.Quaternion(), frente = new THREE.Vector3(), hacia = new THREE.Vector3(), tmp = new THREE.Vector3(), tam = new THREE.Vector2();
  function ponerSuelo(l, yaw, ox, oz, altura, op, color) {
    l.mesh.visible = op > 0.001; if (!l.mesh.visible) return;
    const c = Math.cos(yaw), sn = Math.sin(yaw), v = l.mesh.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const lx = l.x0 + l.base[i * 3] * l.ancho, lz = l.z0 + l.base[i * 3 + 2] * l.largo, x = ox + lx * c + lz * sn, z = oz - lx * sn + lz * c;
      v.setXYZ(i, x, (altura ? altura(x, z) : 0) + 0.012, z);
    }
    v.needsUpdate = true; l.mesh.material.color.set(color); l.mesh.material.opacity = Math.min(1, op);
  }

  function actualizar(cfg, st, camara, t, altura, altoPx, noche = 1) {
    const dia = 0.3 + 0.7 * Math.min(1, noche);      // con luz de día lo que se suma en el suelo y en el aire se nota mucho: se rebaja
    const on = cfg.on !== false, del = on && st.faros, nie = on && st.antiniebla;
    const largas = cfg.largas ? 1 : 0, largo = cfg.largo * (1 + 0.7 * largas), ancho = cfg.ancho * (1 - 0.1 * largas), fuerza = 1 + 0.25 * largas;
    comun.uT.value = t; comun.uColor.value.set(cfg.calido ? 0xffd9a0 : 0xdcebff);
    root.updateMatrixWorld(true); root.getWorldQuaternion(q); frente.set(0, 0, 1).applyQuaternion(q);
    const yaw = Math.atan2(frente.x, frente.z), o = root.getWorldPosition(tmp), ox = o.x, oz = o.z;
    charco.ancho = ancho; charco.largo = largo;
    ponerSuelo(charco, yaw, ox, oz, altura, del ? cfg.charco / 100 * fuerza * dia : 0, comun.uColor.value);
    charcoN.ancho = cfg.nieblaAncho ?? 5.5; charcoN.largo = cfg.nieblaLargo ?? 3.2;
    ponerSuelo(charcoN, yaw, ox, oz, altura, nie ? (cfg.nieblaSuelo ?? cfg.charco * 0.6) / 100 * dia : 0, 0xfff0d0);
    hazU.uLen.value = largo * 0.75; hazU.uW.value = ancho * 0.36;
    conoU.uI.value = cfg.cono / 100 * 0.6 * fuerza * dia; hazU.uI.value = cfg.cono / 100 * 0.75 * fuerza * dia; motaU.uI.value = cfg.motas / 100;
    motaU.uPx.value = (altoPx || 900) * camara.projectionMatrix.elements[5] * 0.5;
    hacia.copy(camara.position).sub(cuerpo.localToWorld(medio.clone())).normalize();
    const mira = Math.max(0, hacia.dot(frente));
    for (const f of faros) {
      f.g.rotation.x = 0.13 - 0.08 * largas;
      f.cono.visible = del && cfg.haz === 'cono' && cfg.cono > 0; f.haz.visible = del && cfg.haz === 'polvo' && cfg.cono > 0; f.motas.visible = del && cfg.motas > 0;
      f.cono.scale.set(1, 1, largo * 0.6);
      f.h.visible = del && cfg.brillo > 0; f.d.visible = del && cfg.destello > 0;
      f.h.material.color.copy(comun.uColor.value); f.h.material.opacity = Math.min(1, cfg.brillo / 100 * (0.25 + 0.75 * mira) * fuerza); f.h.scale.setScalar(0.75 * cfg.halo / 100 * fuerza);
      f.d.material.color.copy(comun.uColor.value); f.d.material.opacity = cfg.destello / 100 * Math.pow(mira, 6); f.d.scale.set(2.2 * cfg.halo / 100 * fuerza, 0.55 * cfg.halo / 100, 1);
    }
    for (const n of niebla) { n.h.visible = nie && (cfg.nieblaBrillo ?? cfg.brillo) > 0 && !(n.tipo === 'baca' && st.baca === false); n.h.material.color.set(0xfff0d0); n.h.material.opacity = (cfg.nieblaBrillo ?? cfg.brillo) / 100 * (0.45 + 0.55 * mira); n.h.scale.setScalar((cfg.nieblaHalo ?? cfg.halo * 0.5) / 100); }
    const parpadeo = (t * 1.5) % 1 < 0.5;
    const luceInter = (lado) => on && parpadeo && (st.emergencia || (lado === 'izq' ? st.izq : st.dcha));
    for (const l of posicion) { l.h.visible = del && !luceInter(l.lado) && cfg.brillo > 0; l.h.material.color.set(0xf4f6ff); l.h.material.opacity = cfg.brillo / 100 * 0.8; l.h.scale.setScalar(0.32 * cfg.halo / 100); }
    for (const l of interDel) {
      const v = luceInter(l.lado) ? 1 : 0;
      l.h.visible = v > 0; l.h.material.color.set(0xff8a1e); l.h.material.opacity = Math.min(1, v * cfg.trasBrillo / 100); l.h.scale.setScalar(0.55 * cfg.trasHalo / 100);
      ponerSuelo(l.l, yaw, ox, oz, altura, v * cfg.trasSuelo / 100 * dia, 0xff8a1e);
    }
    for (const l of traseras) {
      let v = 0;
      if (on) {
        if (l.tipo === 'freno') v = st.freno ? 1 : st.faros ? 0.4 : 0;
        else if (l.tipo === 'atras') v = st.atras ? 0.75 : 0;
        else v = parpadeo && (st.emergencia || (l.lado === 'izq' ? st.izq : st.dcha)) ? 1 : 0;
      }
      l.h.visible = v > 0; l.h.material.color.set(l.color); l.h.material.opacity = Math.min(1, v * cfg.trasBrillo / 100); l.h.scale.setScalar(0.7 * cfg.trasHalo / 100 * (l.tipo === 'freno' && st.freno ? 1.35 : 1));
      ponerSuelo(l.l, yaw, ox, oz, altura, v * cfg.trasSuelo / 100 * dia, l.color);
    }
    // foco de verdad (el mismo que ya lleva el juego): alumbra rocas y suelo, y si se pide hace sombras
    const f = model.foco;
    if (f) {
      f.color.copy(comun.uColor.value); f.intensity = del ? cfg.foco * 1.2 * fuerza : 0;
      f.position.set(0, medio.y + 0.12, medio.z + 0.3); f.target.position.set(0, medio.y - 1.4 + 0.7 * largas, medio.z + 14);
      f.angle = 0.62 - 0.14 * largas; f.penumbra = 0.75; f.distance = 70;
      const quiere = !!(on && cfg.sombras && cfg.foco > 0);
      f.shadow.autoUpdate = !!del;
      if (f.castShadow !== quiere) { f.castShadow = quiere; f.shadow.needsUpdate = true; f.shadow.mapSize.set(1024, 1024); f.shadow.camera.near = 0.2; f.shadow.camera.far = 30; f.shadow.bias = -0.0015; f.shadow.normalBias = 0.04; }
    }
  }
  return { actualizar, delanteras: posicion.length + interDel.length, faros: faros.length, traseras: traseras.length, niebla: niebla.length };
}

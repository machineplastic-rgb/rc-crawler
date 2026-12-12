// RAYITAS DEL COCHE + LÍNEAS DE LÁPIZ EN EL POLVO Y EN LAS RUEDAS (12-dic): lo aprobado en visor-coche.html, pasado al juego.
//  - Rayitas de silueta: rayas finas por fuera del contorno del coche, del color del objeto más cercano (capa 2D dibujada tras la escena).
//  - Trazos 3D de lápiz pegados a las aristas de la carrocería y de la carga (hijos del coche: lo siguen).
//  - Arcos de lápiz alrededor de las nubes de polvo (se enganchan a las nubes de extras.js) y alrededor de las ruedas cuando van rápido.
// Se pueden apagar desde el menú (guarda rc_rayas). Los materiales del mundo pasan por patchCurvature.
import * as THREE from 'three';
import { patchCurvature, curveUniforms } from '../public/js/curvedWorld.js';

export function crearRayasYPolvo({ model, scene, camera, renderer, car }) {
  const raiz = model.root;
  // COOL MODE (12-dic): solo líneas; la pintura a brochazos se quitó (12-dic, móvil y PC)
  const COOL = { grosor: 0.9, largo: 0.9 };
  const RAYAS = { color: 0x3b3f44, ancho: 1.25, hueco: 0.008, largo: 0.066, puntos: 0, fps: 30 };
  const RAYAS_PUNTOS = [   // [fx, fy]: posición aproximada en la caja de la silueta (0..1, y hacia abajo)
    [0.29, 0.10], [0.965, 0.69], [0.09, 0.45], [0.58, 0.955], [0.02, 0.25], [0.995, 0.55], [0.35, 0.99], [0.8, 0.975],
  ];
  let on = true; try { on = localStorage.getItem('rc_rayas') !== '0'; } catch (e) { /* sin almacenamiento */ }
  let listo = false, visible = false, acum = 0;
  let rayasPts = [], rayasPtM = [], rayasDens = [], meshes = [], meshVis = null, rayasEsc = null, rayasCam = null, rayasMat = null, trazos3D = [];
  const rayasBursts = [];

  function colorVertice(m, i) {
    const mat = Array.isArray(m.material) ? m.material[0] : m.material, c = mat && mat.color ? mat.color.clone() : new THREE.Color(0.3, 0.3, 0.3), ca = m.geometry.attributes.color;
    if (ca && i < ca.count) c.multiply(new THREE.Color(ca.getX(i), ca.getY(i), ca.getZ(i))); return c;
  }

  // ---------- trazos 3D sobre las aristas ----------
  function trazosEn(mallas, padre, C, semilla) {
    let sem = semilla; const rnd = () => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem / 4294967296; };
    const aristas = new Map(), P = new THREE.Vector3();
    for (const m of mallas) {
      const g = m.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, cnt = ix ? ix.length : p.count, W = [], ids = new Map(), id = [];
      for (let i = 0; i < p.count; i++) { const w = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); W.push(w); const k = w.x.toFixed(3) + ',' + w.y.toFixed(3) + ',' + w.z.toFixed(3); if (!ids.has(k)) ids.set(k, i); id.push(ids.get(k)); }
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      for (let t = 0; t < cnt; t += 3) {
        const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2; const n = new THREE.Vector3().crossVectors(e1.subVectors(W[b], W[a]), e2.subVectors(W[c], W[a])); if (n.lengthSq() < 1e-12) continue; n.normalize();
        for (const [u, v] of [[a, b], [b, c], [c, a]]) { const iu = id[u], iv = id[v], k = Math.min(iu, iv) + '|' + Math.max(iu, iv) + '|' + m.id; let e = aristas.get(k); if (!e) aristas.set(k, e = { A: W[iu], B: W[iv], n: [] }); e.n.push(n); }
      }
    }
    const lista = [...aristas.values()]; if (!lista.length) return null;
    const centro = C.centro || lista.reduce((s, e) => s.add(e.A).add(e.B), new THREE.Vector3()).multiplyScalar(0.5 / lista.length);
    const buenas = []; const cosA = Math.cos(C.angulo * Math.PI / 180);
    for (const e of lista) { if (e.n.length !== 2) continue; const largo = e.A.distanceTo(e.B); if (largo < C.minLargo || e.n[0].dot(e.n[1]) > cosA) continue; const na = e.n[0].clone().add(e.n[1]).normalize(); if (na.lengthSq() < 0.5) continue; if (na.dot(e.A.clone().add(e.B).multiplyScalar(0.5).sub(centro)) < 0) na.negate(); buenas.push({ A: e.A, B: e.B, na, largo }); }
    buenas.sort((a, b) => b.largo - a.largo); const cand = buenas.slice(0, 400); for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    const elegidas = []; for (const c of cand) { const mid = c.A.clone().add(c.B).multiplyScalar(0.5); if (elegidas.every((o) => o.mid.distanceTo(mid) > C.sep)) { c.mid = mid; elegidas.push(c); if (elegidas.length >= C.n) break; } }
    const mat = patchCurvature(new THREE.MeshBasicMaterial({ color: RAYAS.color, side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const grupo = new THREE.Group(); grupo.name = 'trazos_lapiz'; const pos = [], col = [], idx = [];
    for (const c of elegidas) {
      const dir = c.B.clone().sub(c.A).normalize(), ancho = new THREE.Vector3().crossVectors(dir, c.na).normalize(), t0 = 0.08 + rnd() * 0.2, t1 = Math.min(0.95, t0 + 0.4 + rnd() * 0.3), ph = [0, 1, 2, 3, 4, 5].map(() => rnd() * 6.2832);
      for (const [off, esc, alfa, ini, fin] of [[0, 1, 0.9, 0, 1], [0.005, 0.6, 0.4, 0.18, 0.82]]) {
        const k0 = pos.length / 3, SS = 14;
        for (let s = 0; s <= SS; s++) {
          const u = s / SS, e = Math.sin(Math.PI * u), tt = t0 + (t1 - t0) * (ini + (fin - ini) * u), ru = u * 9 + off * 300;
          const wob = C.ancho * (0.1 * Math.sin(ru * 1.1 + ph[0]) + 0.06 * Math.sin(ru * 2.6 + ph[1]) + 0.03 * Math.sin(ru * 5.1 + ph[2])) + off;
          const q = c.A.clone().lerp(c.B, tt).addScaledVector(c.na, C.sube).addScaledVector(ancho, wob);
          const w = C.ancho * esc * (0.2 + 0.8 * e) * (0.9 + 0.2 * Math.sin(ru * 1.7 + ph[3])) * 0.5;
          const grano = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(ru * 1.3 + ph[4]) * Math.sin(ru * 0.6 + ph[5])), al = alfa * grano * (0.35 + 0.65 * e);
          for (const sg of [1, -1]) { P.copy(q).addScaledVector(ancho, sg * w); padre.worldToLocal(P); pos.push(P.x, P.y, P.z); col.push(1, 1, 1, al); }
          if (s < SS) { const b = k0 + s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); const malla = new THREE.Mesh(g, mat); malla.frustumCulled = false; grupo.add(malla); padre.add(grupo);
    return { grupo };
  }
  function crearTrazos3D() {
    raiz.updateMatrixWorld(true);
    const cuerpo = [], carga = [];
    raiz.traverse((m) => { if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; let esCarga = false; for (let a = m; a; a = a.parent) { if (/^carga/.test(a.name)) esCarga = true; if (/^(antena|rueda|jaula|baca|trazos)/.test(a.name)) return; } if (esCarga) carga.push(m); else if (m.geometry.index && [].concat(m.material).some((x) => x.name === 'mostaza')) cuerpo.push(m); });
    const r1 = trazosEn(cuerpo, raiz, { n: 60, angulo: 22, minLargo: 0.15, sep: 0.3, sube: 0.02, ancho: 0.011 * COOL.grosor, centro: new THREE.Vector3(0, 1.0, -0.4) }, 12345);
    const nodoCarga = raiz.getObjectByName('carga_baca') || raiz;
    const r2 = trazosEn(carga, nodoCarga, { n: 10, angulo: 30, minLargo: 0.1, sep: 0.16, sube: 0.006, ancho: 0.013 * COOL.grosor }, 777);
    for (const r of [r1, r2]) if (r) trazos3D.push(r.grupo);
  }

  // ---------- rayitas de silueta (capa 2D) ----------
  function crearRayas() {
    rayasEsc = new THREE.Scene(); rayasCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    rayasMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false, depthTest: false, transparent: true, opacity: 1, vertexColors: true });
    raiz.updateMatrixWorld(true); const v = new THREE.Vector3(); const todos = [];      // cada punto se guarda en su pieza: así la sigue (carrocería, ruedas, carga)
    raiz.traverse((m) => {
      if (!m.isMesh || !m.geometry.attributes.position) return; for (let a = m; a; a = a.parent) if (/^antena/.test(a.name)) return;
      const mi = meshes.push(m) - 1, g = m.geometry.attributes.position, us = m.geometry.index ? new Set(m.geometry.index.array) : null;
      for (let i = 0; i < g.count; i += 3) if (!us || us.has(i)) todos.push({ p: v.fromBufferAttribute(g, i).clone(), m, mi, i });
    });
    rayasDens = todos.filter((_, i) => i % 6 === 0);
    // puntos de la silueta: vértices y, además, puntos a lo largo de las aristas largas (sin huecos, la línea puede ir pegada).
    // Se queda uno por cada celda de 9 cm de cada pieza: con más no se ve distinto y cuesta mucho calcularlo.
    const PASO = 0.09, a = new THREE.Vector3(), b = new THREE.Vector3();
    meshes.forEach((m, mi) => {
      const g = m.geometry.attributes.position, ix = m.geometry.index, total = ix ? ix.count : g.count, paso = PASO / (m.getWorldScale(v).x || 1), celdas = new Set();
      const apuntar = (p) => { const k = Math.round(p.x / paso) + ',' + Math.round(p.y / paso) + ',' + Math.round(p.z / paso); if (celdas.has(k)) return; celdas.add(k); rayasPts.push(p.clone()); rayasPtM.push(mi); };
      for (let t = 0; t + 2 < total; t += 3) for (let e = 0; e < 3; e++) {
        const i = ix ? ix.getX(t + e) : t + e, j = ix ? ix.getX(t + (e + 1) % 3) : t + (e + 1) % 3;
        a.fromBufferAttribute(g, i); b.fromBufferAttribute(g, j); apuntar(a);
        const n = Math.ceil(a.distanceTo(b) / paso);
        for (let k = 1; k < n; k++) apuntar(v.copy(a).lerp(b, k / n));
      }
    });
    meshVis = new Uint8Array(meshes.length);      // la silueta se saca de la mitad de los vértices (≈11.000), proyectados en cada actualización
    for (const [fx, fy] of RAYAS_PUNTOS) { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), rayasMat); mesh.frustumCulled = false; rayasEsc.add(mesh); rayasBursts.push({ mesh, fx, fy }); }
  }
  const _VP = new THREE.Matrix4(), _p = new THREE.Vector3();
  // de un punto de una pieza a la pantalla, con la misma curvatura del mundo que se ve (sin ella las rayitas flotan por encima del coche)
  const proyectar = (local, m) => {
    _p.copy(local).applyMatrix4(m.matrixWorld);
    const j = curveUniforms.uPlayerPos.value, dx = _p.x - j.x, dz = _p.z - j.z; _p.y -= (dx * dx + dz * dz) * curveUniforms.uCurvature.value;
    return _p.applyMatrix4(_VP);
  };
  function calcularRayas() {
    const size = renderer.getSize(new THREE.Vector2()), W = size.x, H = size.y;
    camera.updateMatrixWorld(true); raiz.updateMatrixWorld(true);
    _VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (let k = 0; k < meshes.length; k++) { let ok = 1; for (let a = meshes[k]; a && a !== raiz.parent; a = a.parent) if (!a.visible) { ok = 0; break; } meshVis[k] = ok; }      // lo que el equipo esconde (baca, carga) no cuenta
    const p = _p, N = 360, R = new Float32Array(N), sp = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let qi = 0; qi < rayasPts.length; qi++) { if (!meshVis[rayasPtM[qi]]) continue; proyectar(rayasPts[qi], meshes[rayasPtM[qi]]); if (p.z > 1 || p.z < -1) continue; const sx = (p.x * 0.5 + 0.5) * W, sy = (-p.y * 0.5 + 0.5) * H; sp.push(sx, sy); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    const bw = x1 - x0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, bh = y1 - y0; if (!(bw > 20) || !(bh > 10)) { visible = false; return; }
    visible = true;
    const dp = new Float32Array(rayasDens.length * 2); for (let qi = 0; qi < rayasDens.length; qi++) { if (!meshVis[rayasDens[qi].mi]) { dp[qi * 2] = dp[qi * 2 + 1] = 1e9; continue; } proyectar(rayasDens[qi].p, meshes[rayasDens[qi].mi]); if (p.z > 1 || p.z < -1) { dp[qi * 2] = dp[qi * 2 + 1] = 1e9; continue; } dp[qi * 2] = (p.x * 0.5 + 0.5) * W; dp[qi * 2 + 1] = (-p.y * 0.5 + 0.5) * H; }
    for (let i = 0; i < sp.length; i += 2) { const dx = sp[i] - cx, dy = sp[i + 1] - cy, k = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * N) % N; R[k] = Math.max(R[k], Math.hypot(dx, dy)); }
    const A = new Float32Array(N); for (let k = 0; k < N; k++) { let m = 0; for (let j = -2; j <= 2; j++) m = Math.max(m, R[(k + j + N) % N]); A[k] = m; }
    const S = new Float32Array(N); for (let k = 0; k < N; k++) { let s = 0; for (let j = -2; j <= 2; j++) s += A[(k + j + N) % N]; S[k] = s / 5; }
    const gap = RAYAS.hueco * bw, largo = RAYAS.largo * bw; rayasCam.left = 0; rayasCam.right = W; rayasCam.top = H; rayasCam.bottom = 0; rayasCam.updateProjectionMatrix();
    const pt = (k) => { const th = (k / N) * 2 * Math.PI - Math.PI, r = S[(k + N) % N] + gap; return [cx + Math.cos(th) * r, cy + Math.sin(th) * r]; };
    for (const b of rayasBursts) {
      const px = x0 + b.fx * bw, py = y0 + b.fy * bh, k0 = Math.floor(((Math.atan2(py - cy, px - cx) + Math.PI) / (2 * Math.PI)) * N);
      let acumL = 0, ant = pt(k0); const pts = [ant];
      for (let s = 1; s < N / 3 && acumL < largo / 2; s++) { const q = pt(k0 + s); acumL += Math.hypot(q[0] - ant[0], q[1] - ant[1]); ant = q; pts.push(q); }
      acumL = 0; ant = pt(k0); const pre = [];
      for (let s = 1; s < N / 3 && acumL < largo / 2; s++) { const q = pt(k0 - s); acumL += Math.hypot(q[0] - ant[0], q[1] - ant[1]); ant = q; pre.push(q); }
      if (!b.col) b.col = new THREE.Color(RAYAS.color);
      { const a0 = pt(k0); let mj = -1, md = 1e18; for (let t = 0; t < rayasDens.length; t++) { const ddx = dp[t * 2] - a0[0], ddy = dp[t * 2 + 1] - a0[1], d2 = ddx * ddx + ddy * ddy; if (d2 < md) { md = d2; mj = t; } }
        if (mj >= 0) { const c = colorVertice(rayasDens[mj].m, rayasDens[mj].i); if (!b.visto) { b.col.copy(c); b.visto = true; } else b.col.lerp(c, 0.2); } }
      const cr = b.col.r, cg = b.col.g, cb = b.col.b;
      const line = pre.reverse().concat(pts), pos = [], col = [], idx = []; const n = line.length; if (n < 3) continue;
      const h = Math.sin(b.fx * 127.1 + b.fy * 311.7) * 43758.5453, ph = [0, 1, 2, 3, 4, 5].map((j) => ((h * (j + 1.7)) % 6.2832 + 6.2832) % 6.2832);
      for (const [off, esc, alfa, ini, fin] of [[0, 1, 0.9, 0, 1], [1.4, 0.6, 0.4, 0.18, 0.82]]) {
        const kk = pos.length / 3, i0 = Math.floor(ini * (n - 1)), i1 = Math.max(i0 + 2, Math.floor(fin * (n - 1))), m = i1 - i0 + 1;
        for (let j = 0; j < m; j++) {
          const i = i0 + j, a = line[Math.max(0, i - 1)], c = line[Math.min(n - 1, i + 1)]; let tx = c[0] - a[0], ty = c[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
          const u = j / (m - 1), nx = -ty, ny = tx, e = Math.sin(Math.PI * u), ru = u * m * 0.35 + off * 7;
          const wob = 0.35 * Math.sin(ru * 0.9 + ph[0]) + 0.2 * Math.sin(ru * 2.1 + ph[1]) + 0.1 * Math.sin(ru * 4.3 + ph[2]) + off;
          const w = (RAYAS.ancho * esc * e ** 0.6 * (0.9 + 0.2 * Math.sin(ru * 1.7 + ph[3])) + 0.15) * 0.5;
          const grano = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(ru * 1.3 + ph[4]) * Math.sin(ru * 0.5 + ph[5])), al = alfa * grano * (0.35 + 0.65 * e);
          const qx = line[i][0] + nx * wob, qy = line[i][1] + ny * wob;
          pos.push(qx + nx * w, H - (qy + ny * w), 0, qx - nx * w, H - (qy - ny * w), 0); col.push(cr, cg, cb, al, cr, cg, cb, al);
          if (j < m - 1) { const q = kk + j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        }
      }
      const g = b.mesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    }
  }

  // ---------- líneas de lápiz en el polvo (se enganchan a las nubes de extras.js) ----------
  const LPOLVO = { prob: 0.55, ancho: 0.024, seg: 12 };
  let lp = null;
  const _r = new THREE.Vector3(), _u = new THREE.Vector3();
  function enlazarPolvo(nubes) {
    const N = nubes.L.length, S = LPOLVO.seg, vPorArco = 2 * (S + 1) * 2, iPorArco = 2 * S * 6, pos = new Float32Array(N * vPorArco * 3), col = new Float32Array(N * vPorArco * 4), idx = new Uint32Array(N * iPorArco);
    for (let a = 0; a < N; a++) for (let t = 0; t < 2; t++) for (let s = 0; s < S; s++) { const b = a * vPorArco + t * 2 * (S + 1) + s * 2, k = a * iPorArco + t * S * 6 + s * 6; idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], k); }
    const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setDrawRange(0, 0);
    const mat = patchCurvature(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, vertexColors: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; scene.add(m);
    lp = { N, S, vPorArco, iPorArco, pos, col, pa, ca, geo, mat, m, arco: new Array(N).fill(null) };
    nubes.alSoltar = (i, color, tam) => { lp.arco[i] = tam >= 0.2 && Math.random() < LPOLVO.prob ? { a0: Math.random() * 6.283, largo: 0.9 + Math.random() * 1.2, dr: 0.5 + Math.random() * 0.14, ph: Math.random() * 6.283, c: new THREE.Color(color) } : null; };
    nubes.alPaso = (cam, noche) => { actualizarLineasPolvo(nubes, cam); mat.color.setScalar(1 - 0.65 * (noche || 0)); m.visible = on; };
  }
  function actualizarLineasPolvo(nubes, cam) {
    const L = lp, S = L.S; _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    let n = 0;
    for (let i = 0; i < L.N; i++) {
      const a = L.arco[i], p = nubes.L[i]; if (!a || p.t <= 0) continue;
      const u = 1 - p.t / p.dur, talla = p.tam * (u < 0.35 ? 0.45 + 0.55 * Math.sin(u / 0.35 * Math.PI / 2) : 1 - Math.pow((u - 0.35) / 0.65, 2)), fade = Math.min(1, p.t / (p.dur * 0.5)) * Math.min(1, u * 6);
      const R0 = talla * a.dr, v0 = n * L.vPorArco; let w = 0;
      for (const [off, esc, alfa, ini, fin] of [[0, 1, 0.95, 0, 1], [0.012, 0.55, 0.5, 0.15, 0.8]]) {
        for (let s = 0; s <= S; s++) {
          const q = s / S, e = Math.sin(Math.PI * q), ang = a.a0 + p.ang + a.largo * (ini + (fin - ini) * q), ru = q * 9 + off * 300, R = R0 + off + 0.004 * Math.sin(ru * 1.1 + a.ph) + 0.002 * Math.sin(ru * 2.7 + a.ph * 1.7);
          const wd = LPOLVO.ancho * esc * (0.15 + 0.85 * e) * (0.85 + 0.3 * Math.sin(ru * 1.7 + a.ph)) * 0.5, grano = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(ru * 1.3 + a.ph) * Math.sin(ru * 0.6 + a.ph * 2)), al = alfa * grano * (0.3 + 0.7 * e) * fade, c = Math.cos(ang), sn = Math.sin(ang);
          for (const sg of [-1, 1]) { const RR = R + sg * wd, o = (v0 + w) * 3, oc = (v0 + w) * 4; L.pos[o] = p.p.x + (_r.x * c + _u.x * sn) * RR; L.pos[o + 1] = p.p.y + (_r.y * c + _u.y * sn) * RR; L.pos[o + 2] = p.p.z + (_r.z * c + _u.z * sn) * RR; L.col[oc] = a.c.r; L.col[oc + 1] = a.c.g; L.col[oc + 2] = a.c.b; L.col[oc + 3] = al; w++; }
        }
      }
      n++;
    }
    L.geo.setDrawRange(0, n * L.iPorArco); L.pa.needsUpdate = true; L.ca.needsUpdate = true;
  }

  // ---------- arcos de lápiz alrededor de las ruedas (solo cuando van rápido) ----------
  const LINEAS = { minGiro: 10, ancho: 0.024, arcos: [[0.115, 1.15, 0.0], [0.16, 0.75, 2.1], [0.21, 1.4, 4.0], [0.14, 0.55, 5.2], [0.185, 0.9, 3.0], [0.13, 0.7, 1.0]] };
  const ruedas = { grupos: [], ang: 0, t: 0 };
  function crearLineasRuedas() {
    const mats = patchCurvature(new THREE.MeshBasicMaterial({ color: 0xf2ddb0, side: THREE.DoubleSide, transparent: true, vertexColors: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    for (let i = 0; i < 4; i++) {
      let malla = null; raiz.traverse((o) => { if (!malla && o.isMesh && o.material && o.material.userData && o.material.userData.rueda === i) malla = o; });
      if (!malla) { ruedas.grupos.push(null); continue; }
      const bb = new THREE.Box3().setFromObject(malla), sz = bb.getSize(new THREE.Vector3()), r = Math.max(sz.y, sz.z) / 2, g = new THREE.Group(), anillo = new THREE.Group(); g.add(anillo);
      const pos = [], col = [], idx = [];
      LINEAS.arcos.forEach(([f, largo, a0], n) => {
        for (const [off, esc, alfa, ini, fin] of [[0, 1, 0.95, 0, 1], [0.011, 0.55, 0.5, 0.15, 0.8]]) {
          const S = 26, k0 = pos.length / 3, ph = [n * 1.7 + 0.3, n * 2.3 + 1.1, n * 0.9 + 2.0, n * 3.1 + 0.7, n * 1.3 + 4.1];
          for (let s = 0; s <= S; s++) {
            const u = s / S, e = Math.sin(Math.PI * u), a = a0 + largo * (ini + (fin - ini) * u), ru = u * 9 + off * 300;
            const R = r + f + off + 0.004 * Math.sin(ru * 1.1 + ph[0]) + 0.002 * Math.sin(ru * 2.7 + ph[1]);
            const w = LINEAS.ancho * esc * (0.15 + 0.85 * e) * (0.85 + 0.3 * Math.sin(ru * 1.7 + ph[2])) * 0.5;
            const grano = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(ru * 1.3 + ph[3]) * Math.sin(ru * 0.6 + ph[4])), al = alfa * grano * (0.3 + 0.7 * e);
            for (const sg of [-1, 1]) { if (n % 2) pos.push(sg * w * 1.4, Math.cos(a) * R, Math.sin(a) * R); else { const RR = R + sg * w; pos.push(0, Math.cos(a) * RR, Math.sin(a) * RR); } col.push(1, 1, 1, al); }
            if (s < S) { const b = k0 + s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
          }
        }
      });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mats); m.frustumCulled = false; anillo.add(m); g.visible = false; raiz.add(g);
      ruedas.grupos.push({ g, anillo, malla, bb: new THREE.Box3(), c: new THREE.Vector3(), esc0: malla.getWorldScale(new THREE.Vector3()).y || 1 });
    }
  }
  const _ws = new THREE.Vector3();
  function actualizarLineasRuedas(dt) {
    if (!ruedas.grupos.length) return;
    const vel = car.speed || 0, wr = ruedas.r || 0.36, vGiro = vel / wr, rapido = on && Math.abs(vGiro) >= LINEAS.minGiro;
    ruedas.t += dt; if (ruedas.t >= 1 / 14) { ruedas.ang += vGiro * ruedas.t; ruedas.t = 0; }
    for (let i = 0; i < 4; i++) {
      const w = ruedas.grupos[i]; if (!w) continue; const ve = rapido && car.vc.wheelIsInContact(i); w.g.visible = ve; if (!ve) continue;
      w.bb.setFromObject(w.malla); w.bb.getCenter(w.c); raiz.worldToLocal(w.c); w.g.position.copy(w.c);
      w.g.rotation.y = i < 2 ? car.wheelSteer(i) : 0; w.anillo.rotation.x = ruedas.ang;
      const s = w.malla.getWorldScale(_ws).y / w.esc0; w.anillo.scale.set(1, s, s);
    }
  }

  // ---------- un arco de lápiz por rueda, sobre el borde del neumático: del color de la carrocería y gira con la rueda ----------
  const ARCOS = [[0.5, 1.6], [2.2, 1.5], [4.4, 1.4], [3.0, 1.6]];
  let arcoMat = null, chapaMat = null; const arcos = [];
  function crearArcos() {
    raiz.updateMatrixWorld(true);
    raiz.traverse((o) => { if (!chapaMat && o.isMesh && o.material && o.material.name === 'mostaza') chapaMat = o.material; });
    arcoMat = patchCurvature(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, vertexColors: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    for (let i = 0; i < 4; i++) {
      let malla = null; raiz.traverse((o) => { if (!malla && o.isMesh && o.material && o.material.userData && o.material.userData.rueda === i) malla = o; });
      if (!malla) continue;
      const bb = new THREE.Box3().setFromObject(malla), sz = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3()), r = Math.max(sz.y, sz.z) / 2, xOff = Math.sign(ctr.x || 1) * (sz.x / 2 + 0.006);
      const [a0, largo0] = ARCOS[i], largo = largo0 * COOL.largo, S = 24, pos = [], col = [], idx = [], ph = [i * 1.9 + 0.3, i * 2.3 + 1.1, i + 2.0, i * 3.1 + 0.7, i * 1.3 + 4.1];
      for (let s = 0; s <= S; s++) {
        const u = s / S, e = Math.sin(Math.PI * u), a = a0 + largo * u, ru = u * 9;
        const R = r + 0.006 + 0.003 * Math.sin(ru * 1.1 + ph[0]) + 0.0015 * Math.sin(ru * 2.7 + ph[1]);
        const w = 0.011 * COOL.grosor * (0.15 + 0.85 * e) * (0.85 + 0.3 * Math.sin(ru * 1.7 + ph[2])) * 0.5;
        const grano = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(ru * 1.3 + ph[3]) * Math.sin(ru * 0.6 + ph[4])), al = 0.95 * grano * (0.3 + 0.7 * e);
        for (const sg of [-1, 1]) { const RR = R + sg * w; pos.push(xOff, Math.cos(a) * RR, Math.sin(a) * RR); col.push(1, 1, 1, al); }
        if (s < S) { const b = s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, arcoMat); m.name = 'arco_rueda'; m.frustumCulled = false; m.position.copy(ctr); raiz.parent ? raiz.parent.add(m) : scene.add(m); m.updateMatrixWorld(true); malla.attach(m); m.visible = on; arcos.push(m);
    }
  }

  return {
    get on() { return on; },
    get lineas() { return rayasBursts; },      // para medir a qué distancia del coche quedan
    ajustar(k, v) { RAYAS[k] = v; },      // para afinar a ojo (ancho, largo, hueco, fps)
    poner(v) { on = !!v; for (const m of arcos) m.visible = on; try { localStorage.setItem('rc_rayas', on ? '1' : '0'); } catch (e) { /* nada */ } for (const g of trazos3D) g.visible = on; if (lp) lp.m.visible = on; },
    // llamar con el coche asentado (raíz en el origen, ruedas en y=0), antes de devolverlo a su sitio
    preparar() {
      if (listo) return; crearTrazos3D(); crearRayas(); crearLineasRuedas();
      const w = ruedas.grupos.find((x) => x); if (w) { const bb = new THREE.Box3().setFromObject(w.malla), sz = bb.getSize(new THREE.Vector3()); ruedas.r = Math.max(sz.y, sz.z) / 2 / (w.esc0 / w.esc0); }
      for (const g of trazos3D) g.visible = on; crearArcos(); listo = true;
    },
    polvo(nubes) { if (nubes && !lp) enlazarPolvo(nubes); if (lp) lp.m.visible = on; },
    // llamar justo DESPUÉS de renderer.render(scene, camera)
    dibujar(dt) {
      if (!listo) return; if (arcoMat && chapaMat) arcoMat.color.copy(chapaMat.color).multiplyScalar(0.9); actualizarLineasRuedas(dt);
      if (!on || !rayasEsc) return;
      acum -= dt; if (acum <= 0 || !rayasBursts[0].mesh.geometry.index) { acum = 1 / RAYAS.fps; calcularRayas(); }
      if (!visible || !rayasBursts[0].mesh.geometry.index) return;
      renderer.autoClear = false; renderer.clearDepth(); renderer.render(rayasEsc, rayasCam); renderer.autoClear = true;
    },
  };
}

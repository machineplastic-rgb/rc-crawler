// Montaje del circuito modular de puentes a partir de ASSETS/retos/puentes/kit/kit.json. Sin Three.js: lo usan la página y el banco de node.
// Coordenadas de juego: Y arriba, rumbo en radianes (+ = izquierda), rumbo 0 = +X. El coche mira a +Z, así que su yaw = rumbo + 90°.

const DEG = Math.PI / 180;
export const rot = (h, x, y, z) => [x * Math.cos(h) + z * Math.sin(h), y, -x * Math.sin(h) + z * Math.cos(h)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// puntos del eje de una pieza (en su sistema local, de la entrada a la salida elegida)
function ejeLocal(nombre, salida, pos, def) {
  const pts = [];
  if (def.camino) { for (const c of def.camino) pts.push([c[0], def.balancin ? 0 : c[1], c[2]]); }
  else if (nombre.startsWith('KIT_curva')) {
    const s = nombre.endsWith('izq') ? -1 : 1, R = 3.1;
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; pts.push([R * Math.sin(a), 0, s * R * (1 - Math.cos(a))]); }
  } else if (nombre === 'KIT_descansillo' && salida > 0) {
    // giro dentro del descansillo: curva suave de la entrada a la salida lateral
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([2 * (1 - t) * t * pos[0] + t * t * pos[0], 0, t * t * pos[2]]); }
  } else {
    const n = Math.ceil(Math.hypot(pos[0], pos[2]) / 0.5);
    for (let i = 0; i <= n; i++) pts.push([pos[0] * i / n, pos[1] * i / n, pos[2] * i / n]);
  }
  return pts;
}

// 'desde' = punto y rumbo de arranque · 'ramal' = { pieza, salida, piezas }: un desvío que nace en la salida lateral de una pieza
export function montar(kit, lista, ramal = null, desde = null) {
  let cursor = desde ? desde.pos.slice() : [0, 0, 0], rumbo = desde ? desde.rumbo : 0;
  const piezas = [], patas = [], eje = [], tramos = [], cunas = [];
  const ponerPatas = (p, h, i) => {
    const alto = p[1];
    if (alto < 0.7) return;
    const nombre = alto <= kit.nivel * 1.4 ? 'KIT_patas_baja' : 'KIT_patas_alta', base = nombre.endsWith('baja') ? kit.nivel : kit.nivel * 2;
    patas.push({ nombre, pos: [p[0], 0, p[2]], rumbo: h, sy: (alto - 0.36) / (base - 0.36), i, alto: alto - 0.36 });
  };
  lista.forEach(([corto, modo, quiebro = 0], i) => {
    if (quiebro) { cunas.push({ pos: cursor.slice(), antes: rumbo, despues: rumbo + quiebro * DEG }); rumbo += quiebro * DEG; }
    const nombre = 'KIT_' + corto, def = kit.piezas[nombre], baja = modo === 'baja';
    const nSal = baja ? 0 : modo, sal = def.salidas[nSal];
    let origen, yaw, siguiente, rumboSig;
    if (baja) { yaw = rumbo - sal.rumbo * DEG - Math.PI; origen = sub(cursor, rot(yaw, ...sal.pos)); siguiente = origen; rumboSig = rumbo - sal.rumbo * DEG; }
    else { yaw = rumbo; origen = cursor; siguiente = add(cursor, rot(yaw, ...sal.pos)); rumboSig = rumbo + sal.rumbo * DEG; }
    piezas.push({ nombre, pos: origen, rumbo: yaw });
    const pts = ejeLocal(nombre, nSal, sal.pos, def).map((p) => add(origen, rot(yaw, ...p)));
    if (baja) pts.reverse();
    const desde = eje.length;
    for (const p of pts) { const u = eje[eje.length - 1]; if (!u || Math.hypot(p[0] - u[0], p[2] - u[2]) > 0.05) eje.push(p); }
    tramos.push({ n: i + 1, nombre, desde: Math.max(0, desde - 1), entrada: cursor.slice(), rumbo });
    const pocos = /peralte|plataforma|abanico/.test(corto) ? [2, 3] : corto === 'escalera' ? [0, 1] : null;   // el resto sobraba
    for (const q0 of (def.postes || []).filter((_, k) => !pocos || pocos.includes(k))) {                       // postes sueltos: del suelo hasta ese punto de la pieza
      const q = add(origen, rot(yaw, ...q0));
      if (q[1] > 0.2) patas.push({ nombre: 'KIT_poste', pos: [q[0], 0, q[2]], rumbo: yaw, sy: q[1] / kit.nivel, i, alto: q[1] });
    }
    for (const a of def.apoyos) {
      const q = add(origen, rot(yaw, ...a.pos));
      if (nombre === 'KIT_rampa') q[1] += kit.nivel * a.pos[0] / sal.pos[0];   // las nuevas ya traen su altura en el apoyo
      ponerPatas(q, yaw + a.rumbo * DEG, i);
    }
    cursor = siguiente; rumbo = rumboSig;
    if (i < lista.length - 1 && !(corto.startsWith('cornisa') && lista[i + 1][0].startsWith('cornisa'))) ponerPatas(add(cursor, rot(rumbo, -0.2, 0, 0)), rumbo, i);
  });
  const libres = patas.filter((p) => !tramos.some((t, k) => {
    if (Math.abs(k - p.i) < 2) return false;
    const hasta = tramos[k + 1] ? tramos[k + 1].desde : eje.length - 1;
    for (let j = t.desde; j <= hasta; j++) if (eje[j][1] < p.alto - 0.8 && Math.hypot(eje[j][0] - p.pos[0], eje[j][2] - p.pos[2]) < 2.5) return true;
    return false;
  }));
  let ejeRamal = null;
  if (ramal) {
    const t = tramos[ramal.pieza], s = kit.piezas[t.nombre].salidas[ramal.salida];
    const sub = montar(kit, ramal.piezas, null, { pos: add(t.entrada, rot(t.rumbo, ...s.pos)), rumbo: t.rumbo + s.rumbo * DEG });
    const n = piezas.length;
    sub.piezas.forEach((p) => piezas.push({ ...p, ramal: true }));
    sub.patas.forEach((p) => libres.push({ ...p, i: p.i + n }));
    ejeRamal = sub.eje;
  }
  return { piezas, patas: libres, eje, tramos, cunas, ramal: ejeRamal, fin: cursor, rumboFin: rumbo };
}

// mueve un circuito ya montado (para juntar varios en el mismo terreno)
export function trasladar(C, ox, oz) {
  const m = (p) => { p[0] += ox; p[2] += oz; };
  C.eje = C.eje.map((p) => [p[0] + ox, p[1], p[2] + oz]);
  C.piezas.forEach((p) => { p.pos = [p.pos[0] + ox, p.pos[1], p.pos[2] + oz]; });
  C.patas.forEach((p) => m(p.pos));
  C.tramos.forEach((t) => m(t.entrada));
  C.fin = [C.fin[0] + ox, C.fin[1], C.fin[2] + oz];
  C.off = [ox, oz];
  return C;
}

// lee la malla COL_* de un GLB del kit: { pos: Float32Array, idx: Uint32Array }
export function leerCOL(buffer) {
  const dv = new DataView(buffer), jl = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jl))), bin = 20 + jl + 8;
  const nodo = j.nodes.find((n) => n.name.startsWith('COL_'));
  if (!nodo) return null;   // las piezas de la tanda 2 colisionan por sus listones
  const prim = j.meshes[nodo.mesh].primitives[0];
  const leer = (ai) => {
    const a = j.accessors[ai], v = j.bufferViews[a.bufferView], comps = a.type === 'VEC3' ? 3 : 1;
    const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType], paso = v.byteStride || bytes * comps, out = [];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < comps; c++) {
      const o = bin + (v.byteOffset || 0) + (a.byteOffset || 0) + i * paso + c * bytes;
      out.push(a.componentType === 5126 ? dv.getFloat32(o, true) : bytes === 2 ? dv.getUint16(o, true) : bytes === 1 ? dv.getUint8(o) : dv.getUint32(o, true));
    }
    return out;
  };
  return { pos: new Float32Array(leer(prim.attributes.POSITION)), idx: new Uint32Array(leer(prim.indices)) };
}

// ---------------- suelo con relieve: la colisión sale de los listones reales (kit.json) ----------------
// Las ruedas de las físicas son un rayo: se les da ya la altura que notaría una rueda redonda de radio RUEDA (sube suave a un escalón,
// se hunde un poco en un hueco estrecho y bastante en uno ancho). Así cada rueda nota sus propias tablas, sin enganchones.
const RUEDA = 0.364, FONDO = -0.45, PASO_S = 0.06, PASO_U = 0.16;
// RENDIJAS (8-dic, el autor: «las ruedas siguen metiéndose entre los tablones»): entre dos tablas la rueda baja como mucho esto.
// Donde no hay madera cerca (agujeros de verdad, entre vigas) sigue cayendo. Más grande = se hunden más.
export const RENDIJA = 0.045;

function altura(listones, x, z) {
  let h = null;
  for (const [ax, ay, az, bx, by, bz, wa, wb, r] of listones) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = ((x - ax) * dx + (z - az) * dz) / l2;
    if (t < 0 || t > 1) continue;
    const d = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(l2), medio = (wa + (wb - wa) * t) / 2;
    if (d > medio) continue;
    let y = ay + (by - ay) * t;
    if (r) y += Math.sqrt(Math.max(0, medio * medio - d * d)) - medio;     // rama redonda
    if (h === null || y > h) h = y;
  }
  return h;
}

// recorrido de una pieza: punto(s, u) = [x, z] y base(s, u) = altura lisa esperada (s avanza, u va de lado a lado)
function trazado(kit, nombre) {
  const def = kit.piezas[nombre];
  if (def.plano) {                                       // plataforma ancha: se puede rodar por toda ella
    const largo = def.salidas[0].pos[0];
    return { largo, ancho: def.plano.ancho, punto: (s, u) => [s, def.plano.z + u], base: () => 0 };
  }
  if (def.camino) {
    const c = def.camino, acum = [0];
    for (let i = 1; i < c.length; i++) acum.push(acum[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][2] - c[i - 1][2]));
    const en = (s) => {
      let i = 1; while (i < c.length - 1 && acum[i] < s) i++;
      const a = c[i - 1], b = c[i], l = acum[i] - acum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - acum[i - 1]) / l));
      const dx = b[0] - a[0], dz = b[2] - a[2], d = Math.hypot(dx, dz) || 1;
      return { x: a[0] + dx * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + dz * t, rx: -dz / d, rz: dx / d, k: a[3] + (b[3] - a[3]) * t };
    };
    return { largo: acum[c.length - 1], ancho: kit.ancho, punto: (s, u) => { const p = en(s); return [p.x + p.rx * u, p.z + p.rz * u]; }, base: (s, u) => { const p = en(s); return p.y + u * p.k; } };
  }
  const sal = def.salidas[0].pos, curva = nombre.startsWith('KIT_curva'), desc = nombre === 'KIT_descansillo';
  const largo = curva ? 3.1 * Math.PI / 2 : sal[0], sz = nombre.endsWith('izq') ? -1 : 1;
  return {
    largo, ancho: desc ? 5 : kit.ancho,
    punto: (s, u) => { if (!curva) return [s, u]; const a = s / 3.1, p = 3.1 + u; return [p * Math.sin(a), sz * (3.1 - p * Math.cos(a))]; },
    base: (s) => (curva || desc ? 0 : sal[1] * s / largo),
  };
}

// malla de rodadura de una pieza, en coordenadas locales
export function relieve(kit, nombre) {
  const def = kit.piezas[nombre], T = trazado(kit, nombre), { largo, ancho } = T;
  const hueco = def.hueco || def.balancin;                 // donde no hay madera no hay nada (se puede meter la rueda)
  const ns = Math.ceil(largo / PASO_S), nu = Math.ceil(ancho / PASO_U), ds = largo / ns, k = Math.ceil(RUEDA / ds);
  const pos = [], idx = [], filas = [];
  // PUNTAS DE LOS TRONCOS (5-dic, el autor): las tablas sobresalen del ancho de rodadura y por ahí atravesaban la rueda. Dos columnas más
  // a cada lado, que solo son sólidas donde de verdad hay madera.
  const us = [-0.22, -0.11].map((d) => -ancho / 2 + d);
  for (let j = 0; j <= nu; j++) us.push(-ancho / 2 + ancho * j / nu);
  us.push(ancho / 2 + 0.11, ancho / 2 + 0.22);
  for (let j = 0; j < us.length; j++) {
    const u = us[j], fuera = Math.abs(u) > ancho / 2 + 0.001, um = fuera ? u : Math.max(-ancho / 2 + 0.02, Math.min(ancho / 2 - 0.02, u));
    const cruda = [];                                   // altura sobre la base; fuera de la pieza se supone suelo liso
    for (let i = -k; i <= ns + k; i++) {
      if (i < 0 || i > ns) { cruda.push(fuera ? FONDO : 0); continue; }
      const s = i * ds, [x, z] = T.punto(s, um);
      let h = altura(def.listones, x, z);
      if (def.plano && !fuera) {             // plataforma maciza con tablas en todas direcciones: la rueda (ancha) salva las rendijas
        for (const du of [-0.13, 0.13]) { const [x2, z2] = T.punto(s, um + du), h2 = altura(def.listones, x2, z2); if (h2 !== null && (h === null || h2 > h)) h = h2; }
        cruda.push(Math.max(-0.09, h === null ? -0.09 : h - T.base(s, um)));
      } else cruda.push(h === null ? FONDO : h - T.base(s, um));
    }
    const fila = [];
    for (let i = 0; i <= ns; i++) {
      let m = FONDO;
      for (let n = -k; n <= k; n++) { const d = n * ds; if (Math.abs(d) <= RUEDA) m = Math.max(m, cruda[i + k + n] + Math.sqrt(RUEDA * RUEDA - d * d) - RUEDA); }
      if (m > -0.3) m = Math.max(m, -RENDIJA);
      fila.push(m);
      const [x, z] = T.punto(i * ds, u); pos.push(x, T.base(i * ds, u) + m, z);
    }
    filas.push(fila);
  }
  for (let j = 0; j < us.length - 1; j++) for (let i = 0; i < ns; i++) {
    const a = j * (ns + 1) + i, b = a + 1, c = a + ns + 1, d = c + 1;
    const borde = Math.max(Math.abs(us[j]), Math.abs(us[j + 1])) > ancho / 2 + 0.001;
    if ((hueco || borde) && [filas[j][i], filas[j][i + 1], filas[j + 1][i], filas[j + 1][i + 1]].some((v) => v <= FONDO + 0.02)) continue;
    idx.push(a, c, b, b, c, d);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx), filas };
}

// suelo plano + un collider por pieza (tablero con relieve y patas). Devuelve los balancines, que hay que mover en cada paso.
export function crearColliders(RAPIER, world, kit, circuito, cols, suelo = true) {
  if (suelo) world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setFriction(1.2));   // el mundo en bruto pone su propio terreno
  const hechos = {}, balancines = [];
  for (const p of [...circuito.piezas, ...circuito.patas]) {
    const def = kit.piezas[p.nombre];
    const c = def.listones ? (hechos[p.nombre] ||= relieve(kit, p.nombre)) : cols[p.nombre];
    if (!c) continue;                                            // los postes sueltos van bajo las vigas: no necesitan colisión
    if (p.nombre === 'KIT_colgante') { balancines.push(crearVaiven(RAPIER, world, p, c)); continue; }
    if (def.vaiven === 'largo') { balancines.push(crearOla(RAPIER, world, p, c)); continue; }
    const v = new Float32Array(c.pos.length), sy = p.sy ?? 1;
    for (let i = 0; i < v.length; i += 3) { const q = add(p.pos, rot(p.rumbo, c.pos[i], c.pos[i + 1] * sy, c.pos[i + 2])); v[i] = q[0]; v[i + 1] = q[1]; v[i + 2] = q[2]; }
    world.createCollider(RAPIER.ColliderDesc.trimesh(v, c.idx).setFriction(1.2));
    if (def.balancin) balancines.push(crearBalancin(RAPIER, world, kit, p, def.balancin));
  }
  return balancines;
}

// PUENTE DE CUERDAS: mientras el coche está encima se mece de lado a lado y rebota; cuanto más deprisa, más. Al salir se calma.
function crearVaiven(RAPIER, world, pieza, c) {
  const h = pieza.rumbo / 2, sy = Math.sin(h), cy = Math.cos(h);
  const giro = (a) => { const sx = Math.sin(a / 2), cx = Math.cos(a / 2); return { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx }; };   // rumbo y luego balanceo
  const base = pieza.pos;
  const cuerpo = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(base[0], base[1], base[2]).setRotation(giro(0)));
  world.createCollider(RAPIER.ColliderDesc.trimesh(c.pos, c.idx).setFriction(1.2), cuerpo);
  const e = {
    vaiven: true, pieza, amp: 0, fase: 0, ang: 0, dy: 0,
    reiniciar() { e.amp = 0; e.fase = 0; e.ang = 0; e.dy = 0; cuerpo.setRotation(giro(0), true); cuerpo.setTranslation({ x: base[0], y: base[1], z: base[2] }, true); },
    paso(car, dt) {
      const p = car.body.translation(), l = rot(-pieza.rumbo, p.x - base[0], p.y - base[1], p.z - base[2]);
      const encima = l[0] > -0.3 && l[0] < 8.3 && Math.abs(l[2]) < 1.9 && l[1] > -1.2 && l[1] < 2.2;
      const meta = encima ? Math.min(1, 0.4 + Math.abs(car.speed) * 0.25) : 0;
      e.amp += (meta - e.amp) * dt * 0.8; e.fase += dt * 5.6;
      e.ang = e.amp * 0.08 * Math.sin(e.fase);                       // hasta 4,6 grados
      e.dy = -e.amp * 0.06 * (1 + Math.sin(e.fase * 1.7));
      cuerpo.setNextKinematicTranslation({ x: base[0], y: base[1] + e.dy, z: base[2] }); cuerpo.setNextKinematicRotation(giro(e.ang));
    },
  };
  return e;
}

// PUENTE COLGANTE LARGO: las puntas están atadas a las torres y el centro se mece como una ola, mucho más que el corto.
// La colisión va en 12 trozos; la página deforma la madera con la misma función (ondaPuente).
export const OLA = { largo: 24, trozos: 12, giro: 0.17, bote: 0.2 };
export function ondaPuente(e, x) {
  const env = Math.sin(Math.PI * Math.max(0, Math.min(1, x / OLA.largo)));
  return [e.amp * OLA.giro * env * Math.sin(e.fase - 0.17 * x), -e.amp * OLA.bote * env * (0.65 + 0.35 * Math.sin(1.55 * e.fase - 0.45 * x))];
}
function crearOla(RAPIER, world, pieza, c) {
  const h = pieza.rumbo / 2, sy = Math.sin(h), cy = Math.cos(h), base = pieza.pos, paso = OLA.largo / OLA.trozos;
  const giro = (a) => { const sx = Math.sin(a / 2), cx = Math.cos(a / 2); return { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx }; };
  const sitio = (xc, dy) => { const q = add(base, rot(pieza.rumbo, xc, dy, 0)); return { x: q[0], y: q[1], z: q[2] }; };
  const trozos = [];
  for (let n = 0; n < OLA.trozos; n++) {
    const xc = (n + 0.5) * paso, idx = [];
    for (let i = 0; i < c.idx.length; i += 3) {
      const mx = (c.pos[c.idx[i] * 3] + c.pos[c.idx[i + 1] * 3] + c.pos[c.idx[i + 2] * 3]) / 3;
      if (Math.max(0, Math.min(OLA.trozos - 1, Math.floor(mx / paso))) === n) idx.push(c.idx[i], c.idx[i + 1], c.idx[i + 2]);
    }
    if (!idx.length) continue;
    const v = new Float32Array(c.pos);
    for (let i = 0; i < v.length; i += 3) v[i] -= xc;
    const cuerpo = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sitio(xc, 0).x, base[1], sitio(xc, 0).z).setRotation(giro(0)));
    world.createCollider(RAPIER.ColliderDesc.trimesh(v, new Uint32Array(idx)).setFriction(1.2), cuerpo);
    trozos.push({ xc, cuerpo });
  }
  const e = {
    vaiven: true, ola: true, pieza, amp: 0, fase: 0,
    reiniciar() { e.amp = 0; e.fase = 0; for (const t of trozos) { t.cuerpo.setRotation(giro(0), true); t.cuerpo.setTranslation(sitio(t.xc, 0), true); } },
    paso(car, dt) {
      const p = car.body.translation(), l = rot(-pieza.rumbo, p.x - base[0], p.y - base[1], p.z - base[2]);
      const encima = l[0] > 0 && l[0] < OLA.largo && Math.abs(l[2]) < 2 && l[1] > -2.4 && l[1] < 2.2;
      const meta = encima ? Math.min(1, 0.55 + Math.abs(car.speed) * 0.22) : 0.12;   // nunca está quieto del todo
      e.amp += (meta - e.amp) * dt * 0.7; e.fase += dt * 3.5;
      for (const t of trozos) { const [a, dy] = ondaPuente(e, t.xc); t.cuerpo.setNextKinematicTranslation(sitio(t.xc, dy)); t.cuerpo.setNextKinematicRotation(giro(a)); }
    },
  };
  return e;
}

// BALANCÍN: tabla cinemática sobre un eje. Empieza con la entrada abajo; cuando el coche pasa del eje, cae hacia la salida.
function crearBalancin(RAPIER, world, kit, pieza, b) {
  const c = relieve(kit, b.tabla), v = new Float32Array(c.pos.length), def = kit.piezas[b.tabla], x0 = def.camino[0][0];
  for (let i = 0; i < v.length; i += 3) { v[i] = c.pos[i]; v[i + 1] = c.pos[i + 1]; v[i + 2] = c.pos[i + 2]; }
  const centro = add(pieza.pos, rot(pieza.rumbo, ...b.pivote)), h = pieza.rumbo / 2;
  const giro = (a) => { const sy = Math.sin(h), cy = Math.cos(h), sz = Math.sin(a / 2), cz = Math.cos(a / 2); return { x: sy * sz, y: sy * cz, z: cy * sz, w: cy * cz }; };
  const cuerpo = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(centro[0], centro[1], centro[2]).setRotation(giro(b.angulo)));
  world.createCollider(RAPIER.ColliderDesc.trimesh(v, c.idx).setFriction(1.2), cuerpo);
  const e = {
    nombre: b.tabla, centro, rumbo: pieza.rumbo, ang: b.angulo, vel: 0, golpe: 0,
    reiniciar() { e.ang = b.angulo; e.vel = 0; cuerpo.setRotation(giro(e.ang), true); },
    paso(car, dt) {
      const p = car.body.translation(), l = rot(-pieza.rumbo, p.x - centro[0], p.y - centro[1], p.z - centro[2]);
      const encima = Math.abs(l[0]) < b.media + 0.3 && Math.abs(l[2]) < 1.9 && l[1] > -0.2 && l[1] < 2.2;
      // el peso del coche vuelca la tabla; sin coche (o antes del eje) vuelve a caer por la entrada
      const par = encima && Math.abs(l[0]) < b.media ? Math.max(-4, Math.min(4, -(l[0] - 0.15) * 3)) : 1.5;
      e.vel = (e.vel + par * dt) * (1 - 1.2 * dt);
      e.ang += e.vel * dt;
      if (Math.abs(e.ang) > b.angulo) { e.golpe = Math.abs(e.vel); e.ang = Math.sign(e.ang) * b.angulo; e.vel = 0; }
      cuerpo.setNextKinematicRotation(giro(e.ang));
    },
  };
  return e;
}

// seguimiento del avance: punto del eje más cercano buscando solo alrededor del anterior (así no salta si el circuito pasa cerca de sí mismo)
export function seguir(eje, i, x, z) {
  let mejor = i, d = 1e9;
  for (let k = Math.max(0, i - 8); k <= Math.min(eje.length - 1, i + 12); k++) { const e = (eje[k][0] - x) ** 2 + (eje[k][2] - z) ** 2; if (e < d) { d = e; mejor = k; } }
  return { i: mejor, lateral: Math.sqrt(d) };
}
// CAÍDA (3-dic, corregido): solo cuenta si ESTABAS arriba del circuito y acabas en el suelo. Rodar por el campo no es caer.
// Rodando por un tablero el chasis va ~0,6 m por encima de él; en el suelo va a ~0,6 m.
// 'mem' guarda el punto del recorrido y si el coche está subido. El avance solo se cuenta cuando se rueda sobre el circuito
// (antes, conduciendo por la hierba, el punto "saltaba" a un tramo alto y el juego creía que te habías caído).
export const estadoRuta = () => ({ i: 0, arriba: false, mal: 0, contado: false });
// apoyadas = ruedas que tocan algo que no es roca; vel = velocidad del coche
export function avanzarRuta(eje, mem, p, q, dt, enRoca = false, apoyadas = 4, vel = 0, gas = 0) {
  const s = seguir(eje, mem.i, p.x, p.z), alto = p.y - eje[s.i][1];
  if (s.lateral < 2.4 && alto > (eje[s.i][1] > 0.8 ? 0.1 : -0.6) && alto < 2.6) mem.i = s.i;
  const e = eje[mem.i];
  if (p.y > 1.2 && s.lateral < 2.4) mem.arriba = true;
  // ATRAPADO (3-dic): volcado, de morro, de lado, o encajado sin apoyar las ruedas. Cuenta como caída esté donde esté
  // (antes, encajado de lado entre el puente y una roca, el coche quedaba "ni arriba ni en el suelo" y no volvía).
  const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
  mem.mal = upY < 0.5 || ((upY < 0.72 || apoyadas < 2) && Math.abs(vel) < 0.8) ? mem.mal + dt : 0;   // 0,72 = más de 44º torcido y parado
  if (mem.mal === 0 && upY > 0.8 && apoyadas >= 3) mem.contado = false;
  mem.atrapado = false;
  if (mem.mal > 2 && !mem.contado) { mem.atrapado = true; mem.contado = true; mem.arriba = false; mem.mal = 0; mem.motivo = 'volcado'; return true; }
  // ENCALLADO (3-dic): en alto, dando gas (adelante o atrás) y sin salir de un círculo de 70 cm en 5 s (8-dic: antes 3, no daba tiempo a maniobrar). Se mide por posición,
  // no por velocidad: al intentar salir el coche se mece y la velocidad engaña.
  if (!(mem.arriba || p.y > 0.95) || !mem.ancla || Math.hypot(p.x - mem.ancla[0], p.z - mem.ancla[1]) > 0.7) { mem.ancla = [p.x, p.z]; mem.enc = 0; }
  else if (Math.abs(gas) > 0.2) mem.enc += dt;
  if (mem.enc > 5) { mem.enc = 0; mem.ancla = null; mem.arriba = false; mem.atrapado = true; mem.motivo = 'encallado'; return true; }
  mem.roca = enRoca ? (mem.roca || 0) + dt : 0;
  if (!mem.arriba || mem.contado) return false;
  if (mem.roca > 0.5 && p.y - e[1] < 0.25) { mem.arriba = false; mem.roca = 0; mem.motivo = 'roca'; return true; }   // has caído encima de una roca (8-dic: solo si estás por debajo del tablero; rozar la pared no es caer)
  if (p.y < e[1] - 1.2) { mem.arriba = false; mem.motivo = 'tramo bajo'; return true; }          // has caído sobre un tramo más bajo
  if (p.y > 0.9) return false;
  if (e[1] > 0.45 || s.lateral > 2.4) { mem.arriba = false; mem.motivo = 'suelo'; return true; }   // en el suelo y no por el final de una rampa
  mem.arriba = false; return false;
}

export const CIRCUITOS = [
  { nombre: 'El río', rocas: 6, piezas: [['escalera', 0], ['plataforma_izq', 0], ['escalera', 0], ['plataforma_der', 0], ['escalera', 'baja'], ['plataforma_der', 0], ['troncos', 0], ['curva_izq', 0], ['colgante', 0], ['curva_der', 0], ['recto_huecos', 0], ['peralte_der', 0], ['arco', 0], ['rampa', 'baja']] },
  // LAS ALTURAS (3-dic, 3ª versión, ideas de el autor): subida a tramos con terrazas para maniobrar, colgante y dos vigas sobre el
  // arroyo, balcón apoyado en la roca hasta 9,6 m y bajada en terrazas con quiebros y curvas peraltadas
  { nombre: 'Las alturas', salida: -13, control: 19,   // punto de control: la cima (pieza 19)
    arroyo: [[16, 30], [19, 14], [13, 1], [16.5, -12.6], [18, -19], [24, -22], [29, -27], [30.5, -39], [27, -52], [31, -68]],
    enRoca: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],      // piezas que se apoyan en la roca (si no hay a mano, al suelo)
    piezas: [['rampa', 0], ['descansillo', 1], ['rampa', 0], ['peralte_der', 0], ['colgante', 0], ['peralte_izq', 0],          // 0-5
      ['vigas', 0], ['vigas', 0], ['peralte_izq', 0], ['escalera', 0], ['abanico_der', 0], ['colgante', 0], ['rampa', 0],      // 6-12
      ['peralte_izq', 0], ['recto_huecos', 0], ['hundida', 0], ['troncos', 0], ['escalera', 0], ['descansillo', 1],            // 13-18 (balcón y cima)
      ['cornisa', 0], ['cornisa_B', 0], ['cornisa', 0], ['cornisa_B', 0], ['peralte_izq', 0],                                       // 19-23 (segunda vuelta)
      ['colgante', 0], ['recto_huecos', 0], ['plataforma_izq', 0], ['vigas', 0], ['colgante_largo', 0],                        // 24-28 (puente largo sobre el río)
      ['rampa', 'baja'], ['abanico_der', 'baja'], ['vigas', 0], ['peralte_der', 0], ['escalera', 'baja'], ['abanico_izq', 'baja'],   // 29-34
      ['escalera', 'baja'], ['peralte_izq', 0], ['rampa', 'baja']] },                                                          // 35-37
  { nombre: 'El final', piezas: [['rampa_curva_izq', 0], ['recto_entero', 0], ['balancin', 0], ['curva_der', 0], ['vigas', 0], ['peralte_izq', 0], ['colgante', 0], ['rampa', 0], ['curva_izq', 0], ['recto_huecos', 0], ['rampa_curva_izq', 'baja'], ['rampa', 'baja']] },
];

// ROCAS DE APOYO: los CONJUNTOS grandes del juego (assets/rocas). Aquí solo se dice dónde van; la página las encaja con su
// geometría real: las de debajo se achatan hasta quedar bajo el tablero y las de al lado se apartan hasta no invadir el paso.
export function rocasDe(circuito, n, nc = 1) {
  const eje = circuito.eje;
  const en = (pieza, f) => {
    const t = circuito.tramos[pieza], sig = circuito.tramos[pieza + 1], fin = sig ? sig.desde : eje.length - 1;
    const i = Math.round(t.desde + (fin - t.desde) * f), a = eje[Math.max(0, i - 1)], b = eje[Math.min(eje.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return { p: eje[i], rx: -(b[2] - a[2]) / l, rz: (b[0] - a[0]) / l };
  };
  const out = [];
  const [ox, oz] = circuito.off || [0, 0];
  const fijo = (x, z, tipo, s, alto, yaw) => out.push({ tipo, modo: 'fijo', x: x + ox, z: z + oz, s, alto, yaw });
  // pieza (0 = primera), avance 0..1, lado (+1 derecha, -1 izquierda, 0 debajo), separación, tipo, escala en planta, alto, giro
  const poner = (pieza, f, lado, sep, tipo, s, alto, yaw) => {
    if (pieza >= n) return;
    const c = en(pieza, f);
    out.push({ tipo, modo: lado ? 'lado' : 'debajo', x: c.p[0] + c.rx * lado * sep, z: c.p[2] + c.rz * lado * sep, s, alto: lado ? alto : c.p[1] - 0.55, yaw, dx: c.rx * lado, dz: c.rz * lado });
  };
  if (nc === 2) {            // LAS ALTURAS: masas de piedra MUY grandes (las del juego), pocas y pegadas al recorrido
    const pared = (pieza, f, lado, sep, ...r) => { const k = out.length; poner(pieza, f, lado, Math.min(sep, 2.5), ...r); if (out.length > k) { out[k].modo = 'pared'; out[k].m = 1.75; } };   // nacen cerca y solo se apartan lo justo
    const cerca = (...a) => { const k = out.length; pared(...a); if (out.length > k) out[k].m = 1.2; };   // casi tocando la madera
    fijo(0, -37.5, 'conj_macizo_B', 0.95, 21, 0.7);           // la gran roca del centro
    fijo(-6, -36, 'conj_torres_A', 0.9, 14, 2.9);
    pared(9, 0.6, 1, 5, 'conj_macizo_A', 0.55, 9, 0.1);       // a los lados de la subida
    pared(11, 0.5, -1, 6, 'conj_torres_B', 0.75, 14, 1.7);
    pared(12, 0.6, 1, 6, 'conj_macizo_C', 0.45, 13, 1.5);
    pared(14, 0.5, 1, 5, 'conj_macizo_A', 0.55, 15, 3.1);     // el balcón: tres masas seguidas a un lado
    pared(16, 0.3, 1, 5, 'conj_macizo_B', 0.6, 17, 0.4);
    pared(17, 0.6, 1, 5, 'conj_macizo_C', 0.45, 15, 3.2);
    pared(18, 0.4, 1, 6, 'conj_torres_A', 0.9, 18, 2.4);      // cima
    // CORNISA: una masa estrecha cada 3 m, cada una arrimada hasta casi tocar: la cara de piedra sigue las curvas del paso
    [[19, 0.22, 'conj_torres_B', 0.5, 15, 0.3], [19, 0.75, 'conj_torres_C', 0.45, 14, 2.2], [20, 0.25, 'conj_torres_A', 0.55, 16, 1.9], [20, 0.75, 'conj_torres_B', 0.45, 13.5, 3.6],
      [21, 0.25, 'conj_torres_C', 0.5, 15.5, 4.1], [21, 0.75, 'conj_torres_A', 0.5, 14, 0.8], [22, 0.25, 'conj_torres_B', 0.55, 16.5, 5.0], [22, 0.75, 'conj_torres_C', 0.5, 14.5, 1.2]]
      .forEach(([p, f, ...r]) => cerca(p, f, -1, 1.5, ...r));
    pared(30, 0.5, -1, 6, 'conj_macizo_A', 0.5, 11, 4.4);      // bajada al otro lado del río
    pared(32, 0.5, -1, 6, 'conj_torres_C', 0.75, 9, 1.8);
    pared(36, 0.5, 1, 6, 'conj_macizo_B', 0.4, 7, 2.6);
    fijo(-21, -11, 'conj_macizo_B', 0.5, 9, 1.2);
    fijo(6, 11, 'conj_torres_B', 0.6, 7, 0.9);
    return out;
  }
  if (nc === 3) {            // LA COLINA: unas pocas masas de piedra por dentro de la vuelta, arrimadas a la madera
    for (const [pieza, f, tipo, s, alto, yaw] of circuito.paredes || []) { const k = out.length; poner(pieza, f, -1, 2.2, tipo, s, alto, yaw); if (out.length > k) { out[k].modo = 'pared'; out[k].m = 1.5; } }
    return out;
  }
  poner(1, 0.5, 0, 0, 'conj_bajo_A', 0.55, 0, 0.4);        // bajo la 1ª plataforma
  poner(2, 0.7, 0, 0, 'conj_bajo_B', 0.42, 0, 1.9);        // bajo la escalera que sube
  poner(3, 0.5, 0, 0, 'conj_mesa', 0.55, 0, 0.2);          // bajo la plataforma alta
  poner(4, 0.3, 0, 0, 'conj_bajo_A', 0.4, 0, 2.7);
  poner(5, 0.5, 0, 0, 'conj_bajo_B', 0.45, 0, 3.4);
  // paredones al lado: mucho más altos que el coche
  poner(0, 0.7, 1, 8, 'conj_macizo_B', 0.42, 5.5, 0.9);
  poner(1, 0.6, -1, 9, 'conj_macizo_A', 0.55, 8.0, 2.2);
  poner(3, 0.5, 1, 10, 'conj_macizo_C', 0.5, 9.5, 0.1);
  poner(3, 0.8, -1, 8, 'conj_torres_A', 0.6, 8.5, 4.0);
  poner(5, 0.7, 1, 8, 'conj_macizo_A', 0.4, 6.0, 5.2);
  return out;
}

// LATIGAZO (ayuda de dificultad, no es física pura): la suspensión blanda se traga los escalones aunque vayas deprisa. Si una rueda se
// comprime de golpe yendo rápido, se le da un empujón hacia arriba y hacia atrás en ESA rueda: el coche brinca, se balancea y se cruza.
// Despacio (marcha 1, por debajo de VMIN) no hace nada.
export const LATIGAZO = { k: 6, vmin: 2.6, umbral: 0.008 };
export function latigazo(car, mem) {
  const v = Math.abs(car.speed), q = car.body.rotation(), p = car.body.translation(), m = car.body.mass();
  const girar = (x, y, z) => { const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
    return [ix * q.w - iw * q.x - iy * q.z + iz * q.y, iy * q.w - iw * q.y - iz * q.x + ix * q.z, iz * q.w - iw * q.z - ix * q.y + iy * q.x]; };
  const f = girar(0, 0, 1), s = Math.sign(car.speed);
  for (let i = 0; i < 4; i++) {
    const l = car.vc.wheelSuspensionLength(i), d = (mem[i] ?? l) - l, toca = car.vc.wheelIsInContact(i), antes = mem['c' + i];
    mem[i] = l; mem['c' + i] = toca;
    if (!toca || !antes || v < LATIGAZO.vmin || d < LATIGAZO.umbral) continue;
    const j = m * LATIGAZO.k * Math.min(d, 0.05) * Math.min(1.2, (v - LATIGAZO.vmin) / 3), w = car.wheelLocal(i), r = girar(w.x, w.y, w.z);
    car.body.applyImpulseAtPoint({ x: -f[0] * j * 0.6 * s, y: j, z: -f[2] * j * 0.6 * s }, { x: p.x + r[0], y: p.y + r[1], z: p.z + r[2] }, true);
  }
}

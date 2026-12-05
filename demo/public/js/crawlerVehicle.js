// Físicas del crawler RC (Rapier DynamicRayCastVehicleController). Sin Three.js: se puede probar por consola.
// Convención: el coche mira hacia +Z local, arriba es +Y, el eje de ruedas es X.

export const SPEC = {
  half: { x: 0.15, y: 0.045, z: 0.27 },   // chasis
  wheelRadius: 0.09,
  radii: [0.09, 0.09, 0.09, 0.09],            // radio de cada rueda (FL, FR, RL, RR)
  modelY: -0.077,                              // altura del centro de las ruedas en reposo respecto al chasis (para colocar el modelo)
  layout: [                                    // colliders del chasis: { hx, hy, hz, x, y, z, mass }
    { hx: 0.15, hy: 0.045, hz: 0.27, x: 0, y: 0.03, z: 0, mass: 0.8 },     // chasis (ligero, arriba)
    { hx: 0.07, hy: 0.03, hz: 0.12, x: 0, y: -0.05, z: 0, mass: 1.2 },     // baterías (pesadas, abajo: centro de gravedad bajo)
    { hx: 0.13, hy: 0.07, hz: 0.12, x: 0, y: 0.14, z: -0.04, mass: 0.05 }, // cabina (ligera)
  ],
  wheelWidth: 0.075,
  wheelX: 0.19,
  wheelZ: 0.2,
  connectY: -0.02,
  rest: 0.12,
  travel: 0.11,
  stiffness: 45,
  compression: 3.2,
  relaxation: 4.2,
  maxSuspForce: 4000,
  frictionSlip: 3.2,
  sideFriction: 4,        // con 1.2 el coche derrapaba y giraba sobre sí mismo (test 26-nov); con 4 el giro es estable
  maxSteer: 0.55,
  overBrake: 2,           // fuerza del freno que impide embalarse cuesta abajo (veces el drag)
  lowBoost: 0,            // refuerzo de par a baja velocidad (arcade): +X % de fuerza cuando va casi parado
  unstuck: null,          // ayuda para salir de un atasco (impulso automático)
  rearSteer: 0.35,        // 4WS: las traseras giran al revés un 35 %
  turbo: { force: 1.6, vmax: 1.35 },
  hop: { dv: 2.2, cooldown: 1.0 }, // salto: sube ~25 cm; solo con 2+ ruedas en el suelo
  skis: null,   // cuñas delante/detrás: probadas el 26-nov, empeoran las rampas (se clavan al cambiar de pendiente) -> desactivadas
  arcade: { name: 'ARCADE', force: 4.0, vmax: 2.5, drag: 4.0 },   // una sola marcha, ajustada para divertir
  gears: [
    { name: 'CORTA', force: 4.0, vmax: 0.9, drag: 5.0 },
    { name: 'LARGA', force: 2.2, vmax: 3.0, drag: 2.5 },
  ],
};

// Mecánicas avanzadas: APAGADAS en la fase arcade (decisión de el autor, 26-nov). Se activarán en el estado final del juego.
//  gears: marcha corta/larga · diffLock: bloqueo de diferenciales (apagado = las 4 ruedas empujan siempre) · handbrake: freno de mano
export const ADVANCED = { gears: true, diffLock: true, handbrake: false };   // 1-dic: diffLock ACTIVO (tecla F; con AYUDAS.clasico se ignora)   // 30-nov: marchas ACTIVAS (corta/reductora y larga) por orden de el autor

// AYUDAS DE CRAWLER (1-dic, el autor: «me gustó todo, quiero verlo; si no funciona volvemos atrás»). `clasico = true` (tecla Y, o ?clasico=1) las apaga todas y deja el comportamiento del 30-nov.
//  modo: 'auto' (4WS solo en marcha 1) | 'delantera' | '4ws' (traseras al revés) | 'crabeo' (traseras en el mismo sentido) · rear4ws / rearCrab: fracción del giro delantero que giran las traseras
//  (el FRENO INTERIOR se probó el 1-dic de tres formas —freno de rueda, par de giro, agarre trasero suelto— y no cambia el radio: lo fija el ángulo de las ruedas; descartado)
//  dirección progresiva (steerProg): el volante sube más despacio al ir deprisa y la curva expo da precisión cerca del centro
export const AYUDAS = { clasico: false, porMarcha: true, modo: 'auto', rear4ws: 0.6, rearCrab: 0.55, steerProg: true, expo: 1.5, subeLento: 2.2, subeRapido: 5.5, bajaRate: 7 };
export const MODOS_DIR = ['auto', 'delantera', '4ws', 'crabeo'];

export const GRAVITY = -12;

// Perfil de vehículo: solo el FJ40 (29-nov, el autor: «quédate solo con el FJ40»; se eliminaron los perfiles del RC pequeño, el camión y el jeep rojo).
// Base numérica (4,3 m, ruedas de 85 cm, ~1.900 kg) de la que se escala el FJ40 con scaled().
const JEEP_PROFILE = {
  half: { x: 0.95, y: 0.25, z: 2.0 },
  wheelRadius: 0.427, radii: [0.427, 0.427, 0.427, 0.427], wheelWidth: 0.31,
  wheelX: 0.83, wheelZ: 1.219, connectY: 0.1, modelY: -0.11,
  lowBoost: 0.9, unstuck: { after: 1.1, up: 2.4, fwd: 2.2, cooldown: 2.5 },
  rest: 0.5, travel: 0.4, stiffness: 16, compression: 1.9, relaxation: 2.5, maxSuspForce: 200000,
  frictionSlip: 3.2, sideFriction: 1, maxSteer: 0.5, rearSteer: 0.2, overBrake: 14,
  turbo: { force: 1.6, vmax: 1.35 }, hop: { dv: 3.0, cooldown: 1.2 },
  arcade: { name: 'ARCADE', force: 3300, vmax: 12, drag: 9 },
  layout: [
    { hx: 0.9, hy: 0.28, hz: 1.95, x: 0, y: 0.5, z: 0, mass: 700, round: 0.22 },        // bastidor y carrocería baja
    { hx: 0.5, hy: 0.2, hz: 0.8, x: 0, y: 0.1, z: 0.3, mass: 1100 - 1000, round: 0.15 },  // motor y transmisión, delante (despeje en rampas); 1-dic: 1000 kg pasan al lastre bajo
    { hx: 0.9, hy: 0.75, hz: 1.1, x: 0, y: 1.1, z: -0.1, mass: 60 },      // cabina
    { hx: 0.9, hy: 0.3, hz: 1.3, x: 0, y: 2.2, z: -0.4, mass: 40 },       // baca con equipaje (pesa atrás)
  ],
  // LASTRE (1-dic, el autor: «el coche se va para atrás / se tumba»): 1000 de los 1100 kg del motor pasan a una masa SIN colisión por debajo del eje (vuelca a ~52° en vez de ~45°, como la batería de un crawler real)
  ballast: { hx: 0.35, hy: 0.06, hz: 0.6, x: 0, y: -0.5, z: 0.12, mass: 1000 },
};
// AJUSTE DE SUSPENSIÓN (1-dic): `droop` = metros de EXTENSIÓN extra (a escala del jeep base 4,3 m) con muelle más blando y el mismo punto de reposo y el mismo tope de compresión
// (rest y travel suben lo mismo, rigidez ÷ (eq+droop)/eq): la rueda baja a buscar el suelo y el chasis no sube más. Banco: test/bump-test.mjs y bump-drive.mjs.
// globalThis.RC_SIN_AJUSTE = true lo desactiva (comparar antes/después).
export const AJUSTE = { droop: 0.07, eq: 0.19 };
// FJ40 (RC CARS\coche_amarillo.glb, 28-nov): el perfil del jeep reducido por f (rueda de 36 cm de radio, ~3,2 m de largo: el autor pidió
// "reducir un poco, no pasarse, prima la diversión"). Longitudes ×f, masas y fuerzas ×f³ (misma aceleración), rigidez ÷f.
function scaled(src, f, over) {
  const p = JSON.parse(JSON.stringify(src)), f2 = f * f, f3 = f2 * f;
  for (const k of ['wheelRadius', 'wheelWidth', 'wheelX', 'wheelZ', 'connectY', 'modelY', 'rest', 'travel']) p[k] *= f;
  p.half = { x: p.half.x * f, y: p.half.y * f, z: p.half.z * f };
  p.radii = p.radii.map((r) => r * f);
  p.layout = p.layout.map((c) => ({ ...c, hx: c.hx * f, hy: c.hy * f, hz: c.hz * f, x: c.x * f, y: c.y * f, z: c.z * f, mass: c.mass * f3, round: c.round ? c.round * f : c.round }));
  if (p.ballast) { const b = p.ballast; p.ballast = { hx: b.hx * f, hy: b.hy * f, hz: b.hz * f, x: b.x * f, y: b.y * f, z: b.z * f, mass: b.mass * f3 }; }
  p.stiffness /= f; p.maxSuspForce *= f3;   // la rigidez de Rapier es por unidad de masa: el hundimiento en reposo = g/(4k), así que ÷f lo reduce ×f
  p.arcade = { ...p.arcade, force: p.arcade.force * f3, drag: p.arcade.drag * f3 };
  p.unstuck = { ...p.unstuck, up: p.unstuck.up * f, fwd: p.unstuck.fwd * f };
  return Object.assign(p, over);
}
// k = metros por unidad del GLB (el coche mide 450 unidades de largo: k 0,0072 = 3,2 m; ?tam=4.5 = 4,5 m). Rueda de 50,6 u, vía ±83 u, semibatalla 121,85 u.
// 28-nov: suspensión más dura y de recorrido corto (hundimiento ~9 cm, recorrido 22 cm): la rueda no debe subir más que la holgura del paso de rueda (ver LIFT en fj40-model.js) ni bajar tanto que el eje se vea colgando de los brazos del chasis
export const GEAR_CORTA_FUERZA = 2.4, GEAR_CORTA_VMAX = 2.2;   // reductora: ×2,4 de fuerza y 3 m/s (≈ 11 km/h) de máximo (30-nov: antes 4,2, el autor la quiere más lenta)
function fj40Base(k = 0.0072) { const f = (50.6 * k) / 0.427; const f3 = f * f * f; return scaled(JEEP_PROFILE, f, {
  // 29-nov (el autor: «que no ande tanto solo al soltar el gas y que frene antes»): arrastre al soltar 5,6 -> 12 (de 30 m a 15 m desde 13 m/s); freno de pedal (pedir lo contrario a la marcha) con freno de ruedas 18 + ayuda de chasis 5 m/s²: para en ~1,1 s desde 13 m/s sin volcar (testcoast-brake.mjs). overBrake se reduce para que el freno cuesta abajo siga igual (drag·overBrake ≈ 78).
  rearSteer: 0,   // 29-nov (el autor): sin dirección en las ruedas traseras (antes 0,2: giraban al revés unos 3° despacio)
  overBrake: 6.5, arcade: { name: 'ARCADE', force: JEEP_PROFILE.arcade.force * f3, vmax: JEEP_PROFILE.arcade.vmax, drag: 12, brake: 18, brakeAssist: 5 },
  // MARCHAS (30-nov, el autor): 0 = CORTA / reductora (terreno escarpado: subidas pronunciadas y zonas rocosas; más empuje y poca velocidad), 1 = LARGA (la de siempre)
  gears: [
    { name: 'CORTA', force: JEEP_PROFILE.arcade.force * f3 * GEAR_CORTA_FUERZA, vmax: GEAR_CORTA_VMAX, drag: 14, brake: 9, brakeAssist: 1.5, fino: { sube: 0.7, baja: 3 } },
    { name: 'LARGA', force: JEEP_PROFILE.arcade.force * f3, vmax: JEEP_PROFILE.arcade.vmax, drag: 12, brake: 18, brakeAssist: 5 },
  ], wheelX: 83 * k, wheelZ: 121.85 * k, modelY: -0.195 * (k / 0.0072), travel: 0.356 * f, stiffness: (JEEP_PROFILE.stiffness / f) * 1.06,   // 30-nov (el autor: suspensión más blanda, sin que las ruedas se metan en la carrocería): muelle 1,7 -> 1,06 (hundimiento ~16 cm en vez de ~10), recorrido de compresión 12 -> 15 cm y carrocería 3 cm más alta (fj40-model.js LIFT); modelY se corre lo que se hunde más
   compression: JEEP_PROFILE.compression * 1.3, relaxation: JEEP_PROFILE.relaxation * 1.3 }); }
export function fj40Profile(k = 0.0072) {
  const p = fj40Base(k), f = (50.6 * k) / 0.427, f3 = f * f * f;
  if (globalThis.RC_SIN_AJUSTE) { p.layout[1].mass += 1000 * f3; delete p.ballast; return p; }   // antes del 1-dic
  const d = AJUSTE.droop * f, eq = AJUSTE.eq * f;
  p.rest += d; p.travel += d; p.stiffness *= eq / (eq + d);
  return p;
}
export const PROFILES = { fj40: fj40Profile() };
export function setProfile(name, opts = {}) {
  const p = JSON.parse(JSON.stringify(name === 'fj40' ? fj40Profile(opts.k) : PROFILES[name]));
  Object.assign(SPEC, p);
  SPEC.profile = name;
} // un pelín más que 9.8 para que no flote como un juguete

export function createCrawler(RAPIER, world, x, y, z, yaw) {
  const S = SPEC;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setLinearDamping(0.05)
      .setAngularDamping(0.8)
      .setCanSleep(false)
  );
  // chasis (ligero, arriba), baterías (pesadas, abajo: centro de gravedad bajo) y cabina (ligera)
  for (const c of S.layout) {
    const r = c.round || 0;   // borde redondeado: el chasis resbala por encima de los obstáculos en vez de engancharse
    const desc = r > 0 ? RAPIER.ColliderDesc.roundCuboid(c.hx - r, c.hy - r, c.hz - r, r) : RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz);
    world.createCollider(desc.setTranslation(c.x, c.y, c.z).setMass(c.mass).setFriction(r > 0 ? 0.15 : 0.5).setRestitution(0), body);
  }

  // LASTRE (1-dic): masa sin colisión (sensor) para bajar el centro de gravedad sin alargar el chasis; como la batería de un crawler real, pegada al eje
  if (S.ballast) { const b = S.ballast; world.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setSensor(true).setMass(b.mass), body); }

  // esquís (cuñas con casi nada de fricción) delante y detrás: el morro "trepa" por las rocas en vez de chocar
  for (const sgn of S.skis ? [1, -1] : []) {
    const ky = S.skis.y, kz = S.skis.z;
    const pts = new Float32Array([
      -0.14, ky, kz * sgn, 0.14, ky, kz * sgn,
      -0.14, ky, 0.27 * sgn, 0.14, ky, 0.27 * sgn,
      -0.14, 0.02, 0.27 * sgn, 0.14, 0.02, 0.27 * sgn,
    ]);
    const hull = RAPIER.ColliderDesc.convexHull(pts);
    if (hull) world.createCollider(hull.setMass(0.02).setFriction(0.05).setRestitution(0), body);
  }

  const vc = world.createVehicleController(body);
  const pos = [
    [S.wheelX, S.connectY, S.wheelZ],    // 0 delantera izquierda (visto desde detrás, -x queda a la derecha)
    [-S.wheelX, S.connectY, S.wheelZ],   // 1 delantera derecha
    [S.wheelX, S.connectY, -S.wheelZ],   // 2 trasera izquierda
    [-S.wheelX, S.connectY, -S.wheelZ],  // 3 trasera derecha
  ];
  pos.forEach((p, i) => {
    vc.addWheel({ x: p[0], y: p[1], z: p[2] }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, S.rest, S.radii[i]);
    vc.setWheelMaxSuspensionTravel(i, S.travel * (i >= 2 ? 0.927 : 1));   // el eje trasero reposa menos comprimido: menos recorrido para que no toque el arco
    vc.setWheelSuspensionStiffness(i, S.stiffness);
    vc.setWheelSuspensionCompression(i, S.compression);
    vc.setWheelSuspensionRelaxation(i, S.relaxation);
    vc.setWheelMaxSuspensionForce(i, S.maxSuspForce);
    vc.setWheelFrictionSlip(i, S.frictionSlip);
    vc.setWheelSideFrictionStiffness(i, S.sideFriction);
  });

  const car = {
    body, vc, steer: 0, gear: 1, diffLock: true,
    submersion: 0, speed: 0, hopCd: 0, turbo: false, rear: SPEC.rearSteer,
    telemetry: {},
  };

  car.setGear = (g) => { car.gear = g; };

  // APOYO REDONDO (5-dic, el autor: las ruedas se metían en la madera). Rapier apoya cada rueda con UN rayo bajo el eje: los troncos y
  // cantos de delante, detrás o a los lados la atravesaban. Antes de cada paso se mira lo que hay en toda la huella y se agranda el
  // radio de apoyo lo justo para que el círculo de la rueda descanse encima. Solo si car.apoyoRedondo; car.radios = radios de las ruedas puestas.
  const rayoRueda = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), apoyo = [0, 0, 0, 0];
  const A_LO_LARGO = [-0.88, -0.65, -0.35, 0.35, 0.65, 0.88], A_LO_ANCHO = [-0.36, 0, 0.36];
  function apoyar(dt) {
    const q = body.rotation(), t = body.translation(), D = rotate(q, { x: 0, y: -1, z: 0 });
    if (D.y > -0.55) return;                                                     // volcado: nada que apoyar
    for (let i = 0; i < 4; i++) {
      const R = car.radios?.[i] ?? S.radii[i], lp = car.wheelLocal(i), w = rotate(q, lp), a = i < 2 ? car.steer : -car.steer * car.rear;
      const F = rotate(q, { x: Math.sin(a), y: 0, z: Math.cos(a) }), E = rotate(q, { x: Math.cos(a), y: 0, z: -Math.sin(a) });
      const mirar = (largo, ancho) => {      // distancia desde la altura del eje hasta lo que hay debajo de ese punto de la rueda
        const o = rayoRueda.origin, d = rayoRueda.dir;
        o.x = t.x + w.x + F.x * largo + E.x * ancho; o.y = t.y + w.y + F.y * largo + E.y * ancho; o.z = t.z + w.z + F.z * largo + E.z * ancho;
        d.x = D.x; d.y = D.y; d.z = D.z;
        const h = world.castRay(rayoRueda, R * 3, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, body);
        return h ? h.timeOfImpact ?? h.toi : R * 3;
      };
      const centro = mirar(0, 0);
      let r = R;
      for (const l of A_LO_LARGO) for (const e of A_LO_ANCHO) {
        const d = mirar(l * R, e * R);
        if (d > R * 0.3) r = Math.max(r, R * Math.sqrt(1 - l * l) + centro - d);   // lo que sube más que eso es una pared: no se trepa
      }
      r = Math.min(r, R * 1.9);
      apoyo[i] = Math.max(R, Math.min(apoyo[i] || R, R * 1.9));
      apoyo[i] += Math.max(-2.5 * dt, Math.min(2.5 * dt, r - apoyo[i]));          // sin saltos
      vc.setWheelRadius(i, apoyo[i]);
    }
  }

  // ESTABILIZADOR (5-dic, el autor; solo si car.cuestas). Qué hace:
  //  · a velocidad, frena el balanceo y, pasados ~17° de lado, empuja a enderezar (en la larga volcaba con facilidad)
  //  · en la reductora cuesta arriba, no deja que el morro se levante (volcaba hacia atrás hacia los 40° en roca)
  function sujetar(dt, speed, empina) {
    const q = body.rotation(), F = rotate(q, { x: 0, y: 0, z: 1 }), L = rotate(q, { x: 1, y: 0, z: 0 }), U = rotate(q, { x: 0, y: 1, z: 0 });
    if (U.y < 0.35) return;                                                       // ya está volcando del todo
    const w = body.angvel(), n = { x: w.x, y: w.y, z: w.z };
    const sumar = (e, v) => { n.x += e.x * v; n.y += e.y * v; n.z += e.z * v; };
    const prisa = Math.max(0, Math.min(1, (Math.abs(speed) - 2) / 5));
    if (prisa > 0) {      // cabeceo: que un bache o una cresta no lo ponga de morro ni de espaldas (también en el aire)
      const cabeceo = w.x * L.x + w.y * L.y + w.z * L.z;
      sumar(L, -cabeceo * Math.min(1, 5 * dt * prisa));
      const sobraC = Math.abs(F.y) - 0.5;
      if (sobraC > 0) sumar(L, Math.sign(F.y) * sobraC * 18 * dt * prisa);          // girar sobre +x en positivo baja el morro
    }
    if (prisa > 0) {
      const balanceo = w.x * F.x + w.y * F.y + w.z * F.z, lado = L.y;            // girar sobre el morro en positivo sube el lado +x
      sumar(F, -balanceo * Math.min(1, 14 * dt * prisa));
      const sobra = Math.abs(lado) - 0.22;
      if (sobra > 0) sumar(F, -Math.sign(lado) * sobra * 40 * dt * prisa);
    }
    if (car.gear === 0 && empina > 0.3 && (car.telemetry.contacts || 0) >= 1) {
      const sg = F.y > 0 ? 1 : -1;                                                // qué extremo apunta arriba
      const levanta = -(w.x * L.x + w.y * L.y + w.z * L.z) * sg;                  // cuánto está subiendo ese extremo
      if (levanta > 0) sumar(L, levanta * sg * Math.min(1, 14 * dt));
      const arriba = sg > 0 ? [0, 1] : [2, 3];
      if (!vc.wheelIsInContact(arriba[0]) && !vc.wheelIsInContact(arriba[1])) sumar(L, sg * 6 * dt);   // ruedas de arriba al aire: a bajarlas
    }
    body.setAngvel(n, true);
  }

  // input: { throttle -1..1, steer -1..1, handbrake bool }
  car.update = function (input, dt, waterLevel) {
    const g = ADVANCED.gears ? S.gears[car.gear] : S.arcade;
    const fwd = rotate(body.rotation(), { x: 0, y: 0, z: 1 });
    const lv = body.linvel();
    const speed = lv.x * fwd.x + lv.y * fwd.y + lv.z * fwd.z;
    car.speed = speed;

    // --- dirección (más cerrada a poca velocidad) ---
    const turbo = !!input.turbo;
    car.turbo = turbo;
    const vmax = g.vmax * (turbo ? S.turbo.vmax : 1) * (car.velSup ?? 1);   // velSup: tope por superficie (barro, nieve), del paso anterior
    car.hopCd = Math.max(0, car.hopCd - dt);
    const frac = Math.min(1, Math.abs(speed) / vmax);
    // 1-dic (el autor): marcha 1 = ayudas de crawler (4WS, dirección progresiva, diferenciales bloqueados); marcha 2 = modo clásico. AYUDAS.clasico las apaga en las dos
    const AY = AYUDAS, cl = AY.clasico || (AY.porMarcha && ADVANCED.gears && car.gear === 1), nuevo = !cl; car.clasicoAhora = cl;
    // 1-dic: el recorte del giro depende de la velocidad REAL (relativa a la marcha larga), no de la fracción de la marcha actual: en la reductora (2,2 m/s) el volante quedaba siempre al 30 % y el radio era de 5,9 m
    const fracD = nuevo ? Math.min(1, Math.abs(speed) / (ADVANCED.gears ? S.gears[S.gears.length - 1].vmax : vmax)) : frac;
    const maxA = S.maxSteer * (1 - 0.7 * fracD);          // a más velocidad, menos giro (evita trompos y vuelcos)
    // modo de dirección: las traseras giran car.rear veces el delantero, AL REVÉS si es positivo (4WS), en el mismo sentido si es negativo (crabeo)
    const modo = AY.modo === 'auto' ? (car.gear === 0 && ADVANCED.gears ? '4ws' : 'delantera') : AY.modo;
    car.modoDir = nuevo ? modo : 'delantera';
    let rearT;
    if (!nuevo || modo === 'delantera') rearT = S.rearSteer * (1 - 0.8 * frac);
    else if (modo === '4ws') rearT = AY.rear4ws * (1 - 0.6 * fracD);
    else rearT = -AY.rearCrab * (1 - 0.5 * fracD);
    car.rear += (rearT - car.rear) * Math.min(1, dt * 6);   // 1-dic: suave (0,2 s) al cambiar de marcha o de modo
    // entrada de dirección: con la ayuda, el volante sube más despacio al ir deprisa (rápido al ir despacio) y la curva expo da precisión cerca del centro
    let sIn = input.steer;
    if (nuevo && AY.steerProg) {
      const subida = AY.subeLento + (AY.subeRapido - AY.subeLento) * (1 - fracD), tgt = Math.sign(sIn) * Math.pow(Math.abs(sIn), 1);
      const r = (Math.abs(tgt) > Math.abs(car.sIn || 0) ? subida : AY.bajaRate) * dt;
      car.sIn = (car.sIn || 0) + Math.max(-r, Math.min(r, tgt - (car.sIn || 0)));
      sIn = Math.sign(car.sIn) * Math.pow(Math.abs(car.sIn), AY.expo);
    } else car.sIn = sIn;
    car.steerCmd = sIn;
    const target = -sIn * maxA;   // input +1 = derecha; Rapier: ángulo positivo = izquierda
    const rate = 5 * dt;
    car.steer += Math.max(-rate, Math.min(rate, target - car.steer));
    vc.setWheelSteering(0, car.steer);
    vc.setWheelSteering(1, car.steer);
    vc.setWheelSteering(2, -car.steer * car.rear);
    vc.setWheelSteering(3, -car.steer * car.rear);

    // --- agua: flotabilidad, arrastre y menos agarre ---
    // ayuda de aparcamiento (trampa arcade): sin gas, casi parado y apoyado en 3+ ruedas, un amortiguamiento
    // fuerte evita que el coche resbale hacia atrás en pendientes muy empinadas (el freno solo aguanta ~32°)
    const parked = Math.abs(input.throttle) < 0.02 && (car.telemetry.contacts || 0) >= 3 && Math.abs(speed) < 0.5
      && Math.abs(lv.y) < 0.3 && car.hopCd < S.hop.cooldown - 0.6; // no durante un salto
    const water = applyWater(car, dt, waterLevel, parked);
    car.submersion = water;
    const grip = 1 - 0.5 * water;
    // nadando (casi sin ruedas en el suelo): las ruedas "remean" un poco
    if (water > 0.3) {
      const k = Math.max(0, 1 - (car.telemetry.contacts || 0) / 3);
      if (k > 0) {
        body.applyImpulse({ x: fwd.x * input.throttle * 2.5 * k * dt, y: 0, z: fwd.z * input.throttle * 2.5 * k * dt }, true);
        body.applyTorqueImpulse({ x: 0, y: -input.steer * 0.05 * k * dt, z: 0 }, true);
      }
    }

    // --- motor y frenos ---
    // MARCHA 1 TÉCNICA (30-nov, el autor: más sutil para puentes y rocas): el gas y el freno se "dosifican" — cuanto más rato se mantiene el botón, más sube (0 -> 100% en ~1,4 s);
    // un toque corto da un empujoncito; al soltar baja deprisa pero suave; el freno es proporcional (no clava el coche)
    let th = input.throttle;
    if (g.fino) {
      const tgt = th, cur = car.thS || 0, up = Math.sign(tgt) === Math.sign(cur) && Math.abs(tgt) > Math.abs(cur);
      const rate = (up ? g.fino.sube : g.fino.baja) * dt;
      car.thS = cur + Math.max(-rate, Math.min(rate, tgt - cur));
      th = Math.abs(car.thS) < 0.02 && Math.abs(tgt) < 0.02 ? 0 : car.thS;
    } else car.thS = input.throttle;
    if (car.freno && car.gear === 0 && !input.sinFreno && Math.abs(input.throttle) < 0.02) th = car.thS = 0;   // con freno bloqueado, al soltar el motor corta en el acto
    let force = 0, brake = 0;
    const frenando = g.brake !== undefined && Math.abs(th) > 0.02 && speed * th < -0.6 && !(car.gear === 0 && th > 0 && speed > -2.2);   // pedir lo contrario a la marcha: FRENO de verdad (29-nov), el motor no empuja hacia atrás hasta casi parar
    if (frenando) {
      brake = g.fino ? g.brake * Math.min(1, Math.abs(th)) : g.brake;
      // el agarre de las ruedas limita el freno a ~0,65 g: ayuda arcade que frena el chasis entero (sin cabeceo) para frenar antes
      if (g.brakeAssist && (car.telemetry.contacts || 0) >= 2) { const sg = Math.sign(speed), m0 = body.mass(); body.applyImpulse({ x: -sg * fwd.x * m0 * g.brakeAssist * dt, y: 0, z: -sg * fwd.z * m0 * g.brakeAssist * dt }, true); }
    } else if (Math.abs(th) > 0.02) {
      const same = speed * th > 0;
      const lim = same ? Math.max(0, 1 - Math.pow(Math.abs(speed) / vmax, 4)) : 1;
      const boost = 1 + S.lowBoost * (1 - Math.min(1, Math.abs(speed) / 3));   // más par a baja velocidad: sale de baches y sube cuestas
      force = th * g.force * (turbo ? S.turbo.force : 1) * lim * boost;
    } else {
      brake = g.drag;                  // DRAG BRAKE: el variador frena solo al soltar el gas
    }
    // cuesta abajo, aunque se acelere, no se pasa de la velocidad máxima (un crawler no se embala)
    // 30-nov (el autor: pasar de la 2 a la 1 a toda velocidad volcaba el coche): el exceso de velocidad se frena sobre todo con una deceleración del chasis entero (sin cabeceo) y el freno de ruedas se limita al de pedal
    if (Math.abs(speed) > vmax * 1.15) {
      const exc = Math.min(2, Math.abs(speed) / vmax - 1.1);
      brake = Math.max(brake, Math.min(g.brake || 18, g.drag * S.overBrake * exc));
      if ((car.telemetry.contacts || 0) >= 2) { const sg = Math.sign(speed), m0 = body.mass(), a = 3.5 * exc; body.applyImpulse({ x: -sg * fwd.x * m0 * a * dt, y: 0, z: -sg * fwd.z * m0 * a * dt }, true); }
    }
    // CUESTAS (5-dic, el autor; solo si car.cuestas): la LARGA pierde fuerza a partir de ~30° y por encima de ~43° apenas empuja; lo empinado es de la reductora
    const empina = car.cuestas ? fwd.y * Math.sign(force) : 0;                  // seno de la cuesta que está subiendo
    if (car.cuestas && car.gear === 1) force *= 1 - 0.85 * Math.max(0, Math.min(1, (empina - 0.5) / 0.18));
    const loads = [0, 1, 2, 3].map((i) => vc.wheelSuspensionForce(i) || 0);
    const f = [force, force, force, force];
    if (ADVANCED.diffLock && !car.diffLock && !car.clasicoAhora) {
      // diferencial abierto: cada eje solo puede dar la fuerza que aguanta su rueda con menos peso
      for (const [a, b] of [[0, 1], [2, 3]]) {
        const cap = Math.min(loads[a], loads[b]) * 0.9;
        f[a] = Math.sign(force) * Math.min(Math.abs(force), cap);
        f[b] = f[a];
      }
    }
    // SUPERFICIE bajo cada rueda (30-nov, estaciones): agarre, resistencia a rodar y agarre lateral cambian con el suelo (barro, hierba, camino, roca, nieve, hielo)
    const q0 = body.rotation(), p0 = body.translation(), surf = car.surfaceAt;
    car.surfaces = car.surfaces || [null, null, null, null];
    let velSum = 0;
    for (let i = 0; i < 4; i++) {
      vc.setWheelEngineForce(i, f[i]);
      let br = brake, sg = 1, sl = 1;
      if (surf) {
        const wp = rotate(q0, { x: pos[i][0], y: 0, z: pos[i][2] }), sf = surf(p0.x + wp.x, p0.z + wp.z);
        sg = sf.grip; sl = sf.lat; br += sf.rod * (Math.abs(th) > 0.02 ? 0.5 : 1);   // con el gas puesto el motor la vence en parte
        car.surfaces[i] = sf.tipo;
        velSum += sf.vel;
      }
      if (ADVANCED.handbrake && input.handbrake && i >= 2) br = 10;
      vc.setWheelBrake(i, br);
      vc.setWheelFrictionSlip(i, S.frictionSlip * grip * sg * (car.cuestas && car.gear === 0 && empina > 0.35 ? 1.2 : 1));
      vc.setWheelSideFrictionStiffness(i, S.sideFriction * sl);
    }
    if (surf) car.velSup = (car.velSup ?? 1) + (velSum / 4 - (car.velSup ?? 1)) * Math.min(1, dt * 3);   // cambio suave al pasar de una superficie a otra

    if (car.apoyoRedondo) apoyar(dt);
    vc.updateVehicle(dt);
    if (car.cuestas && water < 0.3) sujetar(dt, speed, empina);

    // FRENO BLOQUEADO en reductora (5-dic, el autor; solo si car.freno): sin gas el coche no se va ni por inercia ni por la cuesta
    if (car.freno && car.gear === 0 && !input.sinFreno && water < 0.3 && (car.telemetry.contacts || 0) >= 2 && (car.telemetry.upY ?? 1) > 0.55) {
      const v = body.linvel(), t = body.translation();
      if (Math.abs(input.throttle) < 0.02) {
        const h = Math.hypot(v.x, v.z);
        if (car.ancla && Math.hypot(car.ancla.x - t.x, car.ancla.z - t.z) > 0.5) car.ancla = null;      // lo han movido de un golpe: se suelta
        if (!car.ancla && h < 0.25) car.ancla = { x: t.x, z: t.z };
        const k = Math.max(0, h - 7 * dt) / (h || 1);                                                   // con inercia: frena en seco pero sin cabecear
        const vx = car.ancla ? (car.ancla.x - t.x) * 6 : v.x * k, vz = car.ancla ? (car.ancla.z - t.z) * 6 : v.z * k;
        body.setLinvel({ x: vx, y: v.y, z: vz }, true);
        const w = body.angvel(); body.setAngvel({ x: w.x, y: w.y * Math.max(0, 1 - 10 * dt), z: w.z }, true);
      } else {
        car.ancla = null;
        const sg = Math.sign(input.throttle), contra = -(v.x * fwd.x + v.y * fwd.y + v.z * fwd.z) * sg;  // al arrancar en cuesta no recula
        if (contra > 0.05) { const d = Math.min(contra, 9 * dt) * sg; body.setLinvel({ x: v.x + fwd.x * d, y: v.y + fwd.y * d, z: v.z + fwd.z * d }, true); }
      }
    } else car.ancla = null;

    // ayuda anti-atasco (arcade): si pisas el gas y no avanza, el coche da un pequeño salto hacia delante
    car.assist = false;
    car.stuckCd = Math.max(0, (car.stuckCd || 0) - dt);
    const asistente = S.unstuck && car.gear !== 0 && !(car.cuestas && Math.abs(fwd.y) > 0.4);   // en cuesta fuerte tampoco: subía a saltitos   // 30-nov: en la marcha 1 (reductora, crawler) no hay salto automático: sobre rocas y escalones desestabilizaba el coche
    if (asistente && Math.abs(th) > 0.5 && Math.abs(speed) < 0.35 && (car.telemetry.upY ?? 1) > 0.5) car.stuckT = (car.stuckT || 0) + dt; else car.stuckT = 0;
    if (asistente && car.stuckT > S.unstuck.after && car.stuckCd <= 0) {
      const m = body.mass(), dirF = Math.sign(th);
      body.applyImpulse({ x: fwd.x * dirF * m * S.unstuck.fwd, y: m * S.unstuck.up, z: fwd.z * dirF * m * S.unstuck.fwd }, true);
      car.stuckT = 0; car.stuckCd = S.unstuck.cooldown; car.assist = true;
    }

    // telemetría
    let contacts = 0;
    for (let i = 0; i < 4; i++) if (vc.wheelIsInContact(i)) contacts++;
    const q = body.rotation();
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    car.telemetry = { contacts, upY, loads };
  };

  // salto arcade: para salir de entre dos rocas o saltar un charco. Con espera para no encadenarlo.
  car.hop = function () {
    if (car.hopCd > 0 || (car.telemetry.contacts || 0) < 2 || (car.telemetry.upY ?? 1) < 0.3) return false;
    car.hopCd = S.hop.cooldown;
    body.applyImpulse({ x: 0, y: body.mass() * S.hop.dv, z: 0 }, true);
    return true;
  };

  // ángulo de dirección de cada rueda (las traseras giran al revés)
  car.wheelSteer = (i) => (i < 2 ? car.steer : -car.steer * car.rear);

  car.reset = function (nx, ny, nz, nyaw) {
    body.setTranslation({ x: nx, y: ny, z: nz }, true);
    body.setRotation({ x: 0, y: Math.sin(nyaw / 2), z: 0, w: Math.cos(nyaw / 2) }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    car.steer = 0; car.ancla = null;
  };

  // posición local (en el chasis) del centro de cada rueda, para dibujarlas
  car.wheelLocal = function (i) {
    const p = pos[i];
    return { x: p[0], y: p[1] - (vc.wheelSuspensionLength(i) ?? S.rest), z: p[2] };
  };

  return car;
}

// Rota un vector por un cuaternión (igual que three.js applyQuaternion)
function rotate(q, v) {
  const ix = q.w * v.x + q.y * v.z - q.z * v.y;
  const iy = q.w * v.y + q.z * v.x - q.x * v.z;
  const iz = q.w * v.z + q.x * v.y - q.y * v.x;
  const iw = -q.x * v.x - q.y * v.y - q.z * v.z;
  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  };
}

// Empuje del agua: ruedas de espuma (flotan mucho) y chasis. Devuelve la inmersión media 0..1.
function applyWater(car, dt, waterLevel, parked = false) {
  const { body, vc } = car;
  const S = SPEC;
  const t = body.translation();
  const q = body.rotation();
  const rot = (v) => rotate(q, v);
  const rho = 1000, g = -GRAVITY;
  const wheelVol = Math.PI * S.wheelRadius * S.wheelRadius * S.wheelWidth * 0.15; // ruedas de goma casi huecas (el empuje usa el radio medio)
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const lp = car.wheelLocal(i);
    const w = rot(lp);
    const wx = t.x + w.x, wy = t.y + w.y, wz = t.z + w.z;
    const s = Math.max(0, Math.min(1, (waterLevel - (wy - S.radii[i])) / (2 * S.radii[i])));
    if (s > 0) {
      body.applyImpulseAtPoint({ x: 0, y: rho * g * wheelVol * s * dt, z: 0 }, { x: wx, y: wy, z: wz }, true);
      total += s;
    }
  }
  // chasis: cuatro esquinas bajas
  const bodyVol = (S.half.x * 2) * (S.half.y * 2) * (S.half.z * 2) * 1.0;
  for (const [cx, cz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const w = rot({ x: cx * S.half.x, y: -0.015, z: cz * S.half.z });
    const py = t.y + w.y;
    const s = Math.max(0, Math.min(1, (waterLevel - py) / 0.1));
    if (s > 0) {
      body.applyImpulseAtPoint({ x: 0, y: rho * g * (bodyVol / 4) * s * dt, z: 0 }, { x: t.x + w.x, y: py, z: t.z + w.z }, true);
      total += s * 0.5;
    }
  }
  const m = Math.min(1, total / 4);
  body.setLinearDamping(0.05 + 3.5 * m + (parked ? 30 : 0));
  body.setAngularDamping(0.8 + 3.0 * m);
  return m;
}

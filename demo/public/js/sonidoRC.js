// Sonido de coche RC (1-dic): motor eléctrico (zumbido grave + chillido agudo que sube con la velocidad), servo de dirección (zumbido corto cuando se mueve el volante)
// y un leve rumor de ruedas/engranajes. Todo sintetizado con WebAudio (sin archivos). El audio solo arranca tras el primer toque/tecla (norma de los navegadores).
// API: const s = crearSonido(); s.update(car, dt, input) cada fotograma; s.alternarMudo() (tecla M).
export function crearSonido({ volumen = 0.5, alIniciar = null, coche = 1 } = {}) {
  let ctx = null, master = null, motor, motorG, whine, whineG, servoG, servoOsc, servoNoiseG, tono = 0, mudo = false, prevSteer = 0, servoV = 0, rpm = 0, listo = false, patinaG, patinaF, motorAlto, ruidoBuf;
  const MUDO_KEY = 'rc_sonido_mudo';
  try { mudo = localStorage.getItem(MUDO_KEY) === '1'; } catch (_) {}
  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = mudo ? 0 : volumen * 0.5;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    const bus = ctx.createGain(); bus.gain.value = coche; bus.connect(master);      // lo que suena continuamente del coche
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7; lp.connect(bus);
    motor = ctx.createOscillator(); motor.type = 'sawtooth'; motorG = ctx.createGain(); motorG.gain.value = 0; motor.connect(motorG); motorG.connect(lp); motor.start();
    // el chillido del motor eléctrico: dos senos desafinados (batido) para que suene a escobillas
    whine = ctx.createOscillator(); whine.type = 'triangle'; whineG = ctx.createGain(); whineG.gain.value = 0; whine.connect(whineG); whineG.connect(bus); whine.start();
    // servo de dirección: cuadrada aguda filtrada + ruido
    servoOsc = ctx.createOscillator(); servoOsc.type = 'square'; servoOsc.frequency.value = 520; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3;
    servoG = ctx.createGain(); servoG.gain.value = 0; servoOsc.connect(bp); bp.connect(servoG); servoG.connect(bus); servoOsc.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ruido = ctx.createBufferSource(); ruido.buffer = buf; ruidoBuf = buf; ruido.loop = true; const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2400; bp2.Q.value = 1.2;
    servoNoiseG = ctx.createGain(); servoNoiseG.gain.value = 0; ruido.connect(bp2); bp2.connect(servoNoiseG); servoNoiseG.connect(bus); ruido.start();
    // rueda patinando (5-dic): el mismo ruido, grave y a golpes, como tierra y chinas saliendo despedidas
    patinaF = ctx.createBiquadFilter(); patinaF.type = 'bandpass'; patinaF.frequency.value = 750; patinaF.Q.value = 0.8;
    patinaG = ctx.createGain(); patinaG.gain.value = 0; ruido.connect(patinaF); patinaF.connect(patinaG); patinaG.connect(bus);
    motorAlto = ctx.createGain(); motorAlto.gain.value = 0; motor.connect(motorAlto); motorAlto.connect(bus);      // el motor forzado se oye más áspero (sin el filtro)
    listo = true;
    alIniciar?.(ctx, master);      // sonidos de ambiente del que lo use
  }
  const arrancar = () => { iniciar(); };
  addEventListener('pointerdown', arrancar); addEventListener('keydown', arrancar);
  // 12-dic: en marcha larga y a mucha velocidad suena como si metiera otra marcha (solo sonido; el coche corre igual)
  const SUBE = 8, BAJA = 6.3; let alta = false, tCambio = 0;
  function clac(t) { soplo(t, 'bandpass', 2100, 900, 3, 0.06, 0.55); tonoCorto(t, 'square', 190, 80, 0.07, 0.22); }
  function update(car, dt, input, atasco = 0) {
    if (!listo || !car || dt <= 0) return;
    const t = ctx.currentTime, th = Math.abs(input?.throttle || 0), v = Math.abs(car.speed || 0), corta = car.gear === 0;
    // régimen del motor 0..1: en la reductora el motor gira más rápido para la misma velocidad
    const antes = alta, vd = car.speed || 0; alta = !corta && (alta ? vd > BAJA : vd > SUBE);
    if (alta !== antes && !mudo) { tCambio = 0.13; if (!corta) clac(t + 0.01); }
    tCambio = Math.max(0, tCambio - dt);
    const objetivo = Math.min(1, (corta ? (v / 2.6) * 0.85 : alta ? 0.3 + Math.max(0, v - SUBE) * 0.11 : (v / 8.4) * 0.85) + th * 0.2);
    rpm += (objetivo - rpm) * Math.min(1, dt * (tCambio > 0 ? 22 : 6));
    const hueco = tCambio > 0.05 ? 0.3 : 1;      // el instante del cambio: el motor se descarga
    // forzando: el motor sube de vueltas con la rueda libre y «tose» al agarrar y soltar
    const tose = atasco * (Math.sin(t * 69) * 0.6 + Math.sin(t * 29) * 0.4);
    motor.frequency.setTargetAtTime(48 + rpm * 190 + atasco * 95 + tose * 16, t, 0.03);
    motorG.gain.setTargetAtTime((0.05 + 0.12 * th + 0.05 * rpm + atasco * (0.09 + 0.04 * tose)) * hueco, t, tCambio > 0 ? 0.015 : 0.05);
    motorAlto.gain.setTargetAtTime(atasco * 0.035, t, 0.06);
    const china = Math.random() < 0.12 ? 1.1 : 0;      // golpecitos de piedra
    patinaG.gain.setTargetAtTime(atasco * (0.09 + Math.random() * 0.12 + china * 0.18), t, 0.012);
    patinaF.frequency.setTargetAtTime(china ? 1900 : 520 + Math.random() * 520, t, 0.01);
    whine.frequency.setTargetAtTime(380 + rpm * 2600 + th * 150 + atasco * 1100, t, 0.05);
    whineG.gain.setTargetAtTime((0.006 + 0.03 * rpm + 0.012 * th + 0.022 * atasco) * hueco, t, tCambio > 0 ? 0.015 : 0.08);
    // servo: suena mientras el volante se mueve (velocidad del ángulo de las ruedas delanteras)
    const rate = Math.abs((car.steer || 0) - prevSteer) / dt; prevSteer = car.steer || 0;
    servoV += (Math.min(1, rate * 0.9) - servoV) * Math.min(1, dt * 25);
    servoG.gain.setTargetAtTime(0.045 * servoV, t, 0.02); servoNoiseG.gain.setTargetAtTime(0.03 * servoV, t, 0.02);
    servoOsc.frequency.setTargetAtTime(480 + 520 * servoV, t, 0.03);
  }
  // ---------- golpes sueltos (5-dic): un tono que se apaga y un soplo de ruido filtrado
  function tonoCorto(t0, tipo, f0, f1, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function soplo(t0, filtro, f0, f1, q, dur, vol, ataque = 0.004) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruidoBuf; s.loop = true;
    fl.type = filtro; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }
  // tipo: 'tierra' | 'madera' | 'roca' | 'agua' · f 0..1 según lo alto que se cae
  function golpe(tipo, f) {
    if (!listo || mudo) return;
    const t = ctx.currentTime + 0.005, v = 0.35 + 0.65 * f, largo = 1 + 1.2 * f, azar = () => 0.9 + Math.random() * 0.2;
    if (tipo === 'agua') {
      soplo(t, 'bandpass', 1500 * azar(), 280, 0.7, 0.45 * largo, 1.1 * v, 0.02);
      soplo(t + 0.05, 'highpass', 3200, 2200, 0.5, 0.3 * largo, 0.35 * v, 0.05);
      for (let i = 0; i < 2 + Math.round(f * 5); i++) tonoCorto(t + 0.1 + Math.random() * 0.45 * largo, 'sine', 320 + Math.random() * 380, 900 + Math.random() * 400, 0.07, 0.2 * v);      // gotas y burbujas
      return;
    }
    // 12-dic: coche RC de plástico. Nada de graves de coche de verdad: un «clac» seco de carrocería, un chasquido agudo y piezas que traquetean.
    tonoCorto(t, 'triangle', (620 - 120 * f) * azar(), 330, 0.05 * largo, 0.55 * v);      // el cuerpo hueco de plástico
    tonoCorto(t, 'square', 1500 * azar(), 900, 0.022, 0.16 * v);
    soplo(t, 'bandpass', 2700 * azar(), 1900, 2.5, 0.045, 1.4 * v);
    if (tipo === 'madera') {
      tonoCorto(t, 'triangle', 470 * azar(), 420, 0.07 * largo, 0.5 * v); tonoCorto(t + 0.012, 'triangle', 790 * azar(), 720, 0.045 * largo, 0.3 * v);
      if (f > 0.35) tonoCorto(t + 0.11, 'triangle', 420 * azar(), 390, 0.05, 0.25 * v);      // la tabla rebota
    } else if (tipo === 'roca') {
      soplo(t, 'highpass', 3600 * azar(), 3000, 0.8, 0.05, 0.8 * v);
      for (let i = 0; i < 1 + Math.round(f * 4); i++) soplo(t + 0.05 + Math.random() * 0.25 * largo, 'bandpass', 2400 + Math.random() * 2000, 2200, 7, 0.025, 0.7 * v);      // chinas
    } else {
      soplo(t, 'bandpass', 1300 * azar(), 700, 0.9, 0.08 * largo, 0.55 * v);      // tierra
    }
    // traqueteo: la carrocería, la baca y la carga, cada vez más flojo
    for (let i = 0; i < 3 + Math.round(f * 4); i++) { const d = 0.025 + i * 0.036 * azar(), a = v * (1 - i * 0.11); if (a > 0.05) { soplo(t + d, 'bandpass', 3000 + Math.random() * 2200, 3000, 9, 0.02, 0.6 * a); tonoCorto(t + d, 'square', 1700 + Math.random() * 900, 1300, 0.012, 0.05 * a); } }
  }
  // al aparecer: dos compresiones de amortiguador (muelle que cede y aire que sale), en agudo: plástico y muelle pequeño
  function amortiguar() {
    if (!listo || mudo) return;
    const t = ctx.currentTime + 0.005;
    [[0, 1], [0.2, 0.55], [0.37, 0.28]].forEach(([d, v]) => {
      tonoCorto(t + d, 'triangle', 540, 360, 0.05, 0.4 * v);      // el clac de plástico
      soplo(t + d, 'bandpass', 2800, 2000, 3, 0.03, 0.7 * v);
      tonoCorto(t + d + 0.012, 'triangle', 900, 1180, 0.08, 0.12 * v);      // chirrido del muelle
      soplo(t + d, 'bandpass', 4200, 2400, 1.4, 0.12, 0.3 * v, 0.03);      // el aceite y el aire del amortiguador
    });
  }
  function pausar(p) { if (ctx) { if (p) ctx.suspend(); else if (!mudo) ctx.resume(); else ctx.resume(); } }
  function alternarMudo() { mudo = !mudo; try { localStorage.setItem(MUDO_KEY, mudo ? '1' : '0'); } catch (_) {} if (master) master.gain.setTargetAtTime(mudo ? 0 : volumen * 0.5, ctx.currentTime, 0.05); return mudo; }
  return { update, golpe, amortiguar, alternarMudo, pausar, get mudo() { return mudo; }, get activo() { return listo; }, iniciar };
}

// Sonido de coche RC (1-dic): motor eléctrico (zumbido grave + chillido agudo que sube con la velocidad), servo de dirección (zumbido corto cuando se mueve el volante)
// y un leve rumor de ruedas/engranajes. Todo sintetizado con WebAudio (sin archivos). El audio solo arranca tras el primer toque/tecla (norma de los navegadores).
// API: const s = crearSonido(); s.update(car, dt, input) cada fotograma; s.alternarMudo() (tecla M).
export function crearSonido({ volumen = 0.5 } = {}) {
  let ctx = null, master = null, motor, motorG, whine, whineG, servoG, servoOsc, servoNoiseG, tono = 0, mudo = false, prevSteer = 0, servoV = 0, rpm = 0, listo = false;
  const MUDO_KEY = 'rc_sonido_mudo';
  try { mudo = localStorage.getItem(MUDO_KEY) === '1'; } catch (_) {}
  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = mudo ? 0 : volumen * 0.5;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7; lp.connect(master);
    motor = ctx.createOscillator(); motor.type = 'sawtooth'; motorG = ctx.createGain(); motorG.gain.value = 0; motor.connect(motorG); motorG.connect(lp); motor.start();
    // el chillido del motor eléctrico: dos senos desafinados (batido) para que suene a escobillas
    whine = ctx.createOscillator(); whine.type = 'triangle'; whineG = ctx.createGain(); whineG.gain.value = 0; whine.connect(whineG); whineG.connect(master); whine.start();
    // servo de dirección: cuadrada aguda filtrada + ruido
    servoOsc = ctx.createOscillator(); servoOsc.type = 'square'; servoOsc.frequency.value = 520; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3;
    servoG = ctx.createGain(); servoG.gain.value = 0; servoOsc.connect(bp); bp.connect(servoG); servoG.connect(master); servoOsc.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ruido = ctx.createBufferSource(); ruido.buffer = buf; ruido.loop = true; const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2400; bp2.Q.value = 1.2;
    servoNoiseG = ctx.createGain(); servoNoiseG.gain.value = 0; ruido.connect(bp2); bp2.connect(servoNoiseG); servoNoiseG.connect(master); ruido.start();
    listo = true;
  }
  const arrancar = () => { iniciar(); };
  addEventListener('pointerdown', arrancar); addEventListener('keydown', arrancar);
  function update(car, dt, input) {
    if (!listo || !car || dt <= 0) return;
    const t = ctx.currentTime, th = Math.abs(input?.throttle || 0), v = Math.abs(car.speed || 0), corta = car.gear === 0;
    // régimen del motor 0..1: en la reductora el motor gira más rápido para la misma velocidad
    const objetivo = Math.min(1, (corta ? v / 2.6 : v / 12) * 0.85 + th * 0.2);
    rpm += (objetivo - rpm) * Math.min(1, dt * 6);
    motor.frequency.setTargetAtTime(48 + rpm * 190, t, 0.05);
    motorG.gain.setTargetAtTime(0.05 + 0.12 * th + 0.05 * rpm, t, 0.08);
    whine.frequency.setTargetAtTime(380 + rpm * 2600 + th * 150, t, 0.05);
    whineG.gain.setTargetAtTime(0.006 + 0.03 * rpm + 0.012 * th, t, 0.08);
    // servo: suena mientras el volante se mueve (velocidad del ángulo de las ruedas delanteras)
    const rate = Math.abs((car.steer || 0) - prevSteer) / dt; prevSteer = car.steer || 0;
    servoV += (Math.min(1, rate * 0.9) - servoV) * Math.min(1, dt * 25);
    servoG.gain.setTargetAtTime(0.045 * servoV, t, 0.02); servoNoiseG.gain.setTargetAtTime(0.03 * servoV, t, 0.02);
    servoOsc.frequency.setTargetAtTime(480 + 520 * servoV, t, 0.03);
  }
  function pausar(p) { if (ctx) { if (p) ctx.suspend(); else if (!mudo) ctx.resume(); else ctx.resume(); } }
  function alternarMudo() { mudo = !mudo; try { localStorage.setItem(MUDO_KEY, mudo ? '1' : '0'); } catch (_) {} if (master) master.gain.setTargetAtTime(mudo ? 0 : volumen * 0.5, ctx.currentTime, 0.05); return mudo; }
  return { update, alternarMudo, pausar, get mudo() { return mudo; }, get activo() { return listo; }, iniciar };
}

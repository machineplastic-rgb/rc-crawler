// CHICHARRAS DE VERANO JAPONÉS (5-dic, el autor: «no muy fuerte pero que se note que es verano»). Sintetizadas, sin archivos.
// Dos voces: un colchón continuo que sube y baja (abura-zemi, como aceite friendo) y de vez en cuando el canto
// «miiin, min-min-min, miii» (minmin-zemi), cada vez desde un lado y a distinta distancia.
// Van al volumen general del juego, así que callan con «Sonido: no» y con la pausa.
export function crearChicharras(ctx, salida) {
  const todo = ctx.createGain(); todo.gain.value = 0; todo.connect(salida);
  todo.gain.setTargetAtTime(1, ctx.currentTime, 0.6);

  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const lfo = (frec, hondo, destino, tipo = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.value = frec; g.gain.value = hondo; o.connect(g); g.connect(destino); o.start(); return o; };
  const lado = (v) => { if (!ctx.createStereoPanner) return null; const p = ctx.createStereoPanner(); p.pan.value = v; return p; };

  // colchón: dos grupos de chicharras a distinta altura, uno a cada lado
  for (const [frec, vol, vaiven, pan] of [[4700, 0.18, 0.07, -0.5], [5900, 0.11, 0.11, 0.55]]) {
    const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = frec; f.Q.value = 6;
    const trino = ctx.createGain(); trino.gain.value = 0.65; lfo(95 + frec / 200, 0.35, trino.gain);      // el «tsiri-tsiri»
    const ola = ctx.createGain(); ola.gain.value = vol; lfo(vaiven, vol * 0.55, ola.gain);                // se acerca y se aleja
    const p = lado(pan);
    s.connect(f); f.connect(trino); trino.connect(ola);
    if (p) { ola.connect(p); p.connect(todo); } else ola.connect(todo);
    s.start(0, Math.random());
  }

  // el canto: una sílaba larga, cinco «min» y la caída
  function canto(t0) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 5;
    const zumbido = ctx.createGain(); zumbido.gain.value = 0.6; const am = lfo(175, 0.4, zumbido.gain, 'triangle');
    const env = ctx.createGain(), p = lado(Math.random() * 1.4 - 0.7), cerca = (0.5 + Math.random() * 0.5) * 4.5, g = env.gain;
    const tono = 3900 + Math.random() * 400, nota = (t, k) => { o.frequency.setTargetAtTime(tono * k, t, 0.04); f.frequency.setTargetAtTime(tono * k * 1.05, t, 0.04); };
    o.frequency.value = tono * 0.9; f.frequency.value = tono;
    g.setValueAtTime(0, t0); g.linearRampToValueAtTime(0.07 * cerca, t0 + 1); nota(t0, 1);
    let t = t0 + 1.3;
    for (let i = 0; i < 5; i++) {
      nota(t, 1.04); g.setTargetAtTime(0.075 * cerca, t, 0.03);
      nota(t + 0.17, 0.92); g.setTargetAtTime(0.018 * cerca, t + 0.2, 0.025);
      t += 0.31;
    }
    nota(t, 1); g.setTargetAtTime(0.065 * cerca, t, 0.08); nota(t + 0.5, 0.86); g.setTargetAtTime(0, t + 0.6, 0.35);
    o.connect(f); f.connect(zumbido); zumbido.connect(env);
    if (p) { env.connect(p); p.connect(todo); } else env.connect(todo);
    o.start(t0); o.stop(t + 2.6); am.stop(t + 2.6);
    return t + 2.6 - t0;
  }

  // el reloj del audio se para con la pausa, así que no se amontonan cantos
  let toca = ctx.currentTime + 1.5;
  const reloj = setInterval(() => {
    if (ctx.currentTime < toca - 0.4) return;
    const dura = todo.gain.value > 0.05 ? canto(Math.max(toca, ctx.currentTime + 0.05)) : 0;
    toca = Math.max(toca, ctx.currentTime) + dura + 4 + Math.random() * 7;
  }, 300);

  return { poner: (si) => todo.gain.setTargetAtTime(si ? 1 : 0, ctx.currentTime, 1.2), parar: () => { clearInterval(reloj); todo.disconnect(); }, canto };
}

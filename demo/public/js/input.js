// Entrada: teclado, botones táctiles y mando. Devuelve un estado simple cada fotograma.
// 29-nov (el autor): turbo y salto quitados del juego (ni teclas, ni botones, ni mando). Ponerlo a true los devuelve.
export const TURBO_SALTO = false;

export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, up: false, down: false, brake: false, turbo: false };
  const edges = { gear: false, diff: false, reset: false, cam: false, help: false, horizon: false, hop: false, lights: false, time: false, steerMode: false, classic: false, mute: false, pause: false };
  let padPrev = {};
  const analog = { steer: 0, throttle: 0 };   // sticks táctiles / de ratón

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyG') edges.gear = true;
    if (e.code === 'KeyK') edges.horizon = true;
    if (e.code === 'Space' && TURBO_SALTO) edges.hop = true;
    if (e.code === 'KeyF') edges.diff = true;
    if (e.code === 'KeyR') edges.reset = true;
    if (e.code === 'KeyC') edges.cam = true;
    if (e.code === 'KeyH') edges.help = true;
    if (e.code === 'KeyL') edges.lights = true;
    if (e.code === 'KeyN') edges.time = true;
    if (e.code === 'KeyQ') edges.steerMode = true;   // modo de dirección: auto / delantera / 4WS / crabeo
    if (e.code === 'KeyY') edges.classic = true;     // modo clásico: apaga las ayudas de crawler del 1-dic
    if (e.code === 'KeyM') edges.mute = true;
    if (e.code === 'Escape') edges.pause = true;     // pausa (en pantalla: Start)        // sonido
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // botones táctiles (se crean desde main con bindButton)
  function bindHold(el, name) {
    const on = (e) => { e.preventDefault(); touch[name] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
    const off = (e) => { e.preventDefault(); touch[name] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
  }
  function bindTap(el, name) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); edges[name] = true; el.classList.add('on'); });
    const off = () => el.classList.remove('on');
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  }

  function read() {
    let throttle = 0, steer = 0, handbrake = false;
    const turbo = TURBO_SALTO && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.turbo);
    if (keys.has('KeyW') || keys.has('ArrowUp') || touch.up) throttle += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || touch.down) throttle -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || touch.right) steer += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left) steer -= 1;
    if (keys.has('KeyX') || touch.brake) handbrake = true;

    // sticks en pantalla (círculo izquierdo = dirección, derecho = gas / freno): mandan sobre el teclado mientras se tocan
    if (Math.abs(analog.steer) > 0.08) steer = analog.steer;
    if (Math.abs(analog.throttle) > 0.08) throttle = analog.throttle;

    // mando (gatillos / palanca izquierda)
    const pad = (navigator.getGamepads?.() || []).find((p) => p && p.connected);
    if (pad) {
      const ax = pad.axes[0] || 0;
      if (Math.abs(ax) > 0.12) steer = ax;
      const rt = pad.buttons[7]?.value || 0, lt = pad.buttons[6]?.value || 0;
      if (rt > 0.05 || lt > 0.05) throttle = rt - lt;
      const b = (i) => !!pad.buttons[i]?.pressed;
      if (b(0) && !padPrev[0]) edges.gear = true;
      if (b(2) && !padPrev[2]) edges.diff = true;
      if (b(3) && !padPrev[3]) edges.reset = true;
      if (b(5) && !padPrev[5] && TURBO_SALTO) edges.hop = true;
      if (b(1)) handbrake = true;
      padPrev = { 0: b(0), 2: b(2), 3: b(3), 5: b(5) };
    }
    const e = { ...edges };
    for (const k in edges) edges[k] = false;
    return { throttle: Math.max(-1, Math.min(1, throttle)), steer: Math.max(-1, Math.min(1, steer)), handbrake, turbo, ...e };
  }
  // STICK: solo el círculo (sin aro). wrap es la zona táctil, knob el círculo que se mueve; eje 'steer' (horizontal) o 'throttle' (vertical, arriba = gas)
  function bindStick(wrap, knob, axis, R = 50) {
    let pid = null, cx = 0, cy = 0;
    const move = (e) => {
      let dx = e.clientX - cx, dy = axis === 'steer' ? 0 : e.clientY - cy; const d = Math.hypot(dx, dy);   // 30-nov: el stick de dirección solo va a izquierda y derecha, como un volante
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      analog[axis] = axis === 'steer' ? dx / R : -dy / R;
    };
    wrap.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { wrap.setPointerCapture(pid); } catch (_) {} const b = wrap.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; knob.classList.add('on'); move(e); });
    wrap.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; knob.style.transform = ''; knob.classList.remove('on'); analog[axis] = 0; };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end); wrap.addEventListener('lostpointercapture', end);
  }
  // para el mando en pantalla (mando.js): mantener una dirección y disparar un toque suelto
  const setTouch = (name, v) => { touch[name] = v; }, pulse = (name) => { edges[name] = true; };
  return { read, bindHold, bindTap, bindStick, analog, setTouch, pulse };
}

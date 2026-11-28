// Entrada: teclado, botones táctiles y mando. Devuelve un estado simple cada fotograma.
export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, up: false, down: false, brake: false, turbo: false };
  const edges = { gear: false, diff: false, reset: false, cam: false, help: false, horizon: false, hop: false, lights: false, time: false };
  let padPrev = {};

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyG') edges.gear = true;
    if (e.code === 'KeyK') edges.horizon = true;
    if (e.code === 'Space') edges.hop = true;
    if (e.code === 'KeyF') edges.diff = true;
    if (e.code === 'KeyR') edges.reset = true;
    if (e.code === 'KeyC') edges.cam = true;
    if (e.code === 'KeyH') edges.help = true;
    if (e.code === 'KeyL') edges.lights = true;
    if (e.code === 'KeyN') edges.time = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // botones táctiles (se crean desde main con bindButton)
  function bindHold(el, name) {
    const on = (e) => { e.preventDefault(); touch[name] = true; el.classList.add('on'); el.setPointerCapture?.(e.pointerId); };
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
    const turbo = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.turbo;
    if (keys.has('KeyW') || keys.has('ArrowUp') || touch.up) throttle += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || touch.down) throttle -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || touch.right) steer += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left) steer -= 1;
    if (keys.has('KeyX') || touch.brake) handbrake = true;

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
      if (b(5) && !padPrev[5]) edges.hop = true;
      if (b(1)) handbrake = true;
      padPrev = { 0: b(0), 2: b(2), 3: b(3), 5: b(5) };
    }
    const e = { ...edges };
    for (const k in edges) edges[k] = false;
    return { throttle: Math.max(-1, Math.min(1, throttle)), steer: Math.max(-1, Math.min(1, steer)), handbrake, turbo, ...e };
  }
  return { read, bindHold, bindTap };
}

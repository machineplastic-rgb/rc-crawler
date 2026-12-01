// MANDO EN PANTALLA (1-dic): cruceta circular + cuatro botones + Select/Start, dibujados en SVG con el estilo de la referencia de Marcos (gris claro, borde oscuro fino, relieve hundido).
//  Cruceta: izquierda/derecha = dirección (se mantiene) · arriba = luces · abajo = cambio de cámara
//  X = acelerar · B = frenar / marcha atrás · A = cambio de marcha (pulsar otra vez vuelve a la anterior) · Y y Select: nada por ahora · Start = pausa
// Uso: crearMando(input) (input = createInput(), con bindHold/bindTap/setTouch/pulse). Todo se pinta aquí: sin imágenes.
// PROPORCIONES medidas sobre la imagen de referencia (1536 px): cruceta R=308 (borde 4 px), meseta = casi un círculo de 0,86R con ondas suaves en los 4 brazos, cúpula 0,41R con aro hundido,
// flechas a 0,67R de 0,27R de ancho; botones de Ø 236 con borde 4 px y letras MUY gruesas (trazo ~26 sobre 110 de alto) con extremos planos.
export function crearMando(input) {
  // meseta de la cruceta (viewBox 200, R = 96, centro 100,100): r = R·(0,8725 + 0,065·cos 4θ − 0,0275·cos 8θ) → lóbulos anchos que casi tocan el borde (0,91R) y muesca en las diagonales (0,78R), como la referencia
  const meseta = (esc = 1) => { const p = []; for (let i = 0; i < 120; i++) { const t = (i / 120) * Math.PI * 2, r = 96 * (0.8725 + 0.065 * Math.cos(4 * t) - 0.0275 * Math.cos(8 * t)) * esc; p.push((100 + r * Math.cos(t)).toFixed(1) + ',' + (100 + r * Math.sin(t)).toFixed(1)); } return 'M' + p.join('L') + 'Z'; };
  const flecha = (rot) => `<g transform="rotate(${rot} 100 100)"><path class="hu" style="fill-opacity:.45;stroke-opacity:.45;stroke-width:1" d="M100 22 L113.5 43.5 L86.5 43.5Z" transform="translate(.5 1.3)"/><path class="fl" d="M100 22 L113.5 43.5 L86.5 43.5Z" stroke-linejoin="round" stroke-width="2.4"/></g>`;
  // letras: polígonos de ~110 de alto con trazo de ~26 y esquinas apenas redondeadas (el relieve hundido = copia blanca desplazada debajo + gris encima)
  const LETRAS = {
    Y: 'M-52 -55 L-26 -55 L0 -17 L26 -55 L52 -55 L13 4 L13 55 L-13 55 L-13 4Z',
    X: 'M-54 -55 L-27 -55 L0 -14 L27 -55 L54 -55 L15 0 L54 55 L27 55 L0 14 L-27 55 L-54 55 L-15 0Z',
    A: 'M-15 -55 L15 -55 L54 55 L27 55 L20 33 L-20 33 L-27 55 L-54 55Z M-12 12 L12 12 L0 -22Z',
    B: 'M-40 -55 L12 -55 C40 -55 52 -41 52 -25 C52 -11 44 -2 32 2 C48 6 58 17 58 32 C58 48 44 55 14 55 L-40 55Z M-14 -34 L-14 -9 L8 -9 C20 -9 26 -14 26 -22 C26 -30 20 -34 8 -34Z M-14 12 L-14 34 L12 34 C26 34 32 30 32 23 C32 16 26 12 12 12Z',
  };
  const letra = (t, x, y) => `<g transform="translate(${x} ${y}) scale(1.03)"><path class="hu" d="${LETRAS[t]}" fill-rule="evenodd" transform="translate(3 4.5)"/><path class="lt" d="${LETRAS[t]}" fill-rule="evenodd"/></g>`;
  const boton = (id, t, cx, cy) => `<g class="mb" id="${id}"><circle class="sombra" cx="${cx}" cy="${cy + 7}" r="114"/><circle class="cara" cx="${cx}" cy="${cy}" r="116" fill="url(#gb)"/><circle class="biselS" cx="${cx}" cy="${cy}" r="103"/><circle class="biselL" cx="${cx}" cy="${cy}" r="99"/>${letra(t, cx, cy)}</g>`;
  const defs = `<defs>
    <radialGradient id="gb" cx=".42" cy=".32" r=".85"><stop offset="0" stop-color="#ececee"/><stop offset=".65" stop-color="#dedee0"/><stop offset="1" stop-color="#d0d0d3"/></radialGradient>
    <radialGradient id="gp" cx=".4" cy=".3" r=".95"><stop offset="0" stop-color="#e9e9ea"/><stop offset=".75" stop-color="#dcdcde"/><stop offset="1" stop-color="#cfcfd2"/></radialGradient>
    <radialGradient id="gm" cx=".48" cy=".46" r=".52"><stop offset="0" stop-color="#cfcfd2"/><stop offset=".55" stop-color="#d9d9dc"/><stop offset="1" stop-color="#e4e4e6"/></radialGradient>
    <radialGradient id="gc" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#ececee"/><stop offset=".7" stop-color="#e0e0e3"/><stop offset="1" stop-color="#d3d3d6"/></radialGradient>
    <linearGradient id="gpill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e9eb"/><stop offset="1" stop-color="#d2d2d5"/></linearGradient></defs>`;
  const css = document.createElement('style');
  css.textContent = `
  #mando-izq, #mando-der, #mando-cen { position:fixed; z-index:3; touch-action:none; filter:drop-shadow(0 2px 3px rgba(0,0,0,.28)); opacity:.9; -webkit-tap-highlight-color:transparent; }
  #mando-izq { width:150px; height:150px; left:max(14px,env(safe-area-inset-left)); bottom:max(16px,env(safe-area-inset-bottom)); }
  #mando-der { width:152px; height:148px; right:max(14px,env(safe-area-inset-right)); bottom:max(18px,env(safe-area-inset-bottom)); }
  #mando-cen { width:150px; height:24px; left:50%; transform:translateX(-50%); bottom:max(16px,env(safe-area-inset-bottom)); display:flex; gap:12px; }
  #mando-cen svg { width:69px; height:22px; display:block; touch-action:none; overflow:visible; }
  #mando-izq svg, #mando-der svg { width:100%; height:100%; display:block; touch-action:none; overflow:visible; }
  .mando text { font-family:"Arial Black","Segoe UI Black","Arial Rounded MT Bold",ui-rounded,system-ui,sans-serif; font-weight:900; pointer-events:none; stroke-linejoin:round; }
  .mando .lt { fill:#868689; stroke:#868689; stroke-width:5.5; stroke-linejoin:round; } .mando .hu { fill:#fff; fill-opacity:.85; stroke:#fff; stroke-opacity:.85; stroke-width:5.5; stroke-linejoin:round; } .mando .fl { fill:#858588; stroke:#858588; }
  .mando .cara { stroke:#85858a; stroke-width:5.5; } .mando .sombra { fill:#000; fill-opacity:.13; }
  .mando .biselS { fill:none; stroke:#b9b9bd; stroke-opacity:.55; stroke-width:3.5; } .mando .biselL { fill:none; stroke:#fff; stroke-opacity:.6; stroke-width:2.5; }
  .mando .mb { cursor:pointer; } .mando .mb.on .cara { filter:brightness(.88); } .mando .mb.on g, .mando .mb.on .biselS, .mando .mb.on .biselL { transform:translateY(5px); }
  .mando .arr.on .fl { fill:#5c5c60; stroke:#5c5c60; } .mando .pill rect.p { stroke:#7b7b7e; stroke-width:2.6; } .mando .pill.on rect.p { filter:brightness(.88); }
  .mando .pill text.lt, .mando .pill text.hu { stroke-width:1.6; }
  #pausa { position:fixed; inset:0; display:none; align-items:center; justify-content:center; z-index:5; background:rgba(8,12,20,.42); color:#fff; font:800 34px ui-rounded,"Trebuchet MS",system-ui,sans-serif; letter-spacing:.2em; pointer-events:none; }
  #pausa.on { display:flex; }`;
  document.head.appendChild(css);

  const izq = document.createElement('div'); izq.id = 'mando-izq'; izq.className = 'mando';
  izq.innerHTML = `<svg viewBox="0 0 200 200">${defs}
    <circle cx="100" cy="103" r="96" fill="#000" fill-opacity=".13"/><circle cx="100" cy="100" r="96" fill="url(#gp)" stroke="#808084" stroke-width="2.2"/>
    <path d="${meseta(1)}" transform="translate(.8 1.8)" fill="#fff" fill-opacity=".8"/><path d="${meseta(1)}" fill="url(#gm)" stroke="#a9a9ad" stroke-width="1.6"/>
    <path d="${meseta(0.95)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" transform="translate(.4 .8)"/>
    <g class="arr" id="d-arriba">${flecha(0)}</g><g class="arr" id="d-derecha">${flecha(90)}</g><g class="arr" id="d-abajo">${flecha(180)}</g><g class="arr" id="d-izquierda">${flecha(270)}</g>
    <circle cx="100" cy="100" r="43.5" fill="#d0d0d3" stroke="#b4b4b8" stroke-width="1.2"/>
    <circle cx="100" cy="100" r="40" fill="url(#gc)" stroke="#8c8c90" stroke-width="1.6"/>
  </svg>`;
  const der = document.createElement('div'); der.id = 'mando-der'; der.className = 'mando';
  der.innerHTML = `<svg viewBox="0 0 644 627">${defs}${boton('mb-y', 'Y', 322, 118)}${boton('mb-x', 'X', 118, 312)}${boton('mb-b', 'B', 526, 312)}${boton('mb-a', 'A', 322, 508)}</svg>`;
  const cen = document.createElement('div'); cen.id = 'mando-cen'; cen.className = 'mando';
  const pill = (id, t) => `<svg viewBox="0 0 200 64"><g class="pill" id="${id}"><rect x="6" y="9" width="188" height="52" rx="26" fill="#000" fill-opacity=".13"/><rect class="p" x="6" y="4" width="188" height="52" rx="26" fill="url(#gpill)"/><text class="hu" x="103" y="43.5" font-size="27" text-anchor="middle">${t}</text><text class="lt" x="100" y="40.5" font-size="27" text-anchor="middle">${t}</text></g></svg>`;
  cen.innerHTML = pill('mb-select', 'SELECT') + pill('mb-start', 'START');
  const pausa = document.createElement('div'); pausa.id = 'pausa'; pausa.textContent = 'PAUSA';
  document.body.append(izq, der, cen, pausa);
  const $ = (id) => document.getElementById(id);

  // ---- botones: X acelera, B frena, A marcha (toque), Start pausa (toque); Y y Select no hacen nada
  input.bindHold($('mb-x'), 'up'); input.bindHold($('mb-b'), 'down'); input.bindTap($('mb-a'), 'gear'); input.bindTap($('mb-start'), 'pause');
  for (const id of ['mb-y', 'mb-select']) { const e = $(id); e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); e.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(t, () => e.classList.remove('on')); }

  // ---- cruceta: la dirección se decide por el ángulo respecto al centro (zona muerta en la cúpula central); se puede deslizar el dedo de un lado a otro
  const R = 75;   // radio en px (150/2)
  let pid = null, dirAct = null; const arrows = { izquierda: $('d-izquierda'), derecha: $('d-derecha'), arriba: $('d-arriba'), abajo: $('d-abajo') };
  const poner = (d) => {
    if (d === dirAct) return;
    if (dirAct) arrows[dirAct].classList.remove('on');
    input.setTouch('left', d === 'izquierda'); input.setTouch('right', d === 'derecha');
    if (d) { arrows[d].classList.add('on'); if (d === 'arriba') input.pulse('lights'); else if (d === 'abajo') input.pulse('cam'); }
    dirAct = d;
  };
  const dirDe = (e) => { const b = izq.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2), r = Math.hypot(dx, dy); if (r < R * 0.2) return null; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : (dy > 0 ? 'abajo' : 'arriba'); };
  izq.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { izq.setPointerCapture(pid); } catch (_) {} poner(dirDe(e)); });
  izq.addEventListener('pointermove', (e) => { if (e.pointerId === pid) poner(dirDe(e)); });
  const fin = (e) => { if (e.pointerId !== pid) return; pid = null; poner(null); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) izq.addEventListener(t, fin);
  return { setPausa: (p) => pausa.classList.toggle('on', p) };
}

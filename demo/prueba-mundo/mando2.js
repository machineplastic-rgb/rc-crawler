// MANDO NUEVO (5-dic, referencias de el autor): cuatro puntas de flecha alrededor de un botón oscuro y tres teclas inclinadas
// (freno / marcha atrás · acelerar · cambio de marcha), calcadas de su imagen. Sin sombras. La pausa es un doble toque en la pantalla (mundo.js). La opacidad se ajusta en el menú (50 % de serie).
// Mismas órdenes que el anterior (public/js/mando.js): izquierda/derecha giran, arriba luces, abajo cámara; pausa aparte.
const LINEA = '#e6e6ea', FONDO = 'rgba(255,255,255,.3)';

export const OPACIDAD_SERIE = 50;
export function opacidadMando() { let v = NaN; try { v = parseFloat(localStorage.getItem('rc_hud_op')); } catch (e) {} return v >= 15 && v <= 100 ? v : OPACIDAD_SERIE; }
const aplicar = (v) => document.documentElement.style.setProperty('--hud', (v / 100).toFixed(2));
export function ponerOpacidadMando(v) { aplicar(v); try { localStorage.setItem('rc_hud_op', v); } catch (e) {} }

export function crearMando(input) {
  const css = document.createElement('style');
  css.textContent = `
  .mando { position:fixed; z-index:3; touch-action:none; opacity:var(--hud,.5); -webkit-tap-highlight-color:transparent; }
  .mando svg { width:100%; height:100%; display:block; touch-action:none; overflow:visible; }
  #mando-izq { width:min(142px,36vw); aspect-ratio:1; left:max(12px,env(safe-area-inset-left)); bottom:max(14px,env(safe-area-inset-bottom)); }
  #mando-der { width:min(250px,44vw); aspect-ratio:1375/400; right:max(12px,env(safe-area-inset-right)); bottom:max(24px,env(safe-area-inset-bottom)); }
  .mando .trazo { fill:none; stroke:${LINEA}; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
  .mando .cara { fill:${FONDO}; stroke:${LINEA}; stroke-width:1.5; stroke-linejoin:round; vector-effect:non-scaling-stroke; }
  .mando .tecla { cursor:pointer; } .mando .tecla.on .cara { fill:rgba(255,255,255,.7); }
  .mando .arr.on .trazo { stroke:#fff; stroke-width:8; }
  #d-bola { transition:transform .07s ease-out; pointer-events:none; }
  #mb-marcha .cara { fill:rgba(255,255,255,.07); } #mb-marcha.baja .cara { fill:#fff; }      /* H (larga): tecla transparente y letra blanca; L (corta): tecla blanca y letra calada */
  #mb-marcha.on .cara { fill:rgba(255,255,255,.7); }
  #mb-marcha .letra { stroke:none; pointer-events:none; }
  #mb-marcha .baja-l, #mb-marcha.baja .alta-h { display:none; } #mb-marcha.baja .baja-l { display:block; }
  #mb-marcha.baja > .cara { fill:transparent; stroke:none; }      /* sigue recibiendo el toque */
  .mando.activo { opacity:min(1, calc(var(--hud,.5) + .25)); }
  #pausa { position:fixed; inset:0; display:none; align-items:center; justify-content:center; z-index:2; background:rgba(8,12,20,.42); color:#fff; font:800 34px ui-rounded,"Trebuchet MS",system-ui,sans-serif; letter-spacing:.2em; pointer-events:none; }
  #pausa.on { display:flex; }`;
  document.head.appendChild(css);

  const caja = (id, html) => { const d = document.createElement('div'); d.id = id; d.className = 'mando'; d.innerHTML = html; return d; };
  const punta = (nombre, giro) => `<g class="arr" id="d-${nombre}" transform="rotate(${giro} 100 100)"><path class="trazo" d="M80 35 L100 15 L120 35" stroke-width="5"/></g>`;
  const izq = caja('mando-izq', `<svg viewBox="0 0 200 200">${punta('arriba', 0)}${punta('derecha', 90)}${punta('abajo', 180)}${punta('izquierda', 270)}<g id="d-bola"><circle class="cara" cx="100" cy="100" r="33"/></g></svg>`);

  // teclas calcadas de la imagen de el autor (coordenadas = imagen ampliada x5)
  const tecla = (id, d, icono) => `<g class="tecla" id="${id}"><path class="cara" d="${d}"/>${icono}</g>`;
  // pedal: asa y cuerpo con cuatro ranuras, todo simétrico respecto a x = 359,5
  const ranura = (x) => `M${x} 420 a6 6 0 0 1 12 0 V462 a6 6 0 0 1 -12 0Z`;
  const pedal = `<path class="trazo" stroke-width="11" d="M305 398 V386 C305 374 313 367 325 367 H394 C406 367 414 374 414 386 V398"/><path fill="${LINEA}" fill-rule="evenodd" pointer-events="none" d="M296 398 H423 Q443 398 443 418 V464 Q443 484 423 484 H296 Q276 484 276 464 V418 Q276 398 296 398Z ${[308.5, 338.5, 368.5, 398.5].map(ranura).join(' ')}"/>`;
  const acelera = `<path class="trazo" stroke-width="23" d="M766 368 L858 292 L950 368 M766 446 L858 366 L950 446"/>`;
  // marcha puesta: H (larga) o L (corta). En L la letra es un hueco en la tecla blanca, por donde se ve el juego
  const TECLA_M = 'M1272 190 H1420 C1458 192 1485 217 1485 255 V515 C1485 549 1462 572 1428 572 H1190 C1165 572 1148 555 1148 530 C1148 522 1149 515 1151 508 L1222 235 C1230 207 1247 190 1272 190Z';
  const marchas = `<path class="letra alta-h" transform="translate(22 0)" fill="#fff" d="M1276 325 H1299 V369 H1341 V325 H1364 V437 H1341 V390 H1299 V437 H1276 Z"/><g class="baja-l"><mask id="hueco-l" maskUnits="userSpaceOnUse" x="1140" y="180" width="360" height="400"><rect x="1140" y="180" width="360" height="400" fill="#fff"/><path class="letra" transform="translate(22 0)" fill="#3a3a3a" d="M1285 325 H1309 V416 H1357 V437 H1285 Z"/></mask><path fill="#fff" stroke="${LINEA}" stroke-width="5" pointer-events="none" mask="url(#hueco-l)" d="${TECLA_M}"/></g>`;
  const der = caja('mando-der', `<svg viewBox="120 180 1375 400">
    ${tecla('mb-freno', 'M345 300 H505 C535 300 553 320 553 345 C553 353 552 361 550 368 L500 530 C492 555 470 570 440 570 H175 C146 570 128 551 128 527 C128 516 132 505 139 495 L242 346 C268 314 302 300 345 300Z', pedal)}
    ${tecla('mb-gas', 'M745 190 H1085 C1110 190 1127 207 1127 232 C1127 238 1126 244 1124 250 L1046 535 C1038 558 1018 572 992 572 H640 C614 572 597 555 597 530 C597 524 598 518 600 512 L698 232 C706 206 722 190 745 190Z', acelera)}
    ${tecla('mb-marcha', TECLA_M, marchas)}
  </svg>`);
  const pausa = document.createElement('div'); pausa.id = 'pausa'; pausa.textContent = 'PAUSA';
  document.body.append(izq, der, pausa);
  aplicar(opacidadMando());
  const $ = (id) => document.getElementById(id);

  input.bindHold($('mb-gas'), 'up'); input.bindHold($('mb-freno'), 'down'); input.bindTap($('mb-marcha'), 'gear');

  // cruceta: la dirección sale del ángulo respecto al centro (zona muerta en el botón); se puede deslizar el dedo de un lado a otro
  let pid = null, dirAct = null; const arrows = { izquierda: $('d-izquierda'), derecha: $('d-derecha'), arriba: $('d-arriba'), abajo: $('d-abajo') };
  const poner = (d) => {
    if (d === dirAct) return;
    if (dirAct) arrows[dirAct].classList.remove('on');
    input.setTouch('left', d === 'izquierda'); input.setTouch('right', d === 'derecha');
    if (d) { arrows[d].classList.add('on'); if (d === 'arriba') input.pulse('lights'); else if (d === 'abajo') input.pulse('cam'); }
    izq.classList.toggle('activo', !!d); dirAct = d;
  };
  const dirDe = (e) => { const b = izq.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2); if (Math.hypot(dx, dy) < b.width * 0.1) return null; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : (dy > 0 ? 'abajo' : 'arriba'); };
  const bola = $('d-bola'), RECORRIDO = 28;
  const mover = (e) => { let x = 0, y = 0; if (e) { const b = izq.getBoundingClientRect(), k = 200 / b.width; x = (e.clientX - (b.left + b.width / 2)) * k; y = (e.clientY - (b.top + b.height / 2)) * k; const l = Math.hypot(x, y); if (l > RECORRIDO) { x *= RECORRIDO / l; y *= RECORRIDO / l; } } bola.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  izq.addEventListener('pointerdown', (e) => { e.preventDefault(); mover(e); pid = e.pointerId; try { izq.setPointerCapture(pid); } catch (_) {} poner(dirDe(e)); });
  izq.addEventListener('pointermove', (e) => { if (e.pointerId === pid) { poner(dirDe(e)); mover(e); } });
  const fin = (e) => { if (e.pointerId !== pid) return; pid = null; poner(null); mover(null); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) izq.addEventListener(t, fin);
  let marcha = null;
  return { setPausa: (p) => pausa.classList.toggle('on', p), setMarcha: (g) => { if (g === marcha) return; marcha = g; $('mb-marcha').classList.toggle('baja', g === 0); } };
}

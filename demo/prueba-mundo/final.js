// FINAL DE LA DEMO (5-dic, el autor): al completar las tres rutas la imagen se funde a azul, con el mismo estilo que la
// portada y todo en mayúsculas: gracias, lo que vendrá y si quieres seguir en modo libre.
const PROXIMO = ['Dos pruebas más de obstáculos', 'Piezas de personalización', 'Clima y hora dinámicos', 'Zona libre de exploración', 'El taller', '¡Y muchas cosas más!'];
const FUNDIDO = 2.6;      // segundos hasta quedar todo azul

export function crearFinal({ alTapar, alSeguir }) {
  const css = document.createElement('style');
  css.textContent = `
  #final { --hueso:#efeade; --azul:#1b34c8; --rojo:#e0361f; --g:max(3px,.55vmin); position:fixed; inset:0; z-index:53; display:flex; overflow:auto; touch-action:pan-y; background:var(--azul); color:var(--hueso); font-family:"Helvetica Neue",Helvetica,Arial,sans-serif; text-transform:uppercase; font-weight:700; padding:max(20px,env(safe-area-inset-top)) 22px max(20px,env(safe-area-inset-bottom)); opacity:0; transition:opacity ${FUNDIDO}s ease-in; }
  #final * { box-sizing:border-box; margin:0; padding:0; }
  #final.ver { opacity:1; }
  #final.fuera { opacity:0; pointer-events:none; transition:opacity 1s; }
  #final .hoja { margin:auto; width:100%; max-width:720px; }
  #final .paso { opacity:0; transform:translateY(14px); transition:opacity .7s, transform .7s; }
  #final.ver .paso { opacity:1; transform:none; }
  #final h1 { font-weight:900; font-size:clamp(46px,14.6vw,128px); line-height:.86; letter-spacing:-.065em; white-space:nowrap; }
  #final .linea { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-top:12px; padding-top:10px; border-top:var(--g) solid var(--hueso); font-weight:900; font-size:clamp(17px,3vw,30px); letter-spacing:-.03em; }
  #final .jp { flex:none; background:var(--rojo); padding:5px 9px; font-size:12px; font-weight:700; letter-spacing:.2em; }
  #final p { margin-top:10px; font-size:clamp(13px,1.8vw,16px); line-height:1.45; }
  #final .linea.menor { margin-top:20px; font-size:clamp(15px,2.2vw,21px); }
  #final ol { list-style:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); column-gap:24px; margin-top:6px; }
  #final li { display:flex; align-items:baseline; gap:12px; padding:8px 0; border-bottom:1px solid rgba(239,234,222,.35); font-size:13px; letter-spacing:.03em; }
  #final li b { flex:none; font-weight:900; font-size:22px; letter-spacing:-.05em; width:1.5em; }
  #final .cierre { margin-top:20px; padding-top:14px; border-top:var(--g) solid var(--hueso); }
  #final .cierre div { font-weight:900; font-size:clamp(18px,3.2vw,32px); line-height:1.05; letter-spacing:-.03em; }
  #final .botones { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
  #final button { border:var(--g) solid var(--hueso); border-radius:0; background:none; color:var(--hueso); font:900 16px/1 "Helvetica Neue",Helvetica,Arial,sans-serif; letter-spacing:.08em; text-transform:uppercase; padding:.85em 1.6em; cursor:pointer; pointer-events:none; }
  #final button.si { background:var(--hueso); color:var(--azul); }
  #final button.si:hover { background:var(--rojo); border-color:var(--rojo); color:var(--hueso); }
  #final.listo button { pointer-events:auto; }
  @media (max-height:520px) {
    #final { padding-top:8px; padding-bottom:8px; }
    #final h1 { font-size:46px; } #final .linea { margin-top:5px; padding-top:5px; font-size:15px; }
    #final .jp { padding:3px 7px; font-size:10px; } #final p { margin-top:5px; font-size:11.5px; line-height:1.3; }
    #final .linea.menor { margin-top:7px; font-size:13px; }
    #final ol { grid-template-columns:repeat(3,1fr); column-gap:14px; margin-top:0; }
    #final li { padding:4px 0; gap:7px; font-size:10.5px; } #final li b { font-size:15px; }
    #final .cierre { margin-top:7px; padding-top:7px; } #final .cierre div { font-size:15px; }
    #final .botones { margin-top:7px; } #final button { font-size:13px; padding:.6em 1.4em; }
  }`;
  document.head.appendChild(css);

  let el = null, relojes = [], tapada = false;
  const paso = (n) => `class="paso" style="transition-delay:${(FUNDIDO - 0.5 + n * 0.45).toFixed(2)}s"`;
  function abrir() {
    if (el) return;
    el = document.createElement('div'); el.id = 'final'; el.lang = 'es';
    el.innerHTML = `<div class="hoja">
      <div ${paso(0)}><h1>¡Gracias!</h1><div class="linea"><span>Por jugar a la demo</span><span class="jp">ありがとう</span></div></div>
      <div ${paso(1)}><p>Espero que te lo hayas pasado bien. Cuéntame qué te ha parecido.</p></div>
      <div ${paso(2)}><div class="linea menor"><span>En el futuro llegarán</span><span class="jp">近日公開</span></div>
        <ol>${PROXIMO.map((t, i) => `<li><b>0${i + 1}</b>${t}</li>`).join('')}</ol></div>
      <div ${paso(4)}><div class="cierre"><div>¿Quieres seguir jugando en modo libre?</div>
        <p class="botones"><button type="button" class="si">Sí, modo libre</button><button type="button" class="no">Volver al inicio</button></p></div></div>
    </div>`;
    document.body.append(el);
    void el.offsetWidth; el.classList.add('ver');
    relojes = [setTimeout(() => { tapada = true; alTapar?.(); }, FUNDIDO * 1000), setTimeout(() => el.classList.add('listo'), (FUNDIDO + 1.6) * 1000)];
    el.querySelector('.si').addEventListener('click', cerrar);
    el.querySelector('.no').addEventListener('click', () => { location.href = location.pathname; });
  }
  function cerrar() {
    if (!el) return;
    relojes.forEach(clearTimeout); const viejo = el; el = null; tapada = false;
    viejo.classList.add('fuera'); setTimeout(() => viejo.remove(), 1100);
    alSeguir?.();
  }
  return { abrir, get abierta() { return !!el; }, get tapada() { return tapada; } };
}

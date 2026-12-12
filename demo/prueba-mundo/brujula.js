// BRÚJULA (12-dic, para la zona 3 de exploración nocturna): una línea fina arriba con los rumbos según hacia dónde mira la cámara.
// Norte = -z. El rombo marca el tesoro sin recoger más cercano (con su distancia en metros reales); si queda fuera de la banda, se pega al borde.
const PUNTOS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];
const CAMPO = 180;      // grados que caben en la banda
export function crearBrujula({ escala }) {
  const cv = document.body.appendChild(document.createElement('canvas')), g = cv.getContext('2d'), ALTO = 44, v = { x: 0, z: 0 };
  cv.style.cssText = 'position:fixed;z-index:3;left:50%;top:max(6px,env(safe-area-inset-top));transform:translateX(-50%);pointer-events:none';
  let ancho = 0, ultimo = '';
  const dif = (a, b) => ((a - b + 540) % 360) - 180;
  function medir() {
    const dpr = Math.min(2, devicePixelRatio || 1); ancho = Math.round(Math.min(440, innerWidth * 0.56));
    cv.width = ancho * dpr; cv.height = ALTO * dpr; cv.style.width = ancho + 'px'; cv.style.height = ALTO + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0); ultimo = '';
  }
  addEventListener('resize', medir); medir();
  function actualizar(camara, coche, visible) {
    cv.style.display = visible ? '' : 'none'; if (!visible) return;
    const e = camara.matrixWorld.elements; v.x = -e[8]; v.z = -e[10];      // hacia dónde mira la cámara
    const rumbo = (Math.atan2(v.x, -v.z) * 180 / Math.PI + 360) % 360, t = coche.body.translation();
    let meta = null, cerca = Infinity;
    for (const s of escala?.sitios || []) { if (s.vuela !== undefined || !s.obj.visible) continue; const d = Math.hypot(s.x - t.x, s.z - t.z); if (d < cerca) { cerca = d; meta = s; } }
    const haciaMeta = meta ? (Math.atan2(meta.x - t.x, -(meta.z - t.z)) * 180 / Math.PI + 360) % 360 : 0, metros = meta ? Math.round(cerca * 0.14) : 0;
    const clave = `${rumbo.toFixed(0)}|${haciaMeta.toFixed(0)}|${metros}|${!!meta}`; if (clave === ultimo) return; ultimo = clave;
    const c = ancho / 2, px = (grados) => c + dif(grados, rumbo) / CAMPO * ancho, y = 14;
    const apagar = (x) => Math.max(0, 1 - Math.pow(Math.abs(x - c) / c, 3));      // se desvanece hacia los extremos
    g.clearRect(0, 0, ancho, ALTO); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 3;
    const raya = g.createLinearGradient(0, 0, ancho, 0); raya.addColorStop(0, 'rgba(255,255,255,0)'); raya.addColorStop(0.2, 'rgba(255,255,255,.55)'); raya.addColorStop(0.8, 'rgba(255,255,255,.55)'); raya.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = raya; g.fillRect(0, y - 0.5, ancho, 1);
    for (let a = 0; a < 360; a += 15) { const x = px(a); if (a % 45 === 0 || x < 0 || x > ancho) continue; g.globalAlpha = apagar(x) * 0.7; g.fillStyle = '#fff'; g.fillRect(x - 0.5, y - 3, 1, 6); }
    for (const [letra, a] of PUNTOS) {
      const x = px(a); if (x < 0 || x > ancho) continue;
      const gorda = letra.length === 1; g.globalAlpha = apagar(x); g.font = `${gorda ? '700 13px' : '600 9px'} system-ui,sans-serif`;
      g.shadowBlur = 0; g.fillStyle = 'rgba(20,24,40,.55)'; g.beginPath(); g.arc(x, y, gorda ? 9 : 8, 0, 7); g.fill();
      g.shadowBlur = 3; g.fillStyle = letra === 'N' ? '#ff8a6a' : '#fff'; g.fillText(letra, x, y + 0.5);
    }
    if (meta) {
      const x = Math.min(ancho - 10, Math.max(10, px(haciaMeta)));
      g.globalAlpha = 1; g.fillStyle = '#ffd66b'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.closePath(); g.fill();
      g.font = '600 11px system-ui,sans-serif'; g.fillText(metros + ' m', x, y + 19);
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  }
  return { actualizar };
}

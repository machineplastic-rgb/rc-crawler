// PANTALLA EN EL MÓVIL (5-dic, el autor): a pantalla completa, en horizontal y sin que se apague.
// El navegador solo deja pasar a pantalla completa tras un toque; si se sale, el siguiente toque la recupera.
// En iPhone no se puede desde la web: allí hay que «Añadir a pantalla de inicio».
const tactil = matchMedia('(pointer:coarse)').matches;

async function completa() {
  const d = document.documentElement;
  if (!tactil || document.fullscreenElement || document.webkitFullscreenElement) return;
  const pedir = d.requestFullscreen || d.webkitRequestFullscreen; if (!pedir) return;
  try { await pedir.call(d, { navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch (e) {}
}

let cerrojo = null, pidiendo = false;
async function encendida() {
  if (cerrojo || pidiendo || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  pidiendo = true;
  try { cerrojo = await navigator.wakeLock.request('screen'); cerrojo.addEventListener('release', () => { cerrojo = null; }); } catch (e) {}
  pidiendo = false;
}

const toque = () => { completa(); encendida(); };
addEventListener('click', toque, true);
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') toque(); }, true);
document.addEventListener('visibilitychange', encendida);
encendida();

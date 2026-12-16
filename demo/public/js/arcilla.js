// ILUMINACIÓN 5: «ARCILLA» (9-dic; referencia de el autor: el tráiler de Volvy's Adventure Reslimed, juguetes de plastilina). Menú ⋮ (rc_ilum = 5) o ?arcilla=1.
// Es una variante de la Iluminación 4 (pintada.js la usa como base: mismas nubes redondas, hierba y mezcla con el horizonte) con lo que SÍ se puede llevar a este juego:
//  1) LUZ ENVOLVENTE: el sol «da la vuelta» a las formas (half-lambert con 'envuelta'): terminador muy blando y poco contraste → todo parece de masa blanda.
//  2) RELLENO ALTO Y DE COLOR: hemisférica fuerte, azul claro arriba y rosado abajo → sombras suaves y con color, nunca negras.
//  3) BRILLO DE GOMA: un especular ANCHO y TENUE (Blinn, brillo bajo) sumado a todo lo que usa el cálculo de luz de Three. No es un material nuevo: no cuesta fps.
//  4) Colores algo más limpios (cielo más saturado, menos neblina de horizonte).
// NO incluido (y por qué): formas gordas con bisel (hay que modelar), huellas/bultitos (el normal map grande salió como camuflaje) y desenfoque de fondo (postproceso, vigilar el móvil).
// Ajustes rápidos: ARCILLA_CFG.
const _q = new URLSearchParams(location.search); let _g = null; try { _g = localStorage.getItem('rc_ilum'); } catch (e) {}
export const ARCILLA = _q.get('arcilla') === '1' || (_q.get('arcilla') === null && _g === '5' && _q.get('anime') !== '1' && _q.get('otth') !== '1' && _q.get('botw') !== '1' && _q.get('pintada') !== '1');

export const ARCILLA_CFG = {
  hora: 13,
  sunColor: 0xfff1d6, sunI: 1.85,                          // sol más suave que la 4 (2,4)
  hemiSky: 0x8fb8ff, hemiGround: 0xe0a4c4, hemiI: 1.85,    // relleno alto: sombras claras, azul arriba y rosado abajo
  skyTop: 0x1a6af0, skyMid: 0x59b0ff, skyHorizon: 0xdff2ff,
  exposure: 1.0,
  envuelta: 0.55,                                          // 0 = luz normal; 1 = media vuelta completa (muy plano)
  brilloColor: 0xfff4e0, brilloFuerza: 0.2, brilloDuro: 14, // especular de goma: fuerza (0 = sin brillo) y dureza (menos = más ancho)
  hazeColor: 0xd8ecfa, hazeAmt: 0.4, hazeDesde: 0.2,
  nubeEmisiva: 0x8a98ad,
};

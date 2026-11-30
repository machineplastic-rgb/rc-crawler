// ESTILO ANIME DE VERANO (30-nov, prueba pedida por Marcos): día soleado japonés tipo Makoto Shinkai / Ghibli. Se activa con  ?anime=1  (sin el parámetro el juego queda como siempre).
// Qué hace:
//  1) CEL-SHADING: la luz directa del sol se corta en 3 tonos duros (sol pleno / tono medio / sombra) en TODOS los materiales (terreno, rocas, coche, puente...).
//     Se hace cambiando el trozo de shader que calcula la luz (ShaderChunk), así conservan sus texturas, la curvatura del mundo y la suciedad del coche.
//  2) COLOR DE LAS SOMBRAS: la luz hemisférica azul saturada (cielo) y azul-violeta (suelo) rellena las zonas sin sol: sombras frías, no grises.
//  3) SOL fuerte y cálido, cielo azul cobalto -> celeste -> blanco azulado en el horizonte, hora fija de mediodía/primera tarde.
// Ajustes rápidos: edita el objeto ANIME_CFG de abajo (colores e intensidades) y recarga.
import * as THREE from 'three';

// ILUMINACIÓN 1 = esta (anime de verano, por defecto) · ILUMINACIÓN 2 = otth.js. Se elige en el menú ⋮ (localStorage rc_ilum) o por URL: ?anime=1 / ?otth=1; ?anime=0&otth=0 = la iluminación original de antes de las pruebas.
const _qa = new URLSearchParams(location.search), _pa = _qa.get('anime'), _po = _qa.get('otth'); let _ga = null; try { _ga = localStorage.getItem('rc_ilum'); } catch (e) {}
export const ANIME = _pa === '1' || (_pa === null && _po !== '1' && _qa.get('botw') !== '1' && _ga !== '2' && _ga !== '3');

export const ANIME_CFG = {
  hora: 13.5,                    // hora fija (0 = el ciclo día/noche sigue corriendo si pones ?dia=360)
  sunColor: 0xfff8e7, sunI: 2.0,   // sol blanco cálido; sube sunI para más contraste
  hemiSky: 0x6fa8ff, hemiGround: 0x8f9ce0, hemiI: 1.7,   // color de las SOMBRAS: más intensidad = sombras más claras; menos = más oscuras
  skyTop: 0x0066cc, skyMid: 0x38b6ff, skyHorizon: 0xddf3ff,   // degradado del cielo
  // cortes del cel-shading sobre el coseno de la luz (N·L): bajo 'sombra' = sin sol; hasta 'medio' = tono medio; por encima = sol pleno
  corteSombra: 0.12, corteMedio: 0.5, tonoMedio: 0.62,
};

if (ANIME) {
  const { corteSombra: a, corteMedio: b, tonoMedio: m } = ANIME_CFG;
  const f = (n) => n.toFixed(3);
  const paso = `dotNL = dotNL < ${f(a)} ? 0.0 : ( dotNL < ${f(b)} ? ${f(m)} : 1.0 );`;
  const cambia = (chunk, buscado) => {
    const s = THREE.ShaderChunk[chunk];
    if (!s || !s.includes(buscado)) { console.warn('anime.js: no encuentro el cálculo de luz en', chunk); return; }
    THREE.ShaderChunk[chunk] = s.replace(buscado, buscado + '\n\t' + paso);
  };
  cambia('lights_lambert_pars_fragment', 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );');
  cambia('lights_physical_pars_fragment', 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );');
}

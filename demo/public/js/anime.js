// ESTILO ANIME DE VERANO (30-nov, prueba pedida por el autor): día soleado japonés tipo Makoto Shinkai / Ghibli. Se activa con  ?anime=1  (sin el parámetro el juego queda como siempre).
// Qué hace:
//  1) CEL-SHADING: la luz directa del sol se corta en 3 tonos duros (sol pleno / tono medio / sombra) en TODOS los materiales (terreno, rocas, coche, puente...).
//     Se hace cambiando el trozo de shader que calcula la luz (ShaderChunk), así conservan sus texturas, la curvatura del mundo y la suciedad del coche.
//  2) COLOR DE LAS SOMBRAS: la luz hemisférica azul saturada (cielo) y azul-violeta (suelo) rellena las zonas sin sol: sombras frías, no grises.
//  3) SOL fuerte y cálido, cielo azul cobalto -> celeste -> blanco azulado en el horizonte, hora fija de mediodía/primera tarde.
// Ajustes rápidos: edita el objeto ANIME_CFG de abajo (colores e intensidades) y recarga.
import * as THREE from 'three';

// ILUMINACIÓN 1 = esta (anime de verano, por defecto) · ILUMINACIÓN 2 = otth.js. Se elige en el menú ⋮ (localStorage rc_ilum) o por URL: ?anime=1 / ?otth=1; ?anime=0&otth=0 = la iluminación original de antes de las pruebas.
const _qa = new URLSearchParams(location.search), _pa = _qa.get('anime'), _po = _qa.get('otth'); let _ga = null; try { _ga = localStorage.getItem('rc_ilum'); } catch (e) {}
export const ANIME = _pa === '1' || (_pa === null && _po !== '1' && _qa.get('botw') !== '1' && _qa.get('pintada') !== '1' && _qa.get('arcilla') !== '1' && _ga !== '5' && _ga !== '2' && _ga !== '3' && _ga !== '4');

export const ANIME_CFG = {
  hora: 13.5,                    // hora fija (0 = el ciclo día/noche sigue corriendo si pones ?dia=360)
  sunColor: 0xfff8e7, sunI: 2.0,   // sol blanco cálido; sube sunI para más contraste
  hemiSky: 0x6fa8ff, hemiGround: 0x8f9ce0, hemiI: 1.7,   // color de las SOMBRAS: más intensidad = sombras más claras; menos = más oscuras
  skyTop: 0x0450e6, skyMid: 0x0a82ff, skyHorizon: 0x3fb0ff,   // degradado del cielo: azul INTENSO de arriba abajo (1-dic, referencia de nubes de el autor; antes 0066cc → 38b6ff → ddf3ff)
  // ATARDECER JAPONÉS (1-dic, referencia de el autor: cúmulos naranja-rosa-violeta sobre azul índigo). Se mezcla con la paleta de verano según lo bajo que esté el sol (0 con el sol alto → 1 con el sol a ras)
  // y en OTOÑO se queda siempre en 'otonoBase'. Cielo: índigo arriba → rosa magenta en medio → naranja en el horizonte; el sol y el relleno de las sombras se tiñen de naranja y violeta.
  ocaso: { top: 0x32469e, mid: 0xc4639a, hor: 0xffa14f, sun: 0xff8a3d, hemiSky: 0xa87fd0, hemiGround: 0xe0885f,
           solAlto: 36, solBajo: 14,        // elevación del sol en grados: por encima de 'solAlto' no hay atardecer; por debajo de 'solBajo' es completo
           otonoBase: 0.85 },               // en otoño la paleta cálida nunca baja de esto, ni a mediodía
  // cortes del cel-shading sobre el coseno de la luz (N·L): bajo 'sombra' = sin sol; hasta 'medio' = tono medio; por encima = sol pleno
  corteSombra: 0.12, corteMedio: 0.5, tonoMedio: 0.62,
};

if (ANIME) {
  const { corteSombra: a, corteMedio: b, tonoMedio: m } = ANIME_CFG;
  const f = (n) => n.toFixed(3);
  // solo el SOL va a tres tonos: con los faros (luz puntual) los escalones dibujaban un círculo de borde duro en el suelo (12-dic)
  const paso = `\n#if NUM_DIR_LIGHTS > 0\n\tif ( dot( directLight.direction, directionalLights[ 0 ].direction ) > 0.9999 ) dotNL = dotNL < ${f(a)} ? 0.0 : ( dotNL < ${f(b)} ? ${f(m)} : 1.0 );\n#endif\n`;
  const cambia = (chunk, buscado) => {
    const s = THREE.ShaderChunk[chunk];
    if (!s || !s.includes(buscado)) { console.warn('anime.js: no encuentro el cálculo de luz en', chunk); return; }
    THREE.ShaderChunk[chunk] = s.replace(buscado, buscado + '\n\t' + paso);
  };
  cambia('lights_lambert_pars_fragment', 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );');
  cambia('lights_physical_pars_fragment', 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );');
}

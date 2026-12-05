// ILUMINACIÓN 4: «PINTADA» (1-dic; referencias de el autor: Caravan SandWitch, Natsu-Mon, Shin-chan: mi verano con el profesor). Se elige en el menú ⋮ (rota 1 → 2 → 4) o con ?pintada=1.
// Lo que comparten las referencias, y lo que hace aquí:
//  1) SOMBRA DE OTRO COLOR, no solo más oscura: sol cálido crema y relleno hemisférico azul-violeta saturado → lo iluminado es cálido y la sombra fría.
//  2) SOMBREADO SUAVE «de gouache»: la luz del sol sigue una rampa suave (sin bandas duras como la Iluminación 1) que aplana un poco las superficies y deja el terminador blando.
//  3) PERSPECTIVA ATMOSFÉRICA POR COLOR: lo lejano se mezcla con el color pálido del horizonte según la distancia (no es niebla: es compatible con la curvatura del mundo).
//  4) CIELO cobalto → celeste → casi blanco en el horizonte, y NUBES redondas (cúmulos) con la base fría por el relleno azul.
// Ajustes rápidos: PINTADA_CFG. La mezcla del horizonte vive en curvedWorld.js (uniformes uHaze*); se apaga con hazeAmt = 0.
import * as THREE from 'three';
import { curveUniforms } from './curvedWorld.js';

const _q = new URLSearchParams(location.search); let _g = null; try { _g = localStorage.getItem('rc_ilum'); } catch (e) {}
export const PINTADA = _q.get('pintada') === '1' || (_q.get('pintada') === null && _g === '4' && _q.get('anime') !== '1' && _q.get('otth') !== '1' && _q.get('botw') !== '1');

export const PINTADA_CFG = {
  hora: 13,
  sunColor: 0xfff0cf, sunI: 2.4,                           // sol crema, algo más fuerte que la Iluminación 1 para que las sombras proyectadas se lean
  hemiSky: 0x5b8cff, hemiGround: 0x9a78d8, hemiI: 1.25,    // relleno azul-violeta: el COLOR de las sombras (menos intensidad = sombras más marcadas)
  skyTop: 0x0a4fd0, skyMid: 0x3d9bf0, skyHorizon: 0xd6eaf8,
  exposure: 1.0,
  // rampa del sol sobre N·L: 0 por debajo de 'rampaA', 1 por encima de 'rampaB' (suave entre medias)
  rampaA: 0.0, rampaB: 0.62,
  // perspectiva atmosférica: color del horizonte (sRGB), cuánto se mezcla en lo más lejano (0-1) y desde qué fracción de la distancia del horizonte empieza
  hazeColor: 0xcfe4f6, hazeAmt: 0.62, hazeDesde: 0.14,
  nubeEmisiva: 0x6f7f95,                                   // cúmulos: poca luz propia → la base se enfría con el relleno azul
};

if (PINTADA) {
  const C = PINTADA_CFG, f = (n) => n.toFixed(3);
  const rampa = `dotNL = smoothstep( ${f(C.rampaA)}, ${f(C.rampaB)}, dotNL );`;
  const buscado = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  for (const chunk of ['lights_lambert_pars_fragment', 'lights_physical_pars_fragment']) {
    const s = THREE.ShaderChunk[chunk];
    if (s && s.includes(buscado)) THREE.ShaderChunk[chunk] = s.replace(buscado, buscado + '\n\t' + rampa); else console.warn('pintada.js: no encuentro el cálculo de luz en', chunk);
  }
  // el color de mezcla va en sRGB (la mezcla se hace sobre el color final de pantalla)
  curveUniforms.uHazeColor.value.set(((C.hazeColor >> 16) & 255) / 255, ((C.hazeColor >> 8) & 255) / 255, (C.hazeColor & 255) / 255);
  curveUniforms.uHazeP.value.set(C.hazeDesde, 1, C.hazeAmt);   // x = fracción de inicio, y = (se recalcula con el horizonte), z = cantidad
}

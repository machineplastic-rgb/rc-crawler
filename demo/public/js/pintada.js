// ILUMINACIÓN 4: «PINTADA» (1-dic; referencias de el autor: Caravan SandWitch, Natsu-Mon, Shin-chan: mi verano con el profesor). Se elige en el menú ⋮ (rota 1 → 2 → 4) o con ?pintada=1.
// Lo que comparten las referencias, y lo que hace aquí:
//  1) SOMBRA DE OTRO COLOR, no solo más oscura: sol cálido crema y relleno hemisférico azul-violeta saturado → lo iluminado es cálido y la sombra fría.
//  2) SOMBREADO SUAVE «de gouache»: la luz del sol sigue una rampa suave (sin bandas duras como la Iluminación 1) que aplana un poco las superficies y deja el terminador blando.
//  3) PERSPECTIVA ATMOSFÉRICA POR COLOR: lo lejano se mezcla con el color pálido del horizonte según la distancia (no es niebla: es compatible con la curvatura del mundo).
//  4) CIELO cobalto → celeste → casi blanco en el horizonte, y NUBES redondas (cúmulos) con la base fría por el relleno azul.
// Ajustes rápidos: PINTADA_CFG. La mezcla del horizonte vive en curvedWorld.js (uniformes uHaze*); se apaga con hazeAmt = 0.
import * as THREE from 'three';
import { curveUniforms } from './curvedWorld.js';
import { ARCILLA, ARCILLA_CFG } from './arcilla.js';

const _q = new URLSearchParams(location.search); let _g = null; try { _g = localStorage.getItem('rc_ilum'); } catch (e) {}
export const PINTADA = ARCILLA || _q.get('pintada') === '1' || (_q.get('pintada') === null && _g === '4' && _q.get('anime') !== '1' && _q.get('otth') !== '1' && _q.get('botw') !== '1');

const PINTADA_BASE = {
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

export const PINTADA_CFG = ARCILLA ? { ...PINTADA_BASE, ...ARCILLA_CFG } : PINTADA_BASE;   // 9-dic: la Iluminación 5 (arcilla.js) reutiliza todo esto con otros valores

if (PINTADA) {
  const C = PINTADA_CFG, f = (n) => n.toFixed(3);
  // arcilla: luz envolvente (half-lambert generalizado) en vez de la rampa de la 4
  const rampaPintada = `dotNL = smoothstep( ${f(C.rampaA)}, ${f(C.rampaB)}, dotNL );`;   // la envolvente solo va en Lambert: en los físicos (coche, neumáticos) dispara el especular
  const rampa = ARCILLA ?`dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + ${f(C.envuelta)} ) / ( 1.0 + ${f(C.envuelta)} ) ); dotNL = dotNL * dotNL * ( 3.0 - 2.0 * dotNL );` : `dotNL = smoothstep( ${f(C.rampaA)}, ${f(C.rampaB)}, dotNL );`;
  const buscado = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  for (const chunk of ['lights_lambert_pars_fragment', 'lights_physical_pars_fragment']) {
    const s = THREE.ShaderChunk[chunk];
    if (s && s.includes(buscado)) THREE.ShaderChunk[chunk] = s.replace(buscado, buscado + '\n\t' + (ARCILLA && chunk.includes('physical') ? rampaPintada : rampa)); else console.warn('pintada.js: no encuentro el cálculo de luz en', chunk);
  }
  // el color de mezcla va en sRGB (la mezcla se hace sobre el color final de pantalla)
  curveUniforms.uHazeColor.value.set(((C.hazeColor >> 16) & 255) / 255, ((C.hazeColor >> 8) & 255) / 255, (C.hazeColor & 255) / 255);
  curveUniforms.uHazeP.value.set(C.hazeDesde, 1, C.hazeAmt);   // x = fracción de inicio, y = (se recalcula con el horizonte), z = cantidad
}
// ARCILLA: brillo de goma = especular Blinn ancho y tenue, sumado al final de la iluminación (los materiales Lambert no tienen especular propio). Como en botw.js (luz de borde), usa la primera luz direccional.
if (ARCILLA && ARCILLA_CFG.brilloFuerza > 0) {
  const C = ARCILLA_CFG, f = (n) => n.toFixed(3), bc = new THREE.Color(C.brilloColor);
  const fin = THREE.ShaderChunk.lights_fragment_end;
  const brillo = `\n#if NUM_DIR_LIGHTS > 0\n{ vec3 hh = normalize( directionalLights[ 0 ].direction + geometryViewDir ); float sp = pow( saturate( dot( geometryNormal, hh ) ), ${f(C.brilloDuro)} ) * smoothstep( 0.05, 0.5, dot( geometryNormal, directionalLights[ 0 ].direction ) );\n reflectedLight.directDiffuse += vec3( ${f(bc.r)}, ${f(bc.g)}, ${f(bc.b)} ) * sp * ${f(C.brilloFuerza)}; }\n#endif\n`;
  if (fin !== undefined) THREE.ShaderChunk.lights_fragment_end = fin + brillo; else console.warn('arcilla: no existe lights_fragment_end');
}

// ILUMINACIÓN 3: PICTÓRICA ESTILO «BREATH OF THE WILD» (30-nov, prueba pedida por el autor). Se elige en el menú ⋮ (Iluminación 3) o con ?botw=1.
// Qué hace:
//  1) LUZ SUAVE Y PASTEL: sol crema 1,9, relleno hemisférico alto (sombras luminosas, nunca negras), cielo azul -> turquesa -> crema, ACES 1,05, sin niebla.
//  2) CEL-SHADING SUAVE (gouache): el sol se corta en bandas pero con el borde difuminado (no corte digital) en TODOS los materiales (se cambia el cálculo de luz en ShaderChunk).
//  3) LUZ DE BORDE (Fresnel): brillo dorado-blanco en los contornos que miran al sol, para que el coche y las rocas se lean bien en pantalla pequeña.
//  4) HIERBA con brillo en las puntas que se inclinan hacia el sol (es la de otth.js con otros colores).
// CONSTANTES: BOTW_CFG (luz, cielo, hierba, bandas y borde). Recarga tras cambiarlas.
import * as THREE from 'three';
import { OTTH_CFG } from './otth.js';

const _q = new URLSearchParams(location.search), _pb = _q.get('botw'); let _gb = null; try { _gb = localStorage.getItem('rc_ilum'); } catch (e) {}
export const BOTW = _pb === '1' || (_pb === null && _gb === '3' && _q.get('anime') !== '1' && _q.get('otth') !== '1' && _q.get('pintada') !== '1');   // 1-dic: otra vez en el menú, para comparar las 4 iluminaciones

export const BOTW_CFG = {
  ...OTTH_CFG,
  hora: 12.5,
  sunColor: 0xfff4d8, sunI: 1.9,
  hemiSky: 0x7cc4fa, hemiGround: 0x938d6b, hemiI: 0.9,       // relleno alto: sube para sombras más claras
  skyTop: 0x4a90e2, skyMid: 0x8ce0f3, skyHorizon: 0xfdfbf2,
  exposure: 1.05,
  colorBase: 0x58702c, colorPunta: 0x6fbf45, brillo: 0.4,      // hierba: base oliva -> punta verde pradera; brillo = fuerza del reflejo solar en las puntas
  // bandas del sol (sobre N·L): sombra bajo 'a', tono medio hasta 'b', sol pleno por encima; 'suave' = anchura del difuminado
  bandaA: 0.12, bandaB: 0.5, tonoMedio: 0.6, suave: 0.09,
  rimColor: 0xfff9e6, rimFuerza: 0.5,                          // luz de borde: color y fuerza (0 = sin borde)
};

if (BOTW) {
  const C = BOTW_CFG, f = (n) => n.toFixed(3), rc = new THREE.Color(C.rimColor);
  const banda = `dotNL = smoothstep( ${f(C.bandaA - C.suave)}, ${f(C.bandaA + C.suave)}, dotNL ) * ${f(C.tonoMedio)} + smoothstep( ${f(C.bandaB - C.suave)}, ${f(C.bandaB + C.suave)}, dotNL ) * ${f(1 - C.tonoMedio)};`;
  const buscado = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  for (const chunk of ['lights_lambert_pars_fragment', 'lights_physical_pars_fragment']) {
    const s = THREE.ShaderChunk[chunk];
    if (s && s.includes(buscado)) THREE.ShaderChunk[chunk] = s.replace(buscado, buscado + '\n\t' + banda); else console.warn('botw.js: no encuentro el cálculo de luz en', chunk);
  }
  // luz de borde: al final de la iluminación, brillo Fresnel en los bordes que miran hacia el sol
  const fin = THREE.ShaderChunk.lights_fragment_end;
  const rim = `\n#if NUM_DIR_LIGHTS > 0\n{ float nv = saturate( dot( geometryNormal, geometryViewDir ) ); float rim = pow( 1.0 - nv, 3.0 ) * smoothstep( -0.1, 0.6, dot( geometryNormal, directionalLights[ 0 ].direction ) + 0.25 );\n reflectedLight.directDiffuse += vec3( ${f(rc.r)}, ${f(rc.g)}, ${f(rc.b)} ) * rim * ${f(C.rimFuerza)}; }\n#endif\n`;
  if (fin !== undefined) THREE.ShaderChunk.lights_fragment_end = fin + rim; else console.warn('botw.js: no existe lights_fragment_end');
}

// PALETA (4-dic, el autor: «copiar la paleta anime» y dejar solo dos: la nueva y la de antes). Solo en el mundo en bruto; public/ no se toca.
// «antes» = la iluminación anime de verano tal cual. «nuevo» = misma luz, pero en VERANO cambian cielo, hierba, tierra y luz de relleno
// (referencias de campo de verano japonés en anime: verde fresco, tierra de arena clara, cielo cobalto que aclara en el horizonte).
import * as THREE from 'three';
import { ANIME_CFG } from '../public/js/anime.js';
import { PALETAS } from '../public/js/hierbaAnime.js';
import { seasonUniforms } from '../public/js/world.js';

const q = new URLSearchParams(location.search).get('look');
export const LOOK = q === 'nuevo' ? 'nuevo' : 'antes';      // 5-dic, el autor: fijo el anime de antes (el nuevo solo con ?look=nuevo)
export const NOMBRE_LOOK = { antes: 'Anime de antes', nuevo: 'Anime nuevo' };

const hex = (c) => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };
const NUEVO = {
  cielo: { skyTop: 0x1260d6, skyMid: 0x2f9df0, skyHorizon: 0xbdeaff, sunColor: 0xfff5d6, hemiSky: 0x78bdff, hemiGround: 0x86c4b4 },
  hierba: { A0: hex(0x4fa62c), A1: hex(0xc2e23e), B: hex(0x14573f), grad: 0.85 },
  tinteH: [0.66, 1.14, 0.8], tinteT: [2.15, 2.05, 1.3],
};
const ORIGINAL = { cielo: Object.fromEntries(Object.keys(NUEVO.cielo).map((k) => [k, ANIME_CFG[k]])), hierba: PALETAS.verano };

// antes de cambiar de estación: lo que leen el cielo y la hierba
export function prepararPaleta(estacion) {
  const si = LOOK === 'nuevo' && estacion === 'verano';
  Object.assign(ANIME_CFG, si ? NUEVO.cielo : ORIGINAL.cielo);
  PALETAS.verano = si ? NUEVO.hierba : ORIGINAL.hierba;
}
// después de cambiar de estación: tinte del suelo pintado (el juego pone el suyo al cambiar)
export function tintarSuelo(estacion) {
  if (estacion !== 'verano') return;
  if (LOOK !== 'nuevo') { seasonUniforms.uTinteHierba.value.set(1.75, 1.12, 0.4); return; }      // 5-dic: sin manchas oliva, la hierba pintada también dorada
  seasonUniforms.uTinteHierba.value.set(...NUEVO.tinteH); seasonUniforms.uTinteTierra.value.set(...NUEVO.tinteT);
}

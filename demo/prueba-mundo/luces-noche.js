// LUCES PRO en el juego (12-dic): las del visor con los ajustes de el autor, obedeciendo a las luces del coche (faros al anochecer, freno, marcha atrás, intermitentes).
import * as THREE from 'three';
import { crearLuzFaros, LUZ_SERIE } from '../public/js/luzFaros.js';
import { crearDestelloSol } from '../public/js/destelloSol.js';
import { patchCurvature, curveUniforms } from '../public/js/curvedWorld.js';
import { carpetUniforms } from '../public/js/world.js';

const CFG = { ...LUZ_SERIE, on: true, largas: false, haz: 'cono', calido: true, charco: 60, largo: 7.5, ancho: 4, cono: 40, motas: 50,
  foco: 35, sombras: !matchMedia('(pointer: coarse)').matches,      // las sombras del faro cuestan: solo en PC
  halo: 80, brillo: 10, destello: 40, nieblaBrillo: 70, nieblaHalo: 55, nieblaSuelo: 60, nieblaAncho: 10, nieblaLargo: 5.5, trasHalo: 100, trasBrillo: 80, trasSuelo: 55 };
const SOL_FUERZA = 0.75;

export function crearLucesNoche({ model, scene, renderer, world, RAPIER, car, altura, sol }) {
  const luces = crearLuzFaros({ model, scene, parche: patchCurvature, curva: { uPlayerPos: curveUniforms.uPlayerPos, uCurvature: curveUniforms.uCurvature } });
  for (const h of model.halos) h.sp.material.visible = false;      // los halos de antes: los sustituyen estos
  const destelloSol = crearDestelloSol({ renderer });
  const tapado = (desde, hacia) => !!world.castRay(new RAPIER.Ray(desde, hacia), 250, true);
  const haciaSol = sol.position.clone();
  // LOS FAROS ALUMBRAN LA HIERBA: la hierba tiene su propio dibujo y no le llegan las luces de verdad, así que se le añade aquí (como la sombra del sol en aspecto.js)
  const { uFaroP, uFaroD, uFaroL, uFaroI, uFaroW, uHonda } = carpetUniforms, faroU = { uFaroP, uFaroD, uFaroL, uFaroI, uFaroW, uHonda }, hechos = new WeakSet(), delante = new THREE.Vector3();
  function hierba(noche) {
    const L = model.luces;
    delante.set(0, 0, 1).applyQuaternion(model.root.quaternion);
    faroU.uFaroD.value.set(delante.x, delante.z).normalize();
    faroU.uFaroP.value.copy(model.root.position).addScaledVector(delante, 1.4);
    faroU.uFaroL.value = CFG.largo * (CFG.largas ? 2.6 : 1.7);
    faroU.uFaroW.value = L.antinieblaFrontal ? 2.3 : 1;
    faroU.uFaroI.value = L.faros ? noche * (CFG.largas ? 1.15 : 1) : 0;
    for (const o of scene.children) {
      const m = o.material;
      if (!m || !m.isShaderMaterial || !o.name.startsWith('hierba_') || hechos.has(m)) continue;
      hechos.add(m);
      Object.assign(m.uniforms, faroU);
      m.vertexShader = 'uniform vec3 uFaroP; uniform vec2 uFaroD; uniform float uFaroL; uniform float uFaroW; varying float vFaro;\n' + m.vertexShader.replace('vec2 dd = wp.xz - uPlayerPos.xz;', `{ vec2 r = wp.xz - uFaroP.xz; float d = dot(r, uFaroD), l = abs(r.x * uFaroD.y - r.y * uFaroD.x), medio = (0.9 + max(d, 0.0) * 0.32) * uFaroW;
        vFaro = smoothstep(-0.3, 1.2, d) * (1.0 - smoothstep(uFaroL * 0.4, uFaroL, d)) * (1.0 - smoothstep(medio * 0.4, medio * 1.3, l)) * step(abs(wp.y - uFaroP.y), 5.0); }
      vec2 dd = wp.xz - uPlayerPos.xz;`);
      m.fragmentShader = 'uniform float uFaroI; uniform float uHonda; varying float vFaro;\n' + m.fragmentShader.replace(/\}\s*$/, `
      vec3 c0 = gl_FragColor.rgb;
      gl_FragColor.rgb = c0 * mix(vec3(1.0), vec3(0.14, 0.15, 0.24), uHonda) + (c0 * (0.7 + 0.5 * uHonda) + vec3(0.11, 0.085, 0.045)) * vFaro * uFaroI; }`);
      m.needsUpdate = true;
    }
  }
  // el botón de arriba del mando: apagadas → cortas → largas → largas y antinieblas → apagadas
  function alternar() {
    const e = model.estado, ahora = !e.nivel ? 0 : e.nivel >= 2 ? 3 : CFG.largas ? 2 : 1, sig = (ahora + 1) % 4;
    e.luces = [0, 1, 1, 2][sig]; e.nivel = e.luces; CFG.largas = sig >= 2;
    return ['Luces apagadas', 'Luces cortas', 'Luces largas', 'Largas y antinieblas'][sig];
  }
  function actualizar(camara, noche) {
    const L = model.luces, p = car.body.translation();
    hierba(noche);
    const st = { faros: L.faros, antiniebla: L.antinieblaFrontal, baca: model.halos.some((h) => h.tipo === 'baca' && h.sp.visible), freno: L.freno, atras: L.marchaAtras, izq: L.intermitente === 'izq', dcha: L.intermitente === 'dcha', emergencia: L.intermitente === 'emergencia' };
    const enAlto = p.y - altura(p.x, p.z) > 1.2;      // en un puente o una roca: la mancha va a la altura del coche, no del terreno de abajo
    CFG.foco = 35 * (1 + 1.4 * uHonda.value);      // en la noche cerrada el foco de verdad alumbra más (rocas, maderas)
    luces.actualizar(CFG, st, camara, L.t, enAlto ? () => p.y - 0.55 : altura, renderer.domElement.height, noche);
  }
  function dibujarSol(camara, noche, lluvia) {
    haciaSol.copy(sol.position).sub(sol.target.position).normalize();
    destelloSol.dibujar(camara, haciaSol, SOL_FUERZA * Math.max(0, 1 - 2 * noche) * (1 - lluvia), tapado);
  }
  return { actualizar, alternar, sol: dibujarSol };
}

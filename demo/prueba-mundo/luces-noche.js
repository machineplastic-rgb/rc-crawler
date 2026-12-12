// LUCES PRO en el juego (12-dic): las del visor con los ajustes de Marcos, obedeciendo a las luces del coche (faros al anochecer, freno, marcha atrás, intermitentes).
import { crearLuzFaros, LUZ_SERIE } from '../public/js/luzFaros.js';
import { crearDestelloSol } from '../public/js/destelloSol.js';
import { patchCurvature, curveUniforms } from '../public/js/curvedWorld.js';

const CFG = { ...LUZ_SERIE, on: true, largas: false, haz: 'cono', calido: true, charco: 60, largo: 7.5, ancho: 4, cono: 40, motas: 50,
  foco: 100, sombras: !matchMedia('(pointer: coarse)').matches,      // las sombras del faro cuestan: solo en PC, como la pintura de COOL MODE
  halo: 80, brillo: 10, destello: 40, trasHalo: 100, trasBrillo: 80, trasSuelo: 55 };
const SOL_FUERZA = 0.75;

export function crearLucesNoche({ model, scene, renderer, world, RAPIER, car, altura, sol }) {
  const luces = crearLuzFaros({ model, scene, parche: patchCurvature, curva: { uPlayerPos: curveUniforms.uPlayerPos, uCurvature: curveUniforms.uCurvature } });
  for (const h of model.halos) h.sp.material.visible = false;      // los halos de antes: los sustituyen estos
  const destelloSol = crearDestelloSol({ renderer });
  const tapado = (desde, hacia) => !!world.castRay(new RAPIER.Ray(desde, hacia), 250, true);
  const haciaSol = sol.position.clone();
  function actualizar(camara, noche) {
    const L = model.luces, p = car.body.translation();
    const st = { faros: L.faros, antiniebla: L.antinieblaFrontal, baca: model.halos.some((h) => h.tipo === 'baca' && h.sp.visible), freno: L.freno, atras: L.marchaAtras, izq: L.intermitente === 'izq', dcha: L.intermitente === 'dcha', emergencia: L.intermitente === 'emergencia' };
    const enAlto = p.y - altura(p.x, p.z) > 1.2;      // en un puente o una roca: la mancha va a la altura del coche, no del terreno de abajo
    luces.actualizar(CFG, st, camara, L.t, enAlto ? () => p.y - 0.55 : altura, renderer.domElement.height, noche);
  }
  function dibujarSol(camara, noche, lluvia) {
    haciaSol.copy(sol.position).sub(sol.target.position).normalize();
    destelloSol.dibujar(camara, haciaSol, SOL_FUERZA * Math.max(0, 1 - 2 * noche) * (1 - lluvia), tapado);
  }
  return { actualizar, sol: dibujarSol };
}

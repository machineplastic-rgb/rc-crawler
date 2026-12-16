// Las piezas de siempre, ya PINTADAS (14-dic). El visor y el editor las piden aquí; los archivos originales no cambian de forma.
import { pintar } from './pintado.js';
import * as vallas from './vallas.js';
import * as conos from './conos.js';
import * as rueda from './neumatico.js';
import * as torre from './torre.js';
import * as senales from './senal.js';
import * as banderas from './banderines.js';

const madera = (hacer, opciones) => (...a) => pintar(hacer(...a), 'madera', opciones);
const plastico = (hacer) => (...a) => pintar(hacer(...a), 'plastico');
const enValla = { clavos: 7, tamClavo: 0.15 };

export const vallaTravesanos = madera(vallas.vallaTravesanos, enValla);
export const vallaAspas = madera(vallas.vallaAspas, { ...enValla, semilla: 11 });
export const vallaTablones = madera(vallas.vallaTablones, { ...enValla, semilla: 23 });
export const vallaEstacas = madera(vallas.vallaEstacas, { ...enValla, clavos: 5, semilla: 31 });
export const vallasCircuito = madera(vallas.vallasCircuito, { ...enValla, clavos: 5 });
export const vallasMuestra = madera(vallas.vallasMuestra, { ...enValla, clavos: 5 });
export const cono = plastico(conos.cono);
export const conoTumbado = plastico(conos.conoTumbado);
export const conosMuestra = plastico(conos.conosMuestra);
export const conosEslalon = plastico(conos.conosEslalon);
export const neumatico = () => pintar(rueda.neumatico(), 'goma');
export const torreNiveles = (...a) => pintar(torre.torreNiveles(...a), 'tablas', { clavos: 16, tamClavo: 0.1, mezcla: { cuanto: 0.3, franjas: [2, 3, 4, 5] } });
export const senal = madera(senales.senal, { clavos: 2, tamClavo: 0.04 });
export const banderines = madera(banderas.banderines, { clavos: 4, tamClavo: 0.045 });
export const banderinesTramo = madera(banderas.banderinesTramo, { clavos: 3, tamClavo: 0.045 });
export const SENALES = senales.SENALES;
// pequeños: solo motas y polvo, a la escala de una bellota
export const moteado = (hacer, repite = 0.7) => (...a) => pintar(hacer(...a), 'goma', { repite });

// COLISIÓN DE LOS PINOS (13-dic): es la propia forma de la madera baja (tronco, raíces y tallos), sin ramas ni hojas.
// Cada pino marca en userData.perfil.solido cuántos vértices de su madera son tronco y base. De esos, se quedan los triángulos
// que llegan a la altura del coche (TECHO). Las raíces se pueden trepar.
// Además, cada tronco lleva una PARED vertical (no se ve): sin ella el coche trepaba por el ensanche y volcaba.
export const TECHO = 5;      // unidades (el coche mide unas 2,3 de alto)
const GORDO = 1.35, ANCHO = 2.6, CARAS = 12, ALTURAS = [-0.2, 1.1, 2.3, 3.5];      // la pared: radio del tronco x GORDO como mínimo, x ANCHO como máximo

export function mallaDura(arbol) {
  const g = arbol.children[0].geometry, p = g.attributes.position.array, idx = g.index.array, hasta = arbol.userData.perfil.solido;
  const nuevo = new Map(), pos = [], fin = [];
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]];
    if (t.some((v) => v >= hasta)) continue;
    const ys = t.map((v) => p[v * 3 + 1]);
    if (Math.min(...ys) > TECHO || Math.max(...ys) < -0.3) continue;
    for (const v of t) {
      if (!nuevo.has(v)) { nuevo.set(v, pos.length / 3); pos.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); }
      fin.push(nuevo.get(v));
    }
  }
  const { eje, radio } = arbol.userData.perfil, R = radio(1.2) * GORDO, desde = pos.length / 3;
  // la pared sale en cada lado hasta donde llega la madera a la altura del chasis y las ruedas (con un tope)
  const lados = new Array(CARAS).fill(R);
  for (let v = 0; v < hasta; v++) {
    const y = p[v * 3 + 1];
    if (y < 0.35 || y > 2.6) continue;
    const o = eje(Math.max(0.65, y)), dx = p[v * 3] - o.x, dz = p[v * 3 + 2] - o.z, d = Math.min(Math.hypot(dx, dz) + 0.1, radio(1.2) * ANCHO);
    const k = Math.round(Math.atan2(dz, dx) / (2 * Math.PI) * CARAS);
    for (const j of [k - 1, k, k + 1]) { const n = (j + 2 * CARAS) % CARAS; lados[n] = Math.max(lados[n], d); }
  }
  ALTURAS.forEach((y, i) => {
    const o = eje(Math.max(0.65, y));      // sigue la curva del tronco
    for (let k = 0; k < CARAS; k++) { const a = k * 2 * Math.PI / CARAS; pos.push(o.x + Math.cos(a) * lados[k], y, o.z + Math.sin(a) * lados[k]); }
    if (i) for (let k = 0; k < CARAS; k++) { const a = desde + (i - 1) * CARAS + k, b = desde + (i - 1) * CARAS + (k + 1) % CARAS; fin.push(a, a + CARAS, b, b, a + CARAS, b + CARAS); }
  });
  return { pos: new Float32Array(pos), idx: new Uint32Array(fin) };
}

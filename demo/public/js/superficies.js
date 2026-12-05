// SUPERFICIES Y ESTACIONES (30-nov, el autor): el mismo terreno tiene 4 estaciones —PRIMAVERA verde (la de salida), VERANO caluroso japonés, OTOÑO de hojas caídas, INVIERNO nevado—
// y cada una cambia cómo agarra el suelo. Aquí solo hay FÍSICA (agarre, resistencia a rodar, agarre lateral); el color/luz/agua por estación vendrá después.
// at(x, z) devuelve la superficie bajo una rueda: { tipo, grip, rod, lat, vel }  (vel = fracción de la velocidad máxima)
//   grip = multiplicador del agarre de la rueda · rod = resistencia a rodar (freno de rueda extra, como el "drag" de la marcha) · lat = multiplicador del agarre lateral
// Tipos: hierba, tierra (camino), barro (orillas húmedas y charcos del camino), roca (pendiente fuerte), hielo (invierno: orillas y charcos helados).
export const ESTACIONES = ['primavera', 'verano', 'otono', 'invierno'];

export const SUPERFICIES = {
  primavera: {   // terreno húmedo: lo difícil es el barro de las orillas y los charcos del camino
    hierba: { grip: 0.85, rod: 1.5, lat: 0.9 }, tierra: { grip: 0.9, rod: 2.2, lat: 0.85 },
    barro: { grip: 0.5, rod: 7, lat: 0.55 }, roca: { grip: 1.05, rod: 0.8, lat: 1.0 }, hielo: { grip: 0.5, rod: 7, lat: 0.55 },   // sin hielo: el hielo cae en barro
  },
  verano: {      // seco y caluroso: todo agarra, el barro es una costra
    hierba: { grip: 1.0, rod: 1.0, lat: 1.0 }, tierra: { grip: 1.1, rod: 0.8, lat: 1.05 },
    barro: { grip: 0.85, rod: 2.5, lat: 0.85 }, roca: { grip: 1.2, rod: 0.6, lat: 1.1 }, hielo: { grip: 0.85, rod: 2.5, lat: 0.85 },
  },
  otono: {       // hojas mojadas: resbala la hierba y el camino, el barro vuelve
    hierba: { grip: 0.7, rod: 1.8, lat: 0.75 }, tierra: { grip: 0.8, rod: 2.6, lat: 0.8 },
    barro: { grip: 0.45, rod: 7.5, lat: 0.5 }, roca: { grip: 0.85, rod: 0.8, lat: 0.85 }, hielo: { grip: 0.45, rod: 7.5, lat: 0.5 },
  },
  invierno: {    // nieve que frena y hielo que no agarra
    hierba: { grip: 0.55, rod: 5.5, lat: 0.6 }, tierra: { grip: 0.5, rod: 5, lat: 0.55 },
    barro: { grip: 0.35, rod: 4, lat: 0.4 }, roca: { grip: 0.65, rod: 1.5, lat: 0.65 }, hielo: { grip: 0.18, rod: 0.8, lat: 0.2 },
  },
};

// ruido de manchas determinista (sin estado) para los charcos: valor 0..1
const hash = (ix, iz) => { let n = (ix * 374761393 + iz * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function manchas(x, z, esc) {
  const gx = x / esc, gz = z / esc, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz;
}

// h, slopeAt, dRiver, pathDistance, PATH_W: los de realWorld.js (`utils`)
export function createSurfaceField({ h, slopeAt, dRiver, pathDistance, PATH_W, estacion = 'primavera' }) {
  let est = SUPERFICIES[estacion] ? estacion : 'primavera', mojado = 0;   // mojado 0..1 = lluvia
  const out = { tipo: 'hierba', grip: 1, rod: 0, lat: 1, vel: 1 };
  function tipoEn(x, z) {
    const y = h(x, z), pend = slopeAt(x, z);
    if (pend > 0.8) return 'roca';                                   // ≈ 39°: piedra y tierra pelada
    const nearRiver = dRiver(x, z) < 12 && y < 1.5;                  // orilla baja y mojada
    const camino = pathDistance(x, z) < PATH_W * 0.35;
    if (nearRiver) return est === 'invierno' && manchas(x, z, 3) > 0.45 ? 'hielo' : 'barro';
    if (camino) { const m = manchas(x, z, 6); return m > 0.72 - 0.22 * mojado ? (est === 'invierno' ? 'hielo' : 'barro') : 'tierra'; }   // charcos en el camino
    return 'hierba';
  }
  return {
    get estacion() { return est; },
    setEstacion(e) { if (SUPERFICIES[e]) est = e; },
    setMojado(v) { mojado = Math.max(0, Math.min(1, v)); },
    at(x, z) {
      const t = tipoEn(x, z), s = SUPERFICIES[est][t];
      const mj = t === 'roca' ? 0.12 : 0.2;   // la lluvia resbala
      out.tipo = t; out.grip = s.grip * (1 - mj * mojado); out.rod = s.rod * (1 + 0.4 * mojado); out.lat = s.lat * (1 - mj * mojado);
      out.vel = Math.min(1, Math.max(0.5, 0.3 + 0.9 * out.grip - 0.02 * out.rod));   // velocidad máxima posible: el barro y la nieve no dejan correr
      return out;
    },
  };
}

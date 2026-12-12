// CAÍDAS (5-dic, el autor): «un sonido de cuando se cae, dependiendo de la altura o de dónde (madera, agua, rocas) y otro al aparecer, como de las amortiguaciones».
// Se mira a cada paso de física la velocidad con la que cae el coche; cuando algo la frena, suena según lo que hay debajo y lo fuerte que venía.
const MINIMA = 2.9, MAXIMA = 11;      // velocidad de caída: ~0,3 u de altura el golpecito más flojo, ~5 u el más fuerte

export function crearGolpes({ RAPIER, world, car, sonido, terreno, rocas, nivelAgua, alCaer = null }) {
  const rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  let pico = 0, mojado = false, espera = 0, aparece = 0;
  const E = { ultimo: null };

  // qué hay debajo: roca (formas convexas), terreno (según lo que pisan las ruedas) o madera (tablas, troncos, pasarelas)
  function suelo(p) {
    Object.assign(rayo.origin, { x: p.x, y: p.y + 0.3, z: p.z });
    const h = world.castRay(rayo, 4, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, car.body);
    const c = h?.collider;
    if (c && (rocas.has(c.handle) || c.shape.type === RAPIER.ShapeType.ConvexPolyhedron)) return 'roca';
    if (c && c.handle !== terreno) return 'madera';
    return (car.surfaces || []).filter((s) => s === 'roca').length >= 2 ? 'roca' : 'tierra';
  }
  const sonar = (tipo, fuerza) => { E.ultimo = { tipo, fuerza: +fuerza.toFixed(2) }; sonido.golpe(tipo, fuerza); };

  return {
    estado: E,
    aparecer() { aparece = 3; pico = 0; mojado = false; },      // tras colocar el coche: su primer apoyo suena a amortiguadores
    paso(dt) {
      const p = car.body.translation(), vy = car.body.linvel().y;
      espera = Math.max(0, espera - dt);
      let apoyos = 0; for (let w = 0; w < 4; w++) if (car.vc.wheelIsInContact(w)) apoyos++;
      if (aparece > 0) {
        aparece -= dt; pico = 0;
        if (apoyos >= 2) { aparece = 0; espera = 0.6; E.ultimo = { tipo: 'amortiguadores' }; sonido.amortiguar(); alCaer?.(0.4); }
        return;
      }
      const agua = nivelAgua(p.x, p.z), dentro = agua > -50 && p.y - 0.5 < agua;
      if (dentro && !mojado && pico > 1.5 && !espera) { sonar('agua', Math.min(1, (pico - 1.5) / 6)); espera = 0.6; pico = 0; }
      mojado = dentro;
      if (vy < -1.2) pico = Math.max(pico, -vy);
      else if (vy > -0.7) {      // la caída se ha frenado
        if (pico > 2.2 && !dentro && apoyos > 0) { const f = Math.min(1, (pico - 2.2) / 5); alCaer?.(f); if (f > 0.25) sonido.amortiguar(); }      // rebote de la carrocería
        if (pico > MINIMA && !espera && !dentro) { sonar(suelo(p), Math.min(1, (pico - MINIMA) / (MAXIMA - MINIMA))); espera = 0.35; }
        pico = 0;
      }
    },
  };
}

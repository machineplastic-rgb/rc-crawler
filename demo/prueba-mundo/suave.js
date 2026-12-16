// COCHE SUAVE (8-dic). Las físicas van a 120 pasos por segundo y la pantalla a lo que pueda: un fotograma cae a veces tras 1, 2 o 3 pasos
// y el coche y la cámara avanzan a saltitos desiguales. Aquí se dibuja el coche ENTRE los dos últimos pasos, según el tiempo que sobra.
// Solo cambia lo que se ve: mientras se dibuja, car.body.translation()/rotation() dan la postura intermedia; las físicas no se tocan.
export function crearSuave(car) {
  const body = car.body;
  let si = new URLSearchParams(location.search).get('suave') !== '0';
  try { if (localStorage.getItem('rc_suave') === '0') si = false; } catch (e) {}
  let p0 = body.translation(), q0 = body.rotation();
  return {
    get si() { return si; },
    alternar() { si = !si; try { localStorage.setItem('rc_suave', si ? '1' : '0'); } catch (e) {} return si; },
    // justo antes de cada paso de físicas
    guardar() { p0 = body.translation(); q0 = body.rotation(); },
    // alfa: 0 = paso anterior, 1 = paso actual
    dibujar(alfa, pintar) {
      if (!si || alfa >= 1) return pintar();
      const p1 = body.translation(), q1 = body.rotation();
      const giro = q0.x * q1.x + q0.y * q1.y + q0.z * q1.z + q0.w * q1.w, s = giro < 0 ? -1 : 1;
      // si el coche se ha recolocado (caída, levantar, reiniciar) no se mezcla: saldría volando por en medio
      if ((p1.x - p0.x) ** 2 + (p1.y - p0.y) ** 2 + (p1.z - p0.z) ** 2 > 1 || Math.abs(giro) < 0.95) return pintar();
      const mezcla = (a, b) => a + (b - a) * alfa;
      const p = { x: mezcla(p0.x, p1.x), y: mezcla(p0.y, p1.y), z: mezcla(p0.z, p1.z) };
      const q = { x: mezcla(q0.x * s, q1.x), y: mezcla(q0.y * s, q1.y), z: mezcla(q0.z * s, q1.z), w: mezcla(q0.w * s, q1.w) };
      const n = Math.hypot(q.x, q.y, q.z, q.w); q.x /= n; q.y /= n; q.z /= n; q.w /= n;
      body.translation = () => ({ ...p }); body.rotation = () => ({ ...q });
      try { pintar(); } finally { delete body.translation; delete body.rotation; }
    },
  };
}

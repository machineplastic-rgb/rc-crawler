// MENÚ Y ENTRADA DE LA DEMO (5-dic, el autor): menú con explicación; al pulsar JUGAR, pantalla en negro con el motor y
// «EL BOSQUE · SAITAMA 19XX»; fundido mientras el coche llega y para junto a la segunda bellota, encarado a la pista de madera.
// El coche va con sus físicas de verdad, siguiendo un recorrido fijo. Un toque salta la entrada. ?directo=1 quita todo esto.
import * as THREE from 'three';

const RUTA = [[-20.9, 168.7], [-22.2, 163], [-22.8, 157], [-23, 151], [-23.5, 146.5], [-24.5, 143], [-26.3, 140.6], [-28.8, 139.3], [-31, 138.6]];
const MIRAR_FINAL = [-35.5, 137.3];                  // salida de la pista de madera
const CAMARA = [-25.6, 1.6, 149];                    // x, altura sobre el suelo, z: baja y a un lado del camino
const NEGRO = 3.2, FUNDIDO = 1.8, VEL = 4.2, MEZCLA = 1.8;      // segundos y m/s

export function crearIntro({ car, sonido, altura, colocar, alTerminar }) {
  const pts = new THREE.CatmullRomCurve3(RUTA.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(90);
  const fin = pts.at(-1), yawFin = Math.atan2(MIRAR_FINAL[0] - fin.x, MIRAR_FINAL[1] - fin.z);
  const poner = (p, yaw) => colocar({ x: p.x, y: altura(p.x, p.z) + 1.2, z: p.z, yaw });
  const inicio = () => poner(pts[0], Math.atan2(pts[3].x - pts[0].x, pts[3].z - pts[0].z));

  const css = document.createElement('style');
  css.textContent = `
  body.intro :is(#info,#barra,#msg,#aviso,#mapa,#menu,.mando) { opacity:0 !important; pointer-events:none !important; }
  body.intro .mando * { pointer-events:none !important; }
  #info,#barra,.mando { transition:opacity .8s; }
  #telon { position:fixed; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#fff; font-family:Helvetica,Arial,sans-serif; touch-action:none; }
  #telon { z-index:51; display:none; }
  #telon .negro { position:absolute; inset:0; background:#000; }
  #telon .rot { position:relative; text-transform:uppercase; font-weight:700; opacity:0; }
  #telon .tit { font-size:clamp(42px,9vw,116px); line-height:1.04; }
  #telon .sub { font-size:clamp(21px,3.6vw,40px); letter-spacing:.03em; margin-top:8px; }
  #telon .saltar { position:absolute; bottom:max(16px,env(safe-area-inset-bottom)); font-size:12px; opacity:.45; }`;
  document.head.appendChild(css);

  const portada = document.getElementById('portada');      // está en index.html: se ve desde el primer momento
  const telon = document.createElement('div'); telon.id = 'telon';
  telon.innerHTML = '<div class="negro"></div><div class="rot"><div class="tit">El bosque</div><div class="sub">Saitama 19XX · Verano</div></div><div class="saltar">Toca para saltar</div>';
  document.body.append(telon);
  document.body.classList.add('intro');
  const negro = telon.querySelector('.negro'), rot = telon.querySelector('.rot'), pie = telon.querySelector('.saltar');

  let fase = 'menu', t = 0, k = 0, quieto = 0, tMezcla = 0;
  const desde = new THREE.Vector3();
  const camPos = new THREE.Vector3(CAMARA[0], altura(CAMARA[0], CAMARA[2]) + CAMARA[1], CAMARA[2]), ojo = new THREE.Object3D(), mira = new THREE.Vector3();
  inicio();

  portada.querySelector('button').addEventListener('click', () => {
    sonido.iniciar(); portada.remove(); telon.style.display = 'flex'; fase = 'negro'; t = 0; car.setGear(1); inicio();
  });
  function acabar(saltada) {
    if (fase === 'mezcla' || fase === 'fin') return;
    if (saltada) { poner(fin, yawFin); fase = 'fin'; } else { fase = 'mezcla'; tMezcla = 0; }
    car.setGear(1); telon.remove(); document.body.classList.remove('intro'); alTerminar();
  }
  const saltar = () => { if ((fase === 'negro' || fase === 'viaje') && t > 0.5) acabar(true); };
  telon.addEventListener('pointerdown', (e) => { e.preventDefault(); saltar(); });
  addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') saltar(); });

  // piloto: apunta a un punto del recorrido unos metros por delante y frena al llegar
  function piloto() {
    const p = car.body.translation(), q = car.body.rotation(), yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    while (k < pts.length - 1 && Math.hypot(pts[k].x - p.x, pts[k].z - p.z) < 3) k++;
    const queda = Math.hypot(fin.x - p.x, fin.z - p.z), pasado = k === pts.length - 1 && queda < 0.9;
    const err = Math.atan2(pts[k].x - p.x, pts[k].z - p.z) - yaw, giro = Math.atan2(Math.sin(err), Math.cos(err));
    const quiero = pasado ? 0 : Math.min(VEL, 0.8 + queda * 0.6), v = Math.abs(car.speed || 0);
    return { throttle: pasado ? 0 : Math.max(0, Math.min(0.8, (quiero - v) * 0.5)), steer: Math.max(-1, Math.min(1, -giro * 2.2)), handbrake: false };
  }

  return {
    get activa() { return fase !== 'fin' && fase !== 'mezcla'; },
    get fase() { return fase; },
    // órdenes del coche mientras dura la entrada (sustituyen a las del jugador)
    control(dt) {
      const nada = { throttle: 0, steer: 0, handbrake: false };
      if (fase === 'menu') return nada;
      t += dt;
      rot.style.opacity = Math.max(0, Math.min(1, (t - 0.5) / 0.9, (NEGRO + FUNDIDO + 0.8 - t) / 0.9));
      if (fase === 'negro') { if (t < NEGRO) return nada; fase = 'viaje'; k = 0; quieto = 0; }
      negro.style.opacity = Math.max(0, 1 - (t - NEGRO) / FUNDIDO); pie.style.opacity = 0.45;
      const orden = piloto();
      quieto = orden.throttle === 0 && Math.abs(car.speed || 0) < 0.25 && k === pts.length - 1 ? quieto + dt : 0;
      if (quieto > 0.7 && t > NEGRO + FUNDIDO + 1.5) acabar(false);
      else if (t > 22) acabar(true);                  // por si se engancha: se coloca en su sitio
      return orden;
    },
    // motor: en negro se le oye dar acelerones; después, lo que haga el coche
    motor(orden) { return fase === 'negro' ? { throttle: 0.25 + 0.75 * Math.max(0, Math.sin((t - 0.4) * 4.2)) * (t > 0.4 && t < 2.6), steer: 0 } : orden; },
    // cámara fija a un lado que sigue al coche; al parar se desliza hasta la cámara normal
    camara(camera, dt) {
      if (fase === 'fin' || fase === 'menu') return;
      const p = car.body.translation(); mira.set(p.x, p.y + 0.4, p.z);
      // cuando el coche se aleja, la cámara sube para que la hierba alta no lo tape
      const u0 = Math.max(0, Math.min(1, (149 - p.z) / 9)); desde.copy(camPos); desde.y += 2.4 * u0 * u0 * (3 - 2 * u0);
      ojo.position.copy(desde); ojo.up.set(0, 1, 0); ojo.lookAt(mira); ojo.rotateY(Math.PI);       // Object3D mira por +Z, la cámara por -Z
      if (fase === 'mezcla') {
        tMezcla += dt; const u = Math.min(1, tMezcla / MEZCLA), s = u * u * (3 - 2 * u);
        camera.position.lerpVectors(desde, camera.position, s); camera.quaternion.slerpQuaternions(ojo.quaternion, camera.quaternion.clone(), s);
        if (u >= 1) fase = 'fin';
      } else { camera.position.copy(desde); camera.quaternion.copy(ojo.quaternion); }
    },
  };
}

// ZONA 1 ENTERA (4-dic, el autor aprueba la muestra): ríos hondos con orillas de bloques, caminos de grava entre pasarelas,
// pistas de tierra difíciles (peraltes, saltos, troncos y piedras), suelo irregular, colinas que solo se suben con las
// mejoras y hierba fuera de los caminos. Las medidas son las probadas en la muestra de rocas.
import * as THREE from 'three';
import { bloque, crearBloques } from './bloques.js';
import * as T from './terreno.js';

const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => a + (b - a) * t;
const muestrear = (lista, cada) => {
  const out = [lista[0]];
  for (let i = 1; i < lista.length; i++) { const a = lista[i - 1], b = lista[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / cada)); for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return out;
};
// puntos de unas líneas repartidos en una rejilla, para preguntar «qué camino tengo cerca» sin recorrerlos todos
function indice(lineas) {
  const C = 9, mapa = new Map(), clave = (i, j) => i * 1000 + j;
  lineas.forEach((linea, id) => {
    const p = muestrear(linea, 1.2);
    let s = 0;
    p.forEach((q, n) => {
      if (n) s += Math.hypot(q[0] - p[n - 1][0], q[1] - p[n - 1][1]);
      const a = p[Math.max(0, n - 3)], b = p[Math.min(p.length - 1, n + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const g1 = Math.atan2(q[1] - a[1], q[0] - a[0]), g2 = Math.atan2(b[1] - q[1], b[0] - q[0]);
      const giro = n < 3 || n > p.length - 4 ? 0 : Math.atan2(Math.sin(g2 - g1), Math.cos(g2 - g1));
      const k = clave(Math.floor(q[0] / C), Math.floor(q[1] / C));
      (mapa.get(k) || mapa.set(k, []).get(k)).push({ x: q[0], z: q[1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, s, id, giro: Math.max(-1, Math.min(1, giro / 0.5)) });
    });
  });
  return (x, z) => {
    let mejor = null, m = 81;
    const ci = Math.floor(x / C), cj = Math.floor(z / C);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const q of mapa.get(clave(i, j)) || []) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < m) { m = d; mejor = q; } }
    return mejor ? { d: Math.sqrt(m), lat: mejor.dx * (z - mejor.z) - mejor.dz * (x - mejor.x), s: mejor.s, id: mejor.id, giro: mejor.giro } : null;
  };
}

export function crearZona1(circ) {
  const rios = T.regatos(circ).slice(0, 3);      // 0: pasarela 2 · 1: pasarela 1 · 2: pasarela 3
  const tierra = indice(T.SENDAS.map((s) => s.p)), grava = indice(T.caminos(circ).paseo);
  const lejosDe = (x, z, a, b, lista = circ) => { let m = 1; for (const c of lista) m = Math.min(m, suave(a, b, T.distCircuito(c, x, z, 0))); return m; };
  const polarDe = (x, z) => [Math.hypot(x, z), Math.atan2(z, x) / T.G];
  // 1 = río hondo. Junto a la pasarela 3 (provisional, acaba dentro del cauce) se queda somero hasta rehacerla
  const fondo = (x, z) => {
    if (T.zona(x, z) !== 0) return 0;
    const [r, a] = polarDe(x, z);
    return suave(-2, 5, r - T.hondo(a)) * 1;
  };
  function altura(x, z, liso) {
    if (T.zona(x, z) !== 0) return liso;
    const [r, a] = polarDe(x, z), v = T.enAnillo(a);
    const f = suave(93, 99, v) * (1 - suave(212, 218, v)) * suave(1, 7, r - T.hondo(a)) * (1 - suave(-7, 0, r - T.borde(a)));
    let h = liso;
    const fc = f * lejosDe(x, z, 0.5, 6);
    if (fc > 0) {
      const g = grava(x, z), t = tierra(x, z), enGrava = g ? 1 - suave(2.6, 4.5, g.d) : 0;
      const enPista = t ? (1 - suave(4.5, 8, t.d)) * (1 - enGrava) : 0;
      const n = 0.2 * Math.sin(x * 1.15 + 0.6) * Math.cos(z * 0.97) + 0.12 * Math.sin((x - z) * 1.4) + 0.38 * Math.sin(x * 0.33) * Math.sin(z * 0.29 + 1);
      let extra = n * (1 - 0.6 * enGrava) + enGrava * 0.07 * Math.sin(x * 1.9) * Math.sin(z * 1.7);
      if (enPista > 0) {
        // saltos y baches cada pocos metros, y peralte en el borde de fuera de las curvas
        const fase = t.s / 13 + t.id * 0.37, n0 = Math.floor(fase), u = (fase - n0 - 0.5) * 13, azar = Math.abs(Math.sin(n0 * 91.7 + t.id * 17.3));
        const salto = (azar > 0.38 ? 0.65 + azar * 0.6 : -0.55) * Math.exp(-((u / 2.4) ** 2));
        const fuera = Math.max(0, Math.min(4.2, -Math.sign(t.giro) * t.lat)) / 4.2 * 1.5 * Math.abs(t.giro) * (1 - suave(5, 8, t.d));
        const bache = 0.11 * Math.sin(t.s * 1.8 + t.lat * 1.3);
        extra += enPista * (salto * (1 - suave(2.6, 5, t.d)) + fuera + bache);
      }
      h += extra * fc;
    }
    const d = T.dLineas(rios, x, z);
    if (d < 5.2 && r > T.hondo(a) - 4) {
      const m = fondo(x, z), hondoAqui = (1 - suave(2.4, 3.9, d)) * m, somero = 0.9 * (1 - m) * (1 - suave(2, 5, d)) * suave(4, 12, r - T.hondo(a));
      h -= somero;
      if (hondoAqui > 0) h = mezcla(h, Math.min(h, liso - 2.9), hondoAqui);
    }
    return h;
  }
  const superficie = (x, z, liso) => liso + 0.14 - 1.29 * fondo(x, z);
  function nivelRio(x, z, liso) {
    const d = T.dLineas(rios, x, z), [r, a] = polarDe(x, z);
    if (d > 4.2 || r < T.hondo(a) - 3) return -100;
    const m = fondo(x, z);
    return d > 1.8 + 2.2 * m ? -100 : superficie(x, z, liso);
  }

  // ---------------- agarre: pendientes sueltas (solo con neumáticos nuevos) y grava
  const enMirador = (x, z) => Math.hypot(x - T.MIRADOR.x, z - T.MIRADOR.z) < T.MIRADOR.R + 5 || Math.hypot(x - T.MIRADOR2.x, z - T.MIRADOR2.z) < 20;
  const cuesta = (x, z) => Math.hypot(T.relieve(x + 0.7, z) - T.relieve(x - 0.7, z), T.relieve(x, z + 0.7) - T.relieve(x, z - 0.7)) / 1.4;
  function suelta(x, z) {
    if (T.zona(x, z) !== 0 || enMirador(x, z) || cuesta(x, z) < 0.5) return false;
    const t = tierra(x, z);
    return !(t && t.d < 2.8) && lejosDe(x, z, 1, 3) >= 1;
  }
  const SUELTO = { tipo: 'arena', grip: 0.08, rod: 7, lat: 0.6, vel: 0.5 }, GRAVA = { tipo: 'grava', grip: 0.8, rod: 0, lat: 0.62, vel: 1.3 };
  const enGrava = (x, z) => { if (T.zona(x, z) !== 0) return false; const g = grava(x, z); return !!g && g.d < 2.3; };
  const agarre = (x, z, antes) => (suelta(x, z) ? SUELTO : enGrava(x, z) ? GRAVA : antes);

  // ---------------- todo lo que se pone encima
  function construir({ scene, world, RAPIER, matSuelo, hMalla, liso, puntosCircuito, quita = new Set() }) {
    const B = crearBloques({ scene, world, RAPIER, matSuelo, celda: 48 });
    // 10-dic (editor, modo Quitar): cada pieza de roca lleva una clave 'b<n>' (orden fijo); las marcadas por el autor no se ponen (ni su colisión)
    const poner0 = B.poner, fijasZ1 = []; let nb = 0;
    B.poner = (geo, o) => { const key = 'b' + nb++; geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new THREE.Vector3()); fijasZ1.push({ key, x: o.x, z: o.z, r: Math.max(s.x, s.z) / 2 }); if (quita.has(key)) return undefined; return poner0(geo, o); };
    let semilla = 11;
    const rnd = () => { const s = Math.sin(semilla++ * 78.233) * 43758.5453; return s - Math.floor(s); };
    const ocupado = new Set();
    for (const [x, z] of puntosCircuito) ocupado.add(Math.round(x / 2) * 1000 + Math.round(z / 2));
    const bajoPasarela = (x, z, radio) => { const k = Math.ceil(radio / 2); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (ocupado.has((Math.round(x / 2) + i) * 1000 + Math.round(z / 2) + j)) return true; return false; };
    const pon = (x, z, w, h, d, techo, piel, extra = {}) => B.poner(bloque(w, h, d, semilla++, extra), { x, y: techo - h, z, giro: extra.giro || 0, piel, fina: extra.fina, grande: w >= 3.8 && d >= 3.8 });

    // 1. orillas: pared de bloques grandes solapados y una repisa baja dentro del agua
    rios.forEach((rio) => {
      const p = muestrear(rio, 1);
      let s = 0, sig = 1.6, rep = 2.5;
      for (let i = 1; i < p.length - 1; i++) {
        s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (s < sig && s < rep) continue;
        const a = p[Math.max(0, i - 4)], b = p[Math.min(p.length - 1, i + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        const giro = Math.atan2(dx, dz), [r, ang] = polarDe(...p[i]);
        const vale = r > T.hondo(ang) + 3 && r < T.borde(ang) - 5 && T.zona(...p[i]) === 0;
        const ancha = s >= sig, baja = s >= rep;
        if (ancha) sig += 3.4;
        if (baja) rep += 5.4;
        if (!vale || fondo(...p[i]) < 0.7) continue;
        for (const lado of [1, -1]) {
          if (ancha) {
            const sep = 4.3 + rnd() * 0.6, x = p[i][0] - dz * sep * lado, z = p[i][1] + dx * sep * lado;
            if (T.dLineas(rios, x, z) > 3.6) {      // en los codos no se tapa el cauce
              const bajoDeck = bajoPasarela(x, z, 3), techo = liso(x, z) + (bajoDeck ? -0.2 : rnd() < 0.28 ? 0.9 + rnd() * 0.7 : 0.15 + rnd() * 0.45);
              pon(x, z, 5 + rnd() * 1.4, 4.2 + rnd() * 0.8, 3.7 + rnd() * 1.4, techo, rnd() < 0.72 ? 'roca' : 'verderoca', { giro: giro + Math.PI / 2 + (rnd() - 0.5) * 0.35, redondo: 6, ruido: 0.1, estrecha: 0.08 });
            }
          }
          if (baja) {
            const sep = 3 + rnd() * 0.4, x = p[i][0] - dz * sep * lado, z = p[i][1] + dx * sep * lado;
            if (T.dLineas(rios, x, z) > 2.4 && !bajoPasarela(x, z, 2)) pon(x, z, 3 + rnd() * 1.4, 2.4, 2 + rnd(), liso(x, z) - 0.55 - rnd() * 0.6, 'roca', { giro: giro + Math.PI / 2 + (rnd() - 0.5) * 0.7, redondo: 4.5, ruido: 0.15 });
          }
        }
      }
    });

    // 2. roca al pie de algunas colinas (otras se quedan de tierra: variedad)
    for (const c of T.COLINAS) {
      if (!c.roca) continue;
      for (let g = rnd(); g < Math.PI * 2; g += 0.55 + rnd() * 0.5) {
        const k = c.R * (1 + 0.1 * Math.sin(g * 3 + c.x) + 0.06 * Math.sin(g * 5 + c.z)) * 0.93, x = c.x + Math.cos(g) * k, z = c.z + Math.sin(g) * k;
        const t = tierra(x, z), gr = grava(x, z);
        if ((t && t.d < 5.5) || (gr && gr.d < 5.5) || T.dLineas(rios, x, z) < 7 || bajoPasarela(x, z, 4) || T.relieve(x, z) > c.H * 0.6) continue;
        const alto = Math.min(c.H * 0.75, 1.6 + rnd() * 2.2);
        pon(x, z, 2.6 + rnd() * 2.4, alto + 1.6, 2.4 + rnd() * 2, hMalla(x, z) + alto, rnd() < 0.55 ? 'roca' : 'verderoca', { giro: -g + (rnd() - 0.5) * 0.6, redondo: 4, ruido: 0.14 });
      }
    }

    // 3. obstáculos en las pistas de tierra: troncos atravesados y piedras medio enterradas
    const madera = new THREE.MeshLambertMaterial({ color: 0x7a4f2b, flatShading: true }), troncos = [];
    T.SENDAS.forEach((senda, id) => {
      const p = muestrear(senda.p, 1);
      let s = 0, sig = 9 + id % 3 * 2, n = id;
      for (let i = 1; i < p.length - 1; i++) {
        s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (s < sig) continue;
        sig += 15 + rnd() * 7;
        const [x, z] = p[i], a = p[Math.max(0, i - 3)], b = p[Math.min(p.length - 1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        const gr = grava(x, z);
        if (T.zona(x, z) !== 0 || (gr && gr.d < 6) || T.dLineas(rios, x, z) < 8 || bajoPasarela(x, z, 4) || enMirador(x, z)) continue;
        if (n++ % 2) {
          const r = 0.16 + rnd() * 0.05, m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 3.4 + rnd(), 8), madera);
          m.position.set(x, hMalla(x, z) + r * 0.45, z); m.rotation.set(0, Math.atan2(dx, dz) + (rnd() - 0.5) * 0.7, Math.PI / 2, 'YXZ'); m.updateMatrixWorld(true);
          troncos.push(m);
          const g = m.geometry.clone().applyMatrix4(m.matrixWorld); world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(g.getAttribute('position').array)).setFriction(1.1));
        } else {
          for (let k = 0; k < 3; k++) {
            const lat = (rnd() - 0.5) * 3.4, av = (k - 1) * 1.6, px = x - dz * lat + dx * av, pz = z + dx * lat + dz * av, t = 0.65 + rnd() * 0.45;
            pon(px, pz, 0.9 * t, 0.7, 0.8 * t, hMalla(px, pz) + 0.12 + 0.12 * t, 'roca', { giro: rnd() * 3, redondo: 3, ruido: 0.18, fina: true });
          }
        }
      }
    });
    const mallasTronco = troncos.map((m) => { m.castShadow = m.receiveShadow = true; scene.add(m); return m; });

    // 4. suelo irregular fuera de los caminos: lajas bajas con hierba y alguna piedra
    for (let i = 0, n = 0; i < 2600 && n < 150; i++) {
      const x = -205 + rnd() * 215, z = -130 + rnd() * 325;
      if (T.zona(x, z) !== 0) continue;
      const [r, a] = polarDe(x, z), t = tierra(x, z), gr = grava(x, z);
      if (r < T.hondo(a) + 7 || r > T.borde(a) - 8 || (t && t.d < 4.4) || (gr && gr.d < 4.4) || T.dLineas(rios, x, z) < 7.5 || bajoPasarela(x, z, 4) || T.relieve(x, z) > 0.2 || enMirador(x, z)) continue;
      pon(x, z, 1.4 + rnd() * 2.4, 0.9, 1.2 + rnd() * 2, hMalla(x, z) + 0.1 + rnd() * 0.3, rnd() < 0.8 ? 'verde' : 'roca', { giro: rnd() * 3, redondo: 3.2, ruido: 0.14 });
      n++;
    }

    // 5. premios en lo alto de las colinas que solo se suben con las mejoras
    for (const c of T.COLINAS) if (c.cima) B.poner(bloque(7.6, 4, 7.2, semilla++, { redondo: 4, estrecha: 0.22, ruido: 0.07 }), { x: c.x, y: c.cima - 4.1, z: c.z, giro: 0.5, piel: 'roca', fina: true });      // losa de la cima
    const premio = new THREE.MeshLambertMaterial({ color: 0xc8442f }), premios = [];
    for (const c of T.COLINAS) {
      if (!c.premio) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), premio);
      m.position.set(c.x, (c.cima ?? hMalla(c.x, c.z)) + 0.35, c.z); m.rotation.y = c.x; m.castShadow = true; scene.add(m); premios.push(m);
    }

    // 5b. MIRADOR DEL VALLE: una roca que sale en voladizo sobre la hondonada (4-dic, el autor: «que el coche se pueda asomar»)
    const M2 = T.MIRADOR2, rm = Math.hypot(M2.x, M2.z), vx = -M2.x / rm, vz = -M2.z / rm, cima = hMalla(M2.x, M2.z), rumbo = Math.atan2(vx, vz);
    const losa = (d, ancho, grueso, largo, baja = 0, lado = 0, redondo = 7) => B.poner(bloque(ancho, grueso, largo, semilla++, { redondo, estrecha: -0.2, ruido: 0.05 }), { x: M2.x + vx * d - vz * lado, y: cima + 0.12 - baja - grueso, z: M2.z + vz * d + vx * lado, giro: rumbo, piel: 'roca', fina: true });
    losa(3.5, 8.6, 3.2, 8); losa(9, 7.2, 2.3, 7, 0.04); losa(13.6, 5, 1.5, 6, 0.08);      // tres lajas, cada vez más finas hacia la punta
    losa(8, 6, 4, 5, 2.4, 0.6, 4); losa(6.5, 7, 5, 4.5, 5.4, -0.8, 4); losa(5.5, 8, 6, 4, 9.4, 0.5, 4);      // apoyo en el cortado

    // 5c. LA ATALAYA: otra piedra saliente en lo alto, asomada hacia el valle (4-dic, el autor). Más estrecha que la del valle:
    // la punta vuela sobre el tramo de subida de abajo y tiene que dejar pasar el coche por debajo
    {
      const M = T.MIRADOR, r = Math.hypot(M.x, M.z), ax = -M.x / r, az = -M.z / r, alto = hMalla(M.x, M.z), gira = Math.atan2(ax, az);
      const laja = (d, ancho, grueso, largo, baja = 0, lado = 0, redondo = 7) => B.poner(bloque(ancho, grueso, largo, semilla++, { redondo, estrecha: -0.2, ruido: 0.05 }), { x: M.x + ax * d - az * lado, y: alto + 0.12 - baja - grueso, z: M.z + az * d + ax * lado, giro: gira, piel: 'roca', fina: true });
      laja(4.2, 6.4, 3, 6.4); laja(8.2, 5.4, 1.8, 5.6, 0.04); laja(11.4, 3.8, 1.1, 4.2, 0.08);
      laja(5.2, 4.6, 3.6, 4, 2.2, 0.5, 4); laja(4.2, 5.4, 4, 3.6, 4.8, -0.6, 4);      // apoyo bajo la laja
    }

    // 6. grava gris entre pasarelas, pegada al suelo, y piedrecitas que saltan
    // dibujo de la gravilla: cientos de piedrecitas sobre un fondo gris
    const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 256; const tinta = lienzo.getContext('2d');
    tinta.fillStyle = '#a08f7c'; tinta.fillRect(0, 0, 256, 256);      // sencilla, como el resto del suelo: manchas suaves y pocas piedras
    for (let i = 0; i < 300; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = i < 40 ? 14 + rnd() * 22 : 2.5 + rnd() * 3.5, giro = rnd() * 3.14, tono = i < 40 ? ['rgba(136,116,96,.35)', 'rgba(182,165,140,.35)'][i % 2] : ['#8e7e6e', '#ab9b86', '#b9a992'][Math.floor(rnd() * 3)];
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { tinta.fillStyle = tono; tinta.beginPath(); tinta.ellipse(x + dx, y + dy, r, r * 0.72, giro, 0, 6.3); tinta.fill(); }
    }
    const grano = new THREE.CanvasTexture(lienzo); grano.wrapS = grano.wrapT = THREE.RepeatWrapping; grano.colorSpace = THREE.SRGBColorSpace; grano.anisotropy = 4;
    const matGrava = new THREE.MeshLambertMaterial({ map: grano, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), cintas = [];
    const nPaseo = T.caminos(circ).paseo.length, lineas = [...T.caminos(circ).paseo, T.SENDAS.at(-1).p.slice(0, 13)];      // 10-dic (el autor): la última es la entrada de gravilla, difuminada en las dos puntas
    for (const [n, linea] of lineas.entries()) {
      const p = muestrear(linea, 0.9), v = [], col = [], uv = [], ix = [], N = 8;
      // solo se desvanecen las puntas que dan a la hierba (la primera del paseo y la última); las demás quedan bajo la madera
      const punta = (i) => n >= nPaseo ? suave(0, 8, i) * suave(0, 9, p.length - 1 - i) : (n === 0 ? suave(0, 7, i) : 1) * (n === nPaseo - 1 ? suave(0, 7, p.length - 1 - i) : 1);
      const filas = p.map((q, i) => {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        const w = 2.75 * (1 + 0.1 * Math.sin(i * 0.37) + 0.06 * Math.sin(i * 0.91));
        return Array.from({ length: N + 1 }, (_, k) => {
          const s = k / N * 2 - 1, g = 0.8 + 0.16 * rnd(), borde = Math.abs(s);
          const alfa = borde > 0.98 ? 0 : borde > 0.7 ? 0.25 + 0.4 * rnd() : borde > 0.45 ? 0.8 + 0.2 * rnd() : 1;      // borde deshecho, no una línea
          return [q[0] + nx * w * s, q[1] + nz * w * s, g, alfa * punta(i)];
        });
      });
      // PEGADA AL SUELO (5-dic, el autor: «las ruedas hundidas»): las ruedas pisan el terreno, así que la grava no puede dibujarse 9 cm por encima.
      // Para que no la atraviese el terreno, la misma cinta se parte en trozos más pequeños y cada punto toma su altura.
      const A = 3, K = 2, ancho = N * K + 1, mezcla = (a, b, t) => a + (b - a) * t;
      for (let I = 0; I <= (filas.length - 1) * A; I++) {
        const i = Math.min(filas.length - 2, Math.floor(I / A)), ti = I / A - i;
        for (let J = 0; J < ancho; J++) {
          const k = Math.min(N - 1, Math.floor(J / K)), tk = J / K - k;
          const [x, z, g, alfa] = [0, 1, 2, 3].map((c) => mezcla(mezcla(filas[i][k][c], filas[i][k + 1][c], tk), mezcla(filas[i + 1][k][c], filas[i + 1][k + 1][c], tk), ti));
          v.push(x, hMalla(x, z) + 0.018, z); col.push(g, g * 1.0, g * 1.04, alfa); uv.push(x / 3.2, z / 3.2);
        }
        if (I < (filas.length - 1) * A) for (let J = 0; J < ancho - 1; J++) { const o = I * ancho + J; ix.push(o, o + 1, o + ancho, o + 1, o + ancho + 1, o + ancho); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      if (g.getAttribute('normal').getY(1) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, matGrava); m.receiveShadow = true; scene.add(m); cintas.push(m);
    }

    // 6b. cataratas: el agua baja por el paredón hasta el arranque de cada río (4-dic, el autor: «los tres ríos caen a la zona 1 desde cataratas»)
    const velo = document.createElement('canvas'); velo.width = 64; velo.height = 128; const pincel = velo.getContext('2d');
    pincel.fillStyle = '#1fbbe4'; pincel.fillRect(0, 0, 64, 128);      // el azul del arroyo, con las rayas suaves
    for (let i = 0; i < 80; i++) {
      const x = rnd() * 64, y = rnd() * 128, w = 1 + rnd() * 3, h = 10 + rnd() * 34; pincel.fillStyle = ['rgba(255,255,255,.75)', 'rgba(212,244,255,.65)', 'rgba(111,208,238,.7)', 'rgba(11,134,208,.6)'][Math.floor(rnd() * 4)];
      for (const dy of [-128, 0, 128]) pincel.fillRect(x, y + dy, w, h);
    }
    const chorro = new THREE.CanvasTexture(velo); chorro.wrapS = chorro.wrapT = THREE.RepeatWrapping; chorro.colorSpace = THREE.SRGBColorSpace;
    const matChorro = new THREE.MeshLambertMaterial({ map: chorro, emissive: 0x12485e, side: THREE.DoubleSide, vertexColors: true, transparent: true, depthWrite: false });
    // las mismas rayas sin fondo: la corriente que sigue por el río y se va perdiendo
    const rayas = document.createElement('canvas'); rayas.width = 64; rayas.height = 128; {
      const g = rayas.getContext('2d');
      for (let i = 0; i < 46; i++) {
        const x = rnd() * 62, y = rnd() * 128, w = 1 + rnd() * 2.5, h = 12 + rnd() * 36; g.fillStyle = ['rgba(255,255,255,.85)', 'rgba(212,244,255,.7)', 'rgba(140,222,245,.65)'][Math.floor(rnd() * 3)];
        for (const dy of [-128, 0, 128]) { g.beginPath(); g.roundRect(x, y + dy, w, h, w / 2); g.fill(); }
      }
    }
    const corriente = new THREE.CanvasTexture(rayas); corriente.wrapS = corriente.wrapT = THREE.RepeatWrapping; corriente.colorSpace = THREE.SRGBColorSpace;
    const matEstela = new THREE.MeshLambertMaterial({ map: corriente, emissive: 0x2a6a7e, side: THREE.DoubleSide, vertexColors: true, transparent: true, depthWrite: false });
    const bajadas = [];      // por dónde baja cada catarata: ahí no crece hierba
    for (const rio of rios.slice(0, 3)) {
      let b = rio[rio.length - 1];
      if (Math.hypot(rio[0][0], rio[0][1]) > Math.hypot(b[0], b[1])) b = rio[0];
      const l = Math.hypot(b[0], b[1]), ux = b[0] / l, uz = b[1] / l, nx = -uz, nz = ux;
      // d > 0 sube por el paredón; d < 0 sigue el curso del río (que al pie suele torcer), no una recta
      const curso = muestrear(b === rio[0] ? rio : [...rio].reverse(), 0.5), trecho = [0];
      for (let i = 1; i < curso.length; i++) trecho.push(trecho[i - 1] + Math.hypot(curso[i][0] - curso[i - 1][0], curso[i][1] - curso[i - 1][1]));
      const enCurso = (m) => { let i = 1; while (i < curso.length - 1 && trecho[i] < m) i++; const t = Math.max(0, Math.min(1, (m - trecho[i - 1]) / (trecho[i] - trecho[i - 1] || 1))); return [curso[i - 1][0] + (curso[i][0] - curso[i - 1][0]) * t, curso[i - 1][1] + (curso[i][1] - curso[i - 1][1]) * t]; };
      const en = (d, lado = 0) => {
        if (d >= 0) return [b[0] + ux * d + nx * lado, b[1] + uz * d + nz * lado];
        const c = enCurso(-d), a = enCurso(Math.max(0, -d - 1.5)), z = enCurso(-d + 1.5), k = suave(0, 3, -d);
        let tx = ux + ((a[0] - z[0]) / 3 - ux) * k, tz = uz + ((a[1] - z[1]) / 3 - uz) * k; const m = Math.hypot(tx, tz) || 1; tx /= m; tz /= m;
        return [c[0] - tz * lado, c[1] + tx * lado];
      };
      let alto = -1e9; for (let d = 0; d <= 30; d += 1) alto = Math.max(alto, hMalla(...en(d)));
      let labio = 0; while (labio < 30 && hMalla(...en(labio)) < alto - 0.6) labio += 0.5;
      let pie = 0; while (pie < labio && hMalla(...en(pie + 3)) - hMalla(...en(pie)) < 2.4) pie += 0.5;      // donde arranca la pared
      bajadas.push([en(-1), en(labio + 6)]);
      // una cinta de agua: la caída (con su azul) se disuelve al llegar abajo y las rayas continúan solas río adelante
      const cinta = (desde, hasta, ancho, alfa, mat, sobre, orden) => {
        const v = [], uv = [], col = [], ix = [], N = 8; let largo = 0, antes = null, filas = 0;
        for (let d = desde; d <= hasta; d += 0.8, filas++) {
          const abajo = 1 - suave(pie - 0.5, pie + 2.5, d);      // 1 = ya en el arroyo
          const c = en(d), agua = superficie(c[0], c[1], liso(c[0], c[1])) + 0.05, yc = Math.max(hMalla(...c) + 0.8 * suave(pie - 0.5, pie + 2, d), d < pie + 2 ? agua : -1e9), w = ancho(d, abajo);
          if (antes !== null) largo += Math.hypot(0.8, yc - antes); antes = yc;
          for (let k = 0; k <= N; k++) {
            const lado = (k / N * 2 - 1) * w, q = en(d, lado), borde = Math.abs(k / N * 2 - 1);
            v.push(q[0], Math.max(yc, hMalla(...q) + 0.3 * (1 - abajo)) + sobre, q[1]); uv.push(k / N * 1.6, largo / 7);
            col.push(1, 1, 1, alfa(d) * (borde > 0.95 ? 0 : borde > 0.7 ? 0.55 : 1));
          }
        }
        for (let i = 0; i < filas - 1; i++) for (let k = 0; k < N; k++) { const o = i * (N + 1) + k; ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); m.renderOrder = orden; scene.add(m);      // el agua de los ríos se pinta con orden 2: esto va encima
      };
      const ondula = (d) => 0.5 * Math.sin(d * 0.7);
      cinta(-3.4, labio + 5, (d, abajo) => 2.4 + ondula(d) + 1.1 * abajo, (d) => suave(-3.4, -0.2, d), matChorro, 0, 3);      // en d = 0 acaba la lámina del río: ahí ya va entera
      cinta(pie - 11, pie + 3, (d) => 2.2 + 1.2 * suave(pie - 11, pie, d), (d) => Math.pow(suave(pie - 11, pie, d), 1.3) * (1 - suave(pie + 1, pie + 3, d)), matEstela, 0.04, 4);
      // rocas que encauzan la caída
      for (let d = pie; d <= labio + 3; d += 1.5) for (const s of [-1, 1]) { const q = en(d + rnd(), s * (3.9 + rnd())); B.poner(bloque(3 + rnd() * 1.8, 3 + rnd() * 2, 3 + rnd() * 1.4, semilla++), { x: q[0], y: hMalla(...q) - 1.9, z: q[1], giro: rnd() * 6.3, piel: 'roca', fina: true }); }
      // dos o tres piedras redondas medio hundidas que tapan la unión
      for (const [d, lado, tam] of [[-1.4, 2.3, 1.5], [-2.6, -2.1, 1.2], [-3.9, 1.1, 0.8]]) { const q = en(pie + d, lado); B.poner(bloque(tam * 1.3, tam, tam, semilla++, { redondo: 3, ruido: 0.06 }), { x: q[0], y: superficie(q[0], q[1], liso(q[0], q[1])) - tam * 0.62, z: q[1], giro: rnd() * 6.3, piel: 'roca', fina: true }); }
    }
    let reloj = 0;
    const correr = (dt) => { reloj += dt; chorro.offset.y = corriente.offset.y = (reloj * 0.9) % 1; };

    // 7. mapa de la hierba (se calcula una vez; luego solo se consulta): en toda la zona menos caminos, agua, pasarelas y cuestas
    const X0 = -226, Z0 = -150, ANCHO = 262, LARGO = 376, mapa = new Uint8Array(ANCHO * LARGO);
    for (let j = 0; j < LARGO; j++) for (let i = 0; i < ANCHO; i++) {
      const x = X0 + i, z = Z0 + j;
      if (T.zona(x, z) !== 0) continue;
      const [r, a] = polarDe(x, z);
      if (r < T.hondo(a) + 1 || r > T.borde(a) - 3 || x > -1) continue;
      const t = tierra(x, z), gr = grava(x, z);
      const enRocaSaliente = (() => { const dx = x - T.MIRADOR2.x, dz = z - T.MIRADOR2.z, r2 = Math.hypot(T.MIRADOR2.x, T.MIRADOR2.z), d = -(dx * T.MIRADOR2.x + dz * T.MIRADOR2.z) / r2, l = Math.abs(dx * T.MIRADOR2.z - dz * T.MIRADOR2.x) / r2; return d > -2 && d < 18 && l < 5.4; })();
      const enAtalaya = (() => { const M = T.MIRADOR, dx = x - M.x, dz = z - M.z, r = Math.hypot(M.x, M.z), d = -(dx * M.x + dz * M.z) / r, l = Math.abs(dx * M.z - dz * M.x) / r; return d > -0.5 && d < 11 && l < 3.6 && Math.hypot(dx, dz) < M.cima + 1.5; })();
      const pelado = enRocaSaliente || enAtalaya || (t && t.d < 2.7) || (gr && gr.d < 3) || T.dLineas(rios, x, z) < 4.4 || T.dLineas(bajadas, x, z) < 4 || bajoPasarela(x, z, 1) || cuesta(x, z) > 0.45 || T.COLINAS.some((c) => c.pelada && Math.hypot(x - c.x, z - c.z) < c.R + 2);
      mapa[j * ANCHO + i] = pelado ? 2 : 1;
    }
    // 10-dic (el autor, dibujado en amarillo sobre la vista alta): PRADOS a mano delante de la montaña (polígonos x,z); hierba salvo sobre el camino de gravilla
    const PRADOS = [
      [[-97.6, -140.4], [-83.7, -124.2], [-87.6, -118.9], [-101.8, -134.6]],
      [[-104.7, -137.9], [-98.9, -131.5], [-104.2, -125.9], [-95.8, -109], [-102.6, -100.5], [-110.8, -98.4], [-114.5, -100.8], [-122, -94.2], [-125, -97.7], [-120.4, -102.5], [-118.2, -111.1], [-117.2, -118], [-113.6, -127.7]],
      [[-110, -83], [-99.8, -91.2], [-92.1, -93.8], [-81.5, -91.6], [-71.9, -88.2], [-50.9, -67.1], [-61.1, -61.8], [-73.4, -76], [-81.1, -84.8], [-92.4, -87.8], [-98.7, -85.8], [-107.6, -80.3]],
      [[-68.7, -109.9], [-61.3, -103.4], [-64.1, -99.8], [-70.8, -106.6]],
    ];
    const dentro = (poly, x, z) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) d = !d; } return d; };
    for (let j = 0; j < LARGO; j++) for (let i = 0; i < ANCHO; i++) {
      const x = X0 + i, z = Z0 + j;
      if (!PRADOS.some((p) => dentro(p, x, z))) continue;
      const t = tierra(x, z), gr = grava(x, z);
      mapa[j * ANCHO + i] = (t && t.d < 2.7) || (gr && gr.d < 3) ? 2 : 1;
    }
    const leer = (x, z) => { const i = Math.round(x - X0), j = Math.round(z - Z0); return i < 0 || j < 0 || i >= ANCHO || j >= LARGO ? 0 : mapa[j * ANCHO + i]; };
    const mallas = B.terminar(), sobre = B.encima(-226, -150, 376);
    const alto = (x, z) => {
      const s = hMalla(x, z), p = sobre(x, z);
      if (!p || p.y < s - 0.02) return s;
      if (p.piel === 'tierra') return p.y - 60;
      if (p.piel === 'verde' && p.y - s < 0.55) return p.y;
      if (!p.grande) return p.y - 60;
      const canto = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([dx, dz]) => { const q = sobre(x + dx * 1.4, z + dz * 1.4); return p.y - Math.max(hMalla(x + dx * 1.4, z + dz * 1.4), q ? q.y : -1e9) > 0.4; });
      return canto ? p.y - 60 : p.y;
    };

    // piedrecitas sueltas sobre la grava (una sola llamada de dibujo; no chocan)
    const sueltas = [];
    for (const linea of T.caminos(circ).paseo) {
      const p = muestrear(linea, 0.4);
      p.forEach((q, i) => {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        const s = rnd() * 2 - 1, lado = (rnd() < 0.3 ? Math.sign(s) * (0.75 + 0.45 * rnd()) : s) * 2.3;      // más amontonadas en las orillas
        sueltas.push([q[0] + nx * lado, q[1] + nz * lado, 0.5 + rnd() * rnd() * 1.6, rnd() * 6.28, 0.65 + 0.7 * rnd()]);
      });
    }
    const posos = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.1), new THREE.MeshLambertMaterial({ color: 0xa59482 }), sueltas.length), uno = new THREE.Object3D(), tono = new THREE.Color();
    sueltas.forEach(([x, z, e, g, t], i) => { uno.position.set(x, hMalla(x, z) + 0.015, z); uno.rotation.set(g, g * 2, 0); uno.scale.set(e, e * 0.6, e); uno.updateMatrix(); posos.setMatrixAt(i, uno.matrix); posos.setColorAt(i, tono.setScalar(t)); });
    posos.receiveShadow = true; posos.computeBoundingSphere(); scene.add(posos);

    // piedrecitas que saltan al correr por la grava
    const N = 36, piedras = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09), new THREE.MeshLambertMaterial({ color: 0x8d8d99 }), N), vivas = Array.from({ length: N }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })), matriz = new THREE.Matrix4();
    piedras.frustumCulled = false; scene.add(piedras);
    for (let i = 0; i < N; i++) piedras.setMatrixAt(i, matriz.makeScale(0, 0, 0));
    let turno = 0, resto = 0;
    function saltarGrava(car, dt) {
      correr(dt);
      const p = car.body.translation(), q = car.body.rotation(), vel = Math.abs(car.speed || 0);
      if (vel > 1.5 && enGrava(p.x, p.z)) {
        resto += dt * Math.min(26, vel * 3);
        const fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
        while (resto > 1) {
          resto -= 1;
          const o = vivas[turno++ % N], lado = Math.random() < 0.5 ? -1 : 1, x = p.x - fx * 1.25 + fz * 0.75 * lado, z = p.z - fz * 1.25 - fx * 0.75 * lado;
          o.t = 0.7; o.p.set(x, hMalla(x, z) + 0.12, z);
          o.v.set(-fx * vel * 0.25 + (Math.random() - 0.5) * 2, 1.4 + Math.random() * 2.2, -fz * vel * 0.25 + (Math.random() - 0.5) * 2);
        }
      }
      vivas.forEach((o, i) => {
        if (o.t <= 0) return;
        o.t -= dt; o.v.y -= 12 * dt; o.p.addScaledVector(o.v, dt);
        piedras.setMatrixAt(i, o.t > 0 ? matriz.makeRotationX(o.t * 14).setPosition(o.p) : matriz.makeScale(0, 0, 0));
      });
      piedras.instanceMatrix.needsUpdate = true;
    }

    return {
      mallas, alto, saltarGrava, fijas: fijasZ1, solidas: [...mallas, ...mallasTronco],
      crece: (x, z) => leer(x, z) > 0,
      sinHierba: (x, z) => leer(x, z) !== 1,
    };
  }
  return { altura, nivelRio, superficie, fondo, agarre, suelta, enGrava, construir, rios, circ };
}

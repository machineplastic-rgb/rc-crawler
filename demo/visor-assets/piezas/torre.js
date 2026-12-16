// TORRE DE CONTROL: vigas cuadradas y gordas (cada poste de un tono), suelo con tablas REALES de nuestro puente, tejado por hiladas,
// clavos de cinco lados y cuerda ceñida a los postes. Mismo material que los puentes. Una sola malla.
// Origen en el suelo, en el centro; la escalera mira a +Z. El coche (2,4 m de alto) cabe debajo de la plataforma.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const KIT = '../ASSETS/retos/puentes/kit/';
const loader = new GLTFLoader();
const [info, gRecto] = await Promise.all([fetch(KIT + 'kit.json').then((r) => r.json()), loader.loadAsync(KIT + 'KIT_recto_entero.glb')]);
const VETA = 0x3a281c, CORTE = 0xe0c08a, CLAVO = 0x6d7280, CUERDA = 0xd2b47a;
const DORADO = 0xc8894a, ROJIZO = 0xa9603a, CLARO = 0xdca96a, PARDO = 0xa07e60;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ARRIBA = V(0, 1, 0);

// TABLAS: cada listón del tablero del puente, sin sus clavos (aquí se ponen a su tamaño), a lo largo de X y con la cara de arriba en y = 0
const recto = [];
gRecto.scene.updateMatrixWorld(true);
gRecto.scene.traverse((o) => {
  if (!o.isMesh || o.name.startsWith('COL_')) return;
  const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld), p = g.attributes.position, col = g.attributes.color;
  for (let k = 0; k < p.count; k += 3) recto.push({ p: [0, 1, 2].map((d) => V(p.getX(k + d), p.getY(k + d), p.getZ(k + d))), c: new THREE.Color(col.getX(k), col.getY(k), col.getZ(k)) });
});
const TABLAS = [0, 1, 4, 6, 8, 9].map((n) => {
  const [ax, ay, az, bx, by, bz, wa] = info.piezas.KIT_recto_entero.listones[n], A = V(ax, ay, az), B = V(bx, by, bz), m = A.clone().add(B).multiplyScalar(0.5);
  const u = B.clone().sub(A).normalize(), alto = ARRIBA.clone().addScaledVector(u, -u.y).normalize(), w = u.clone().cross(alto);
  const lx = Math.min(ax, bx) - wa * 0.62, hx = Math.max(ax, bx) + wa * 0.62, lz = Math.min(az, bz) - 0.25, hz = Math.max(az, bz) + 0.25;
  const dentro = recto.filter((t) => !(t.c.b > t.c.r) && t.p.every((q) => q.x > lx && q.x < hx && q.z > lz && q.z < hz && q.y < Math.max(ay, by) + 0.075 && q.y > Math.min(ay, by) - 0.13));
  return { largo: A.distanceTo(B), ancho: wa, tris: dentro.map((t) => ({ c: t.c, p: t.p.map((q) => { const r = q.clone().sub(m); return V(r.dot(u), r.dot(alto), r.dot(w)); }) })) };
}).filter((t) => t.tris.length > 10);

// ESCALA_TORRE (el autor, 13-dic: «un poco más grande», para que case con las vallas)
export const ESCALA_TORRE = 1.4;
const SITIO = { x: -7, z: -9, giro: 0.45 }, VISTA = { dist: 39, alto: 6.5 };
const situar = (o) => { if (o.isMesh) o.scale.setScalar(ESCALA_TORRE); return Object.assign(o, { userData: { ...o.userData, sitio: SITIO, vista: VISTA } }); };      // el LOD no se escala: ya lo van sus dos mallas

// banderín de dos puntas a cuadros: ocho columnas y cuatro filas (dos por cada punta)
export function bandera(cara, cima) {
  const Y = cima + 0.7, L = 1.8, ROJO = new THREE.Color(0xc23a2b), BLANCO = new THREE.Color(0xf1e6cf);
  const arriba = (f) => 1.12 - 0.36 * f, abajo = (f) => 0.13 * f, medio = (f) => (arriba(f) + abajo(f)) / 2;
  const CORTE_COLA = 0.625, fin = [1, 0.875];      // dónde se abre la cola y hasta dónde llega cada punta
  const P = (f, y) => V(0.07 + f * L, Y + y, 0);
  const entre = (f, y1, f1) => medio(Math.min(f, CORTE_COLA)) + (f > CORTE_COLA ? (y1 - medio(CORTE_COLA)) * (f - CORTE_COLA) / (f1 - CORTE_COLA) : 0);
  // cuadros: ocho columnas y cuatro filas (dos por cada punta)
  const mitades = [[abajo, (f) => entre(f, abajo(fin[1]), fin[1]), 7, 0], [(f) => entre(f, arriba(fin[0]), fin[0]), arriba, 8, 2]];
  for (const [suelo, techo, columnas, fila0] of mitades) for (let k = 0; k < columnas; k++) for (let r = 0; r < 2; r++) {
    const a = k / 8, b = (k + 1) / 8, y = (f, t) => suelo(f) + (techo(f) - suelo(f)) * t;
    cara([P(a, y(a, r / 2)), P(b, y(b, r / 2)), P(b, y(b, (r + 1) / 2)), P(a, y(a, (r + 1) / 2))], (k + fila0 + r) % 2 ? BLANCO : ROJO);
  }
}

// malla final: mismo material que el puente y el viento de la bandera
export function acabar(pos, col, desdeBandera, redondeo = []) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // cuánto mueve el viento cada vértice: 0 en el mástil y en toda la torre, 1 en la punta de la bandera
  const vuelo = new Float32Array(pos.length / 3);
  for (let v = desdeBandera; v < vuelo.length; v++) vuelo[v] = (pos[v * 3] - 0.07) / 1.8;
  g.setAttribute("aVuelo", new THREE.BufferAttribute(vuelo, 1));
  for (const [i, n] of redondeo) g.attributes.normal.setXYZ(i, n.x, n.y, n.z);
  let material = null;      // el material del puente (dos caras); sin shadowSide las vigas se dan sombra a sí mismas y salen negras
  gRecto.scene.traverse((o) => { if (o.isMesh && !o.name.startsWith('COL_')) material = o.material.clone(); });
  material.shadowSide = THREE.BackSide;
  g.userData.soga = new Set(redondeo.map((r) => r[0]));      // qué vértices son cuerda (para pintarla trenzada)
  const malla = new THREE.Mesh(g, material);
  // VIENTO: la ola la calcula la tarjeta gráfica (ni triángulos ni dibujos de más); la sombra se mueve igual
  const reloj = { value: 0 }, fondo = new THREE.MeshDepthMaterial();
  for (const m of [material, fondo]) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uViento = reloj;
      sh.vertexShader = "attribute float aVuelo;\nuniform float uViento;\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nif (aVuelo > 0.0) objectNormal = normalize(vec3(-aVuelo * 1.2 * cos(position.x * 3.4 - uViento * 5.5), 0.0, 1.0)) * sign(objectNormal.z + 0.001);")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat racha = 0.8 + 0.2 * sin(uViento * 0.9);\ntransformed.z += aVuelo * 0.38 * racha * sin(position.x * 3.4 - uViento * 5.5);\ntransformed.y += aVuelo * 0.14 * sin(position.x * 2.6 - uViento * 4.1) - aVuelo * aVuelo * 0.5 * (1.0 - racha);\ntransformed.x -= aVuelo * aVuelo * 0.14;");
    };
    m.customProgramCacheKey = () => "torre_viento";
  }
  malla.customDepthMaterial = fondo;
  malla.onBeforeRender = malla.onBeforeShadow = () => { reloj.value = performance.now() / 1000; };
  malla.userData.mapa = null;
  malla.castShadow = malla.receiveShadow = true;
  return malla;
}

// HERRAMIENTAS de carpintería, compartidas con las demás piezas de madera (cada pieza abre su propio taller)
export function taller() {
  const pos = [], col = [];
  let semilla = 41, cual = 0;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const tri = (a, b, c, color) => { for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b); } };
  const cara = (vs, color) => { for (let i = 1; i < vs.length - 1; i++) tri(vs[0], vs[i], vs[i + 1], color); };      // vs en sentido antihorario visto desde fuera
  const tono = (hex, a = 0.08) => new THREE.Color(hex).multiplyScalar(1 + rnd(-a, a));
  const marco = (a, b, arriba = ARRIBA) => {
    const u = b.clone().sub(a).normalize(), ref = Math.abs(u.dot(arriba)) > 0.99 ? V(1, 0, 0) : arriba, alto = ref.clone().addScaledVector(u, -u.dot(ref)).normalize();
    return { u, alto, w: u.clone().cross(alto) };
  };

  // VIGA cuadrada de a hasta b: un tono por cara, testas claras y una veta negra en cada cara
  function viga(a, b, lado, color, lado2 = lado, testa = CORTE) {
    const { alto, w } = marco(a, b);
    const esquina = (p, i, l) => p.clone().addScaledVector(alto, [1, 1, -1, -1][i] * l / 2).addScaledVector(w, [-1, 1, 1, -1][i] * l / 2);
    const A = [0, 1, 2, 3].map((i) => esquina(a, i, lado)), B = [0, 1, 2, 3].map((i) => esquina(b, i, lado2));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4; cara([A[i], A[j], B[j], B[i]], tono(color, 0.12));
      const fuera = A[i].clone().add(A[j]).multiplyScalar(0.5).sub(a).setLength(0.012), f0 = rnd(0.08, 0.5), f1 = f0 + rnd(0.2, 0.4), h = rnd(0.3, 0.7);
      const q = (f, d) => A[i].clone().lerp(A[j], h + d).lerp(B[i].clone().lerp(B[j], h + d), f).add(fuera);
      tri(q(f0, 0), q((f0 + f1) / 2, 0.06), q(f1, 0), tono(VETA, 0.15));
    }
    cara([...A].reverse(), tono(testa)); cara(B, tono(testa));
  }
  // CLAVO de cinco lados, como los del puente, apoyado en p con la cabeza mirando a n
  function clavo(p, n, r = 0.065) {
    const { alto, w } = marco(p, p.clone().add(n)), c = p.clone().addScaledVector(n, 0.015), cima = c.clone().addScaledVector(n, r * 0.55);
    const borde = Array.from({ length: 5 }, (_, k) => { const a = k * 2 * Math.PI / 5; return c.clone().addScaledVector(alto, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); });
    borde.forEach((q, k) => tri(q, borde[(k + 1) % 5], cima, new THREE.Color(CLAVO).multiplyScalar(0.8 + 0.28 * k)));
  }
  // tabla de verdad del puente, de a hasta b (cara de arriba en esa línea)
  function tabla(a, b, ancho, arriba = ARRIBA) {
    const t = TABLAS[(cual++ * 5 + 2) % TABLAS.length], { u, alto, w } = marco(a, b, arriba);
    const m = new THREE.Matrix4().makeBasis(u.multiplyScalar(a.distanceTo(b) / t.largo), alto.multiplyScalar(1.3), w.multiplyScalar(ancho / t.ancho)).setPosition(a.clone().add(b).multiplyScalar(0.5));
    for (const tr of t.tris) { const [p, q, s] = tr.p.map((v) => v.clone().applyMatrix4(m)); tri(p, q, s, tr.c); }
  }
  // CUERDA: tubo redondo de seis lados (sombreado suave)
  const redondeo = [];      // [vértice, normal] para que la cuerda no se vea a facetas
  function soga(puntos, radio, color) {
    const anillos = puntos.map((p, i) => {
      const t = puntos[Math.min(i + 1, puntos.length - 1)].clone().sub(puntos[Math.max(i - 1, 0)]).normalize(), x = t.clone().cross(Math.abs(t.y) < 0.9 ? ARRIBA : V(1, 0, 0)).normalize(), z = t.clone().cross(x);
      return [0, 1, 2, 3, 4, 5].map((k) => { const g = k * Math.PI / 3, n = x.clone().multiplyScalar(Math.cos(g)).addScaledVector(z, Math.sin(g)); return { p: p.clone().addScaledVector(n, radio), n }; });
    });
    for (let i = 0; i < puntos.length - 1; i++) for (let k = 0; k < 6; k++) {
      const l = (k + 1) % 6, q = [anillos[i][k], anillos[i][l], anillos[i + 1][l], anillos[i + 1][k]];
      for (const v of [0, 1, 2, 0, 2, 3]) { redondeo.push([pos.length / 3, q[v].n]); pos.push(q[v].p.x, q[v].p.y, q[v].p.z); col.push(color.r, color.g, color.b); }
    }
  }
  // ATADO: tres vueltas ceñidas al poste cuadrado, cada una un poco distinta, y un cabo corto en la cara de fuera
  function atado(a, b, lado, lado2, y, vueltas = [-0.14, 0, 0.14]) {
    const f = (y - a.y) / (b.y - a.y), { u, alto, w } = marco(a, b), h = (lado + (lado2 - lado) * f) / 2 + 0.04, k = h - 0.11;
    const centro = a.clone().lerp(b, f), contorno = [[h, -k], [h, k], [k, h], [-k, h], [-h, k], [-h, -k], [-k, -h], [k, -h]];
    const P = (x, z, sube) => centro.clone().addScaledVector(u, sube).addScaledVector(alto, x).addScaledVector(w, z);
    vueltas.forEach((sube, v) => {
      const caida = rnd(-0.025, 0.025), vuelta = contorno.map(([x, z]) => P(x, z, sube + caida * x / h));
      soga([...vuelta, vuelta[0], vuelta[1]], 0.064, tono(v === 1 ? 0xc3a468 : CUERDA, 0.03));
    });
    const fuera = V(0, 0, Math.sign(centro.z)), sale = P(0.09, centro.z > 0 ? -h : h, -0.1).addScaledVector(fuera, 0.07);
    soga([sale, sale.clone().add(V(0.03, -0.24, 0)), sale.clone().add(V(0.1, -0.46, 0))], 0.045, tono(0xc3a468, 0.03));
  }
  return { pos, col, redondeo, rnd, tri, cara, tono, marco, viga, clavo, tabla, atado, soga };
}

export function torre() {
  const { pos, col, redondeo, rnd, tri, cara, tono, viga, clavo, tabla, atado } = taller();

  const SUELO = 5.6, ABAJO = 2.45, ARR = 2.05, POSTE = 0.56;
  const esquinas = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const pata = ([x, z], y) => { const m = ABAJO + (ARR - ABAJO) * y / SUELO; return V(x * m, y, z * m); };
  const TONOS = [DORADO, ROJIZO, CLARO, PARDO];      // cada poste principal, de un color

  // --- patas: postes, zapatas, travesaño a media altura (menos delante), jabalcones y atados ---
  esquinas.forEach((e, i) => {
    const a = pata(e, -0.2), b = pata(e, SUELO - 0.1);
    viga(a, b, POSTE, TONOS[i], POSTE * 0.9);
    viga(pata(e, -0.15), pata(e, 0.45), 0.82, TONOS[(i + 2) % 4]);
    const f = esquinas[(i + 1) % 4];
    if (i !== 0) viga(pata(e, 2.9), pata(f, 2.9), 0.3, TONOS[(i + 1) % 4]);
    for (const [p, q] of [[e, f], [f, e]]) viga(pata(p, 3.9), pata(p, SUELO - 0.4).lerp(pata(q, SUELO - 0.4), 0.27), 0.24, TONOS[(i + 3) % 4]);
    atado(a, b, POSTE, POSTE * 0.9, 3.95);      // ata la unión del jabalcón
    for (const y of [2.9]) if (i !== 0) { clavo(pata(e, y).add(V(e[0] * 0.25, 0, 0)), V(e[0], 0, 0)); clavo(pata(e, y).add(V(0, 0, e[1] * 0.25)), V(0, 0, e[1])); }
  });

  // --- plataforma: dos vigas maestras que asoman, dos cantos y el suelo de tablas clavadas ---
  for (const z of [-ARR, ARR]) viga(V(-2.72, SUELO - 0.22, z), V(2.72, SUELO - 0.22, z), 0.44, ROJIZO);
  for (const x of [-ARR, ARR]) viga(V(x, SUELO - 0.24, -ARR), V(x, SUELO - 0.24, ARR), 0.4, DORADO);
  for (const x of [-2.42, 2.42]) viga(V(x, SUELO - 0.16, -2.6), V(x, SUELO - 0.16, 2.6), 0.32, PARDO);
  const LOSAS = 12, PASO = 5.3 / LOSAS;
  for (let k = 0; k < LOSAS; k++) {
    const x = -2.65 + PASO * (k + 0.5);
    tabla(V(x, SUELO + 0.14, -2.72 - rnd(-0.08, 0.14)), V(x, SUELO + 0.14, 2.72 + rnd(-0.08, 0.14)), PASO - 0.02);
    for (const z of [-ARR, ARR]) clavo(V(x, SUELO + 0.14, z), ARRIBA);
  }

  // --- barandilla: postes, barrote a media altura y pasamanos encima; hueco de la escalera entre dos postes ---
  const B = 2.45, Y0 = SUELO + 0.1, H = 1.45;
  for (const [x, z] of [[-B, B], [B, B], [B, -B], [-B, -B], [0, -B], [-B, 0], [B, 0], [-0.95, B], [0.95, B]]) viga(V(x, Y0, z), V(x, Y0 + H, z), 0.26, x * z > 0 ? CLARO : DORADO);
  const tramos = [[-B, -B, B, -B], [-B, -B, -B, B], [B, -B, B, B], [-B, B, -0.95, B], [0.95, B, B, B]];
  for (const [x1, z1, x2, z2] of tramos) {
    const d = V(x2 - x1, 0, z2 - z1).normalize().multiplyScalar(0.17);
    viga(V(x1, Y0 + H + 0.09, z1).sub(d), V(x2, Y0 + H + 0.09, z2).add(d), 0.2, ROJIZO);
    viga(V(x1, Y0 + 0.75, z1), V(x2, Y0 + 0.75, z2), 0.16, DORADO);
    for (const [x, z] of [[x1, z1], [x2, z2]]) clavo(V(x, Y0 + H + 0.19, z), ARRIBA);
  }

  // --- postes del tejado y su marco ---
  const techo = SUELO + 3.15;
  esquinas.forEach(([x, z], i) => viga(V(x * 1.95, SUELO + 0.1, z * 1.95), V(x * 1.95, techo, z * 1.95), 0.34, TONOS[(i + 1) % 4]));
  for (const z of [-1.95, 1.95]) viga(V(-2.3, techo, z), V(2.3, techo, z), 0.28, ROJIZO);
  for (const x of [-1.95, 1.95]) viga(V(x, techo - 0.02, -2.3), V(x, techo - 0.02, 2.3), 0.27, ROJIZO);

  // --- tejado a cuatro aguas por HILADAS: cada tabla solapa a la de abajo; las juntas van a distinta altura ---
  const E = 2.85, ALERO = techo + 0.12, ALTO = 1.75, GR = 0.1;
  const HILADAS = [[-1, -0.3, 0.38, 1], [-1, 0.12, 1], [-1, -0.2, 1], [-1, 1]];
  for (let lado = 0; lado < 4; lado++) {
    const giro = (v) => v.applyAxisAngle(ARRIBA, lado * Math.PI / 2);
    const n = giro(V(0, E, ALTO).normalize());
    HILADAS.forEach((juntas, r) => {
      const t0 = r / 4, t1 = Math.min(1, (r + 1) / 4 + 0.035);
      for (let k = 0; k < juntas.length - 1; k++) {
        const f0 = juntas[k] + (k ? 0.008 : 0), f1 = juntas[k + 1], cae = rnd(-0.035, 0.035);
        const P = (f, t, sale) => giro(V(f * E * (1 - t), ALERO + t * ALTO, E * (1 - t))).addScaledVector(n, sale);
        const top = [P(f0, t0 + cae * (r ? 1 : 0.5), 0.09), P(f1, t0 + cae * (r ? 1 : 0.5), 0.09), P(f1, t1, 0.015), P(f0, t1, 0.015)];
        const bajo = top.map((v) => v.clone().addScaledVector(n, -GR));
        const hex = [PARDO, 0x8f6e4e, 0xb99466, 0x98704c][(lado + r * 2 + k) % 4], c = tono(hex, 0.07);
        cara(top, c); cara([...bajo].reverse(), tono(0x6b4a32));
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cara([top[i], bajo[i], bajo[j], top[j]], i === 0 ? tono(CORTE, 0.05) : c); }
        if (r < 3) {
          const g = (u, v) => top[0].clone().lerp(top[1], u).lerp(top[3].clone().lerp(top[2], u), v).addScaledVector(n, 0.008);
          const u0 = rnd(0.25, 0.75);
          tri(g(u0, 0.08), g(u0 + 0.016, 0.5), g(u0, 0.92), tono(VETA));
          if (k % 2 === 0) tri(g(u0 + 0.12, 0.45), g(u0 + 0.13, 0.7), g(u0 + 0.12, 0.98), tono(VETA));
          if (r < 2) clavo(g(0.5 + (u0 < 0.5 ? 0.22 : -0.22), 0.3), n, 0.06);
        }
      }
    });
    viga(giro(V(-E - 0.06, ALERO + 0.06, E + 0.06)), giro(V(0, ALERO + ALTO + 0.14, 0)), 0.2, ROJIZO, 0.16);      // caballete de la esquina
  }
  viga(V(0, ALERO + ALTO - 0.05, 0), V(0, ALERO + ALTO + 0.42, 0), 0.46, PARDO, 0.3);      // remate

  // --- escalera: dos largueros apoyados en el canto del suelo y peldaños clavados ---
  const pie = V(0, -0.1, 4.5), alto = V(0, SUELO + 0.6, 2.82);
  for (const x of [-0.6, 0.6]) viga(pie.clone().setX(x), alto.clone().setX(x), 0.22, ROJIZO);
  for (let k = 1; k <= 8; k++) {
    const p = pie.clone().lerp(alto, k / 9);
    viga(V(-0.82, p.y, p.z + 0.1), V(0.82, p.y, p.z + 0.1), 0.2, k % 3 ? CLARO : DORADO);
    for (const x of [-0.6, 0.6]) clavo(V(x, p.y, p.z + 0.2), V(0, 0, 1), 0.055);
  }

  // --- mástil con remate y banderín de dos puntas con estrella ---
  const cima = ALERO + ALTO + 0.4, punta = V(0, cima + 2.14, 0), base = cima + 1.86;
  viga(V(0, cima, 0), V(0, base, 0), 0.13, PARDO);
  for (let k = 0; k < 4; k++) {      // remate en rombo
    const en = (n) => V(0.11 * Math.cos(n * Math.PI / 2), base + 0.1, 0.11 * Math.sin(n * Math.PI / 2)), c = tono(CLARO, 0.1);
    tri(en(k), punta, en(k + 1), c); tri(en(k + 1), V(0, base - 0.02, 0), en(k), c);
  }
  const desdeBandera = pos.length / 3;      // a partir de aquí, los vértices que mueve el viento
  bandera(cara, cima);

  return situar(acabar(pos, col, desdeBandera, redondeo));
}

// TORRE DE LEJOS: la misma silueta y colores sin vetas, clavos ni cuerda redonda (para cuando ocupa pocos píxeles)
export function torreLejos() {
  const pos = [], col = [];
  const tri = (a, b, c, color) => { for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b); } };
  const cara = (vs, color) => { for (let i = 1; i < vs.length - 1; i++) tri(vs[0], vs[i], vs[i + 1], color); };
  const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  // palo cuadrado sin testas (8 triángulos)
  function palo(a, b, lado, color, lado2 = lado) {
    const u = b.clone().sub(a).normalize(), ref = Math.abs(u.y) > 0.99 ? V(1, 0, 0) : ARRIBA, alto = ref.clone().addScaledVector(u, -u.dot(ref)).normalize(), w = u.clone().cross(alto);
    const esq = (p, i, l) => p.clone().addScaledVector(alto, [1, 1, -1, -1][i] * l / 2).addScaledVector(w, [-1, 1, 1, -1][i] * l / 2);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cara([esq(a, i, lado), esq(a, j, lado), esq(b, j, lado2), esq(b, i, lado2)], C(color, [1, 0.93, 1.05, 0.97][i])); }
  }
  // cinta plana mirando a n (2 triángulos, se ve por las dos caras)
  function cinta(a, b, ancho, n, color) {
    const w = b.clone().sub(a).normalize().cross(n).normalize().multiplyScalar(ancho / 2);
    cara([a.clone().sub(w), b.clone().sub(w), b.clone().add(w), a.clone().add(w)], C(color));
  }
  const SUELO = 5.6, ABAJO = 2.45, ARR = 2.05, POSTE = 0.56, TONOS = [DORADO, ROJIZO, CLARO, PARDO];
  const esquinas = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const pata = ([x, z], y) => { const m = ABAJO + (ARR - ABAJO) * y / SUELO; return V(x * m, y, z * m); };
  const fuera = (p, q) => V(p[0] + q[0], 0, p[1] + q[1]).normalize();
  esquinas.forEach((e, i) => {
    const f = esquinas[(i + 1) % 4];
    palo(pata(e, -0.2), pata(e, SUELO - 0.1), POSTE, TONOS[i], POSTE * 0.9);
    palo(pata(e, -0.15), pata(e, 0.45), 0.82, TONOS[(i + 2) % 4]);
    if (i !== 0) palo(pata(e, 2.9), pata(f, 2.9), 0.3, TONOS[(i + 1) % 4]);
    for (const [p, q] of [[e, f], [f, e]]) cinta(pata(p, 3.9), pata(p, SUELO - 0.4).lerp(pata(q, SUELO - 0.4), 0.27), 0.28, fuera(e, f), TONOS[(i + 3) % 4]);
    palo(pata(e, 3.78), pata(e, 4.12), POSTE + 0.1, 0xc3a468);      // la cuerda, como una banda
  });
  // plataforma: un bloque con las tablas pintadas por franjas
  const X = 2.65, Z = 2.72, Y1 = SUELO + 0.14, Y0 = SUELO - 0.4, maderas = [0xa98258, 0x8f6e4e, 0xb99466, 0x86705a];
  for (let k = 0; k < 6; k++) { const x0 = -X + k * X / 3, x1 = x0 + X / 3; cara([V(x0, Y1, Z), V(x1, Y1, Z), V(x1, Y1, -Z), V(x0, Y1, -Z)], C(maderas[k % 4])); }
  const borde = [V(-X, 0, Z), V(X, 0, Z), V(X, 0, -Z), V(-X, 0, -Z)];
  for (let i = 0; i < 4; i++) { const p = borde[i], q = borde[(i + 1) % 4]; cara([p.clone().setY(Y0), q.clone().setY(Y0), q.clone().setY(Y1), p.clone().setY(Y1)], C(ROJIZO)); }
  cara(borde.map((p) => p.clone().setY(Y0)).reverse(), C(0x6b4a32));
  // barandilla
  const B = 2.45, R = SUELO + 0.1, H = 1.45;
  for (const [x, z] of [[-B, B], [B, B], [B, -B], [-B, -B], [0, -B], [-B, 0], [B, 0], [-0.95, B], [0.95, B]]) cinta(V(x, R, z), V(x, R + H, z), 0.28, V(x, 0, Math.abs(x) < 1 ? z * 4 : z).normalize(), x * z > 0 ? CLARO : DORADO);
  for (const [x1, z1, x2, z2] of [[-B, -B, B, -B], [-B, -B, -B, B], [B, -B, B, B], [-B, B, -0.95, B], [0.95, B, B, B]]) {
    palo(V(x1, R + H + 0.09, z1), V(x2, R + H + 0.09, z2), 0.2, ROJIZO);
    cinta(V(x1, R + 0.75, z1), V(x2, R + 0.75, z2), 0.18, V(x1 + x2, 0, z1 + z2).normalize(), DORADO);
  }
  // tejado: cuatro aguas en cuatro franjas de color, forro, aleros y caballetes
  const techo = SUELO + 3.15, E = 2.85, ALERO = techo + 0.12, ALTO = 1.75;
  esquinas.forEach(([x, z], i) => palo(V(x * 1.95, SUELO + 0.1, z * 1.95), V(x * 1.95, techo, z * 1.95), 0.34, TONOS[(i + 1) % 4]));
  const pico = V(0, ALERO + ALTO, 0);
  for (let lado = 0; lado < 4; lado++) {
    const giro = (v) => v.applyAxisAngle(ARRIBA, lado * Math.PI / 2);
    const P = (f, t) => giro(V(f * E * (1 - t), ALERO + t * ALTO + 0.06, E * (1 - t)));
    for (let r = 0; r < 4; r++) {
      const color = C([0xa07e60, 0x8f6e4e, 0xb99466, 0x98704c][(lado + r) % 4]);
      if (r < 3) cara([P(-1, r / 4), P(1, r / 4), P(1, (r + 1) / 4), P(-1, (r + 1) / 4)], color);
      else tri(P(-1, 0.75), P(1, 0.75), P(0, 1), color);
    }
    tri(giro(V(E, ALERO - 0.05, E)), giro(V(-E, ALERO - 0.05, E)), pico.clone().setY(ALERO + ALTO - 0.15), C(0x6b4a32));
    cinta(giro(V(-E, ALERO, E)), giro(V(E, ALERO, E)), 0.14, giro(V(0, 0, 1)), 0x8f6e4e);
    palo(giro(V(-E - 0.06, ALERO + 0.06, E + 0.06)), giro(V(0, ALERO + ALTO + 0.14, 0)), 0.2, ROJIZO, 0.16);
  }
  palo(V(0, ALERO + ALTO - 0.05, 0), V(0, ALERO + ALTO + 0.42, 0), 0.46, PARDO, 0.3);
  // escalera
  const pie = V(0, -0.1, 4.5), alto = V(0, SUELO + 0.6, 2.82);
  for (const x of [-0.6, 0.6]) palo(pie.clone().setX(x), alto.clone().setX(x), 0.22, ROJIZO);
  for (let k = 1; k <= 8; k++) { const p = pie.clone().lerp(alto, k / 9); cinta(V(-0.82, p.y, p.z + 0.12), V(0.82, p.y, p.z + 0.12), 0.22, V(0, 0, 1), k % 3 ? CLARO : DORADO); }
  // mástil, remate y banderín
  const cima = ALERO + ALTO + 0.4, base = cima + 1.86;
  palo(V(0, cima, 0), V(0, base, 0), 0.13, PARDO);
  for (let k = 0; k < 4; k++) { const en = (n) => V(0.11 * Math.cos(n * Math.PI / 2), base + 0.1, 0.11 * Math.sin(n * Math.PI / 2)); tri(en(k), V(0, cima + 2.14, 0), en(k + 1), C(CLARO)); }
  const desdeBandera = pos.length / 3;
  bandera(cara, cima);
  return situar(acabar(pos, col, desdeBandera));
}

// LA TORRE DEL JUEGO: cambia sola a la simple cuando la cámara está lejos
export const CAMBIO_LEJOS = 38 * ESCALA_TORRE;      // metros
export function torreNiveles() {
  const lod = new THREE.LOD();
  lod.addLevel(torre(), 0); lod.addLevel(torreLejos(), CAMBIO_LEJOS, 0.08);      // 0.08: margen para que no parpadee en el límite
  for (const n of lod.levels) n.object.userData.mapa = null;
  return situar(lod);
}

// un tramo de puente tal cual está en el juego, para compararlo en el visor
export function puenteDeVerdad() { const g = gRecto.scene.clone(); const fuera = []; g.traverse((o) => { if (o.name.startsWith('COL_')) fuera.push(o); else if (o.isMesh) o.castShadow = o.receiveShadow = true; }); fuera.forEach((o) => o.removeFromParent()); return g; }

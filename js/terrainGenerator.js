// Datos puros del mundo (sin Three.js ni Rapier): altura del terreno, río y constantes.
// Se usa tanto en el juego como en el test de físicas por consola.

export const WORLD = {
  size: 80,          // metros por lado
  cell: 0.5,         // tamaño de cada cuadrado del terreno
  waterLevel: 0,
  start: { x: 8, z: 16, yaw: Math.PI }, // mira hacia el norte (-z), hacia el río
};

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createHeightFn(noise2D, opts = {}) {
  const [bankA, bankB] = opts.riverBank || [2.2, 6.5];   // ancho del lecho y de las orillas
  const rough = opts.rough ?? 1, moundK = opts.mound ?? 1, poolK = opts.pool ?? 1;   // rugosidad del terreno, altura de la montaña y profundidad de las pozas
  const half = opts.half || WORLD.size / 2;   // 30-nov: mitad del mundo en unidades base (los muros de montaña empiezan al 78 % de esto)
  const fbm = (x, z) => {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < 4; i++) { s += a * noise2D(x * f, z * f); n += a; a *= 0.5; f *= 2; }
    return s / n;
  };
  // eje del río (z en función de x): serpentea de este a oeste
  const riverZ = (x) => 1.0 + 5 * Math.sin(x * 0.07 + 0.6) + 2 * Math.sin(x * 0.19);

  function h(x, z) {
    let y = 1.7 + fbm(x * 0.03 + 7, z * 0.03 - 3) * 1.5 * rough;
    y += noise2D(x * 0.9, z * 0.9) * 0.05 * rough;

    // zona rocosa al norte del río
    const rock = smooth(-8, -24, z);
    y += rock * (Math.abs(noise2D(x * 0.12 + 40, z * 0.12)) * 1.6 + noise2D(x * 0.35, z * 0.35 + 9) * 0.25) * rough;

    // montículo grande para trepar
    const dx = x + 16, dz = z + 32;
    y += 6.5 * moundK * Math.exp(-(dx * dx + dz * dz) / (2 * 5.5 * 5.5));

    // río: vado poco profundo y pozas profundas
    const d = Math.abs(z - riverZ(x));
    const carve = 1 - smooth(bankA, bankB, d);
    const pool = smooth(-0.1, 0.5, noise2D(x * 0.07 + 11, 2));
    const bed = -0.12 - 0.4 * pool * poolK + noise2D(x * 0.4, 5) * 0.03 * rough;
    y += (bed - y) * carve;

    // claro de salida plano
    const sd = Math.hypot(x - WORLD.start.x, z - WORLD.start.z);
    y += (1.9 - y) * (1 - smooth(4, 10, sd));

    // muros de montaña en los bordes para no salirse del mundo
    const r = Math.max(Math.abs(x), Math.abs(z)) / half;
    y += smooth(0.8, 0.9, r) * 20 + smooth(0.9, 1.0, r) * 10;   // 30-nov: muro más empinado (~60°): la marcha 1 subía por el borde y se salía del mundo
    return y;
  }
  return { h, riverZ };
}

// Malla indexada del terreno (la usa el collider). Vértice (i,j) -> x = -half + i*cell, z = -half + j*cell
export function buildGrid(h, size = WORLD.size, cell = WORLD.cell) {
  const n = Math.round(size / cell);
  const half = size / 2;
  const vertices = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const k = (j * (n + 1) + i) * 3;
      const x = -half + i * cell, z = -half + j * cell;
      vertices[k] = x; vertices[k + 1] = h(x, z); vertices[k + 2] = z;
    }
  }
  const indices = new Uint32Array(n * n * 6);
  let t = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + (n + 1), d = c + 1;
      // sentido antihorario visto desde arriba (+y) para que las normales miren hacia arriba
      indices[t++] = a; indices[t++] = c; indices[t++] = b;
      indices[t++] = b; indices[t++] = c; indices[t++] = d;
    }
  }
  return { n, vertices, indices };
}

// Alturas para el collider heightfield de Rapier. Comprobado con test/hf-probe2.mjs:
// índice = xi * (n+1) + zi, el collider está centrado en el origen y su diagonal por celda
// es (xi+1,zi)-(xi,zi+1), la misma que usa buildGrid, así que visual y físico coinciden.
export function gridHeights(grid) {
  const V = grid.n + 1;
  const heights = new Float32Array(V * V);
  for (let zi = 0; zi < V; zi++) {
    for (let xi = 0; xi < V; xi++) heights[xi * V + zi] = grid.vertices[(zi * V + xi) * 3 + 1];
  }
  return heights;
}

// Mundo a tamaño real a partir del mismo terreno: se ensancha ×K en horizontal y ×Kh en vertical; por debajo de la
// superficie del agua (y < 0) el lecho se aplana (×neg) para que el río se pueda vadear con un camión.
export function realHeightFn(h0, K = 4, Kh = 4, neg = 0.4) {
  return (x, z) => { const y = h0(x / K, z / K); return y >= 0 ? y * Kh : y * Kh * neg; };
}

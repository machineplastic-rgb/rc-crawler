// Escenario visual: terreno low poly, rocas (InstancedMesh + colliders convexos), pinos, río, cielo y nubes.
import * as THREE from 'three';
import { WORLD, smooth, mulberry32 } from './terrainGenerator.js';
import { patchCurvature, curveUniforms } from './curvedWorld.js';

// Tema de color único: «bosque» (hierba verde-amarillenta pintada, tierra marrón, piedra gris azulada, luz clara y suave). Los temas antiguos (verano, otoño) se eliminaron el 29-nov.
const THEMES = {
  bosque: {
    horizon: 0xf3e8d4, skyTop: 0x9fcbe8, fogK: 1,
    hemiSky: 0xfff6e6, hemiGround: 0xd2c34a, hemiI: 2.1, sun: 0xfff3d0, sunI: 1.9, sunDir: [-0.55, 0.7, 0.4],
    grass: [0xb7bf22, 0xa8b21e, 0xc6cd34], sand: 0x7d5534, bed: 0x5a3d26, rock: 0x9aa0b4, rockHi: 0xd2d5e0,
    leaves: [0xd9c98a, 0xc2cf3a], leafChance: 0.05, pine: [0x4a5a18, 0x56681c, 0x66781f], trunk: 0x5a2f26,
    aspen: null, bushes: [0x6a7a1c], water: [0x7fcad2, 0x3f93b3], cloud: 0xe8f0ff,
    pines: 0, aspens: 0, bushCount: 0, jitter: 0.04,
  },
};
export const THEME_NAME = 'bosque';
export const T = THEMES[THEME_NAME];
export const COLORS = { horizon: T.horizon, skyTop: T.skyTop };

// ---------------------------------------------------------------- terreno
export function buildTerrainMesh(grid, hs = 1, extra = {}) {   // hs: escala de alturas (1 = mundo pequeño); extra.dirt(x,z) = 0..1 de camino de tierra
  const { n, vertices, indices } = grid;
  const tris = n * n * 2;
  const pos = new Float32Array(tris * 9);
  const col = new Float32Array(tris * 9);
  const rng = mulberry32(99);
  const sand = new THREE.Color(T.sand), bed = new THREE.Color(T.bed), mud = new THREE.Color(0xb59a6a);
  const [g1, g2, g3] = T.grass.map((h) => new THREE.Color(h));
  const rock = new THREE.Color(T.rock), rockHi = new THREE.Color(T.rockHi);
  const leaves = (T.leaves || []).map((h) => new THREE.Color(h));
  const c = new THREE.Color();
  for (let t = 0; t < tris; t++) {
    const ia = indices[t * 3] * 3, ib = indices[t * 3 + 1] * 3, ic = indices[t * 3 + 2] * 3;
    for (let k = 0; k < 3; k++) {
      const i = indices[t * 3 + k] * 3;
      pos[t * 9 + k * 3] = vertices[i]; pos[t * 9 + k * 3 + 1] = vertices[i + 1]; pos[t * 9 + k * 3 + 2] = vertices[i + 2];
    }
    const ax = vertices[ib] - vertices[ia], ay = vertices[ib + 1] - vertices[ia + 1], az = vertices[ib + 2] - vertices[ia + 2];
    const bx = vertices[ic] - vertices[ia], by = vertices[ic + 1] - vertices[ia + 1], bz = vertices[ic + 2] - vertices[ia + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const ny1 = ny / Math.hypot(nx, ny, nz);
    const yAvg = (vertices[ia + 1] + vertices[ib + 1] + vertices[ic + 1]) / 3;

    const r = rng();
    c.copy(r < 0.4 ? g1 : r < 0.75 ? g2 : g3);
    if (leaves.length && rng() < T.leafChance) c.lerp(leaves[Math.floor(rng() * leaves.length)], 0.7);   // hojarasca
    c.lerp(sand, smooth(0.65 * hs, 0.28 * hs, yAvg));
    if (extra.dirt) { const fx = (vertices[ia] + vertices[ib] + vertices[ic]) / 3, fz = (vertices[ia + 2] + vertices[ib + 2] + vertices[ic + 2]) / 3; c.lerp(sand, extra.dirt(fx, fz) * 0.92); }   // caminos de tierra                 // orillas arenosas
    c.lerp(bed, smooth(0.05 * hs, -0.25 * hs, yAvg) * 0.8);            // fondo del río
    c.lerp(mud, smooth(0.6, 0.15, yAvg) * 0.0);
    c.lerp(rock, smooth(0.9, 0.72, ny1));                    // roca en pendientes fuertes
    c.lerp(rockHi, smooth(4.5 * hs, 7.5 * hs, yAvg) * 0.8);
    const jt = T.jitter ?? 0.14, j = 1 - jt / 2 + rng() * jt;   // variación de color entre caras (el bosque la quiere mínima: hierba pintada continua)
    c.r *= j; c.g *= j; c.b *= j;
    for (let k = 0; k < 3; k++) { col[t * 9 + k * 3] = c.r; col[t * 9 + k * 3 + 1] = c.g; col[t * 9 + k * 3 + 2] = c.b; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------- terreno PINTADO (texturas, no colores planos)
// Texturas pintadas a mano (pinceladas suaves) generadas al arrancar, sin imágenes externas, que se repiten sin costuras,
// y un terreno con normales suaves donde la hierba, la tierra y la roca se mezclan con transiciones continuas.
function paintTexture(base, blotches, opts = {}) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'), rng = mulberry32(opts.seed || 1);
  ctx.fillStyle = base; ctx.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { ctx.save(); ctx.translate(ox, oy); fn(); ctx.restore(); } };
  for (let i = 0; i < (opts.count || 520); i++) {
    const x = rng() * N, y = rng() * N, rx = 10 + rng() * 38, ry = 6 + rng() * 22, rot = rng() * Math.PI, col = blotches[Math.floor(rng() * blotches.length)];
    wrap(() => { ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = 0.10 + rng() * 0.16; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  if (opts.blades) {        // briznas de hierba: trazos cortos casi verticales
    for (let i = 0; i < opts.blades; i++) {
      const x = rng() * N, y = rng() * N, len = 6 + rng() * 14, lean = (rng() - 0.5) * 5, col = blotches[Math.floor(rng() * blotches.length)];
      wrap(() => { ctx.globalAlpha = 0.35 + rng() * 0.3; ctx.strokeStyle = col; ctx.lineWidth = 1 + rng() * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - len); ctx.stroke(); });
    }
  }
  if (opts.pebbles) {       // motas claras (piedrecitas / flores diminutas)
    for (let i = 0; i < opts.pebbles; i++) { const x = rng() * N, y = rng() * N, r = 1.5 + rng() * 3; wrap(() => { ctx.globalAlpha = 0.5; ctx.fillStyle = opts.pebbleColor || '#cdbf9a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// Estación del terreno (30-nov): tintes por tipo de suelo y nieve; se cambian en vivo con seasonUniforms.X.value
export const seasonUniforms = { uTinteHierba: { value: new THREE.Vector3(1, 1, 1) }, uTinteTierra: { value: new THREE.Vector3(1, 1, 1) }, uTinteRoca: { value: new THREE.Vector3(1, 1, 1) }, uNieve: { value: 0 }, uMojado: { value: 0 } };
// ALFOMBRA DE HIERBA (1-dic): hierbaAnime.js rellena tZona (máscara 0..1 de las zonas con hierba), uCarpet (color medio de la hierba, lineal) y uZonaK (0 en invierno); el terreno se tiñe de ese color dentro de las zonas para que no asome otro color entre las matas
export const carpetUniforms = { tZona: { value: null }, uCarpet: { value: new THREE.Vector3(0.5, 0.3, 0.05) }, uZonaK: { value: 0 }, uNoche: { value: 0 }, uHonda: { value: 0 },      // uHonda: noche cerrada (0 antes de las 00:30 … 1 a las 3:00)
  uFaroP: { value: new THREE.Vector3() }, uFaroD: { value: new THREE.Vector2(0, 1) }, uFaroL: { value: 12 }, uFaroI: { value: 0 }, uFaroW: { value: 1 } };      // uNoche (0 día … 1 noche): apaga suelo y hierba
export function buildPaintedTerrain(grid, hs = 1, extra = {}) {
  const { n, vertices, indices } = grid, V = n + 1;
  const g = new THREE.BufferGeometry();
  const normals = new Float32Array(V * V * 3), uvs = new Float32Array(V * V * 2), wts = new Float32Array(V * V * 3);
  const H = (i, j) => vertices[(Math.min(n, Math.max(0, j)) * V + Math.min(n, Math.max(0, i))) * 3 + 1];
  const cell = vertices[3] - vertices[0], TILE = extra.tile || 10;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const k = j * V + i, x = vertices[k * 3], y = vertices[k * 3 + 1], z = vertices[k * 3 + 2];
      const dx = (H(i + 1, j) - H(i - 1, j)) / (2 * cell), dz = (H(i, j + 1) - H(i, j - 1)) / (2 * cell);
      const len = Math.hypot(dx, 1, dz); normals[k * 3] = -dx / len; normals[k * 3 + 1] = 1 / len; normals[k * 3 + 2] = -dz / len;
      uvs[k * 2] = x / TILE; uvs[k * 2 + 1] = z / TILE;
      // pesos: roca en pendientes fuertes, tierra en caminos, orillas del río y manchas; el resto hierba
      const slope = 1 - normals[k * 3 + 1];
      let rock = smooth(0.14, 0.36, slope) + smooth(26 * hs / 3, 40 * hs / 3, y) * 0.8;
      let dirt = (extra.dirt ? extra.dirt(x, z) : 0) + smooth(0.7 * hs, 0.15 * hs, y) * 0.9 + (extra.noise ? smooth(0.45, 0.8, extra.noise(x * 0.025 + 5, z * 0.025)) * 0.55 : 0);
      rock = Math.min(1, rock); dirt = Math.min(1, dirt) * (1 - rock);
      const grass = Math.max(0, 1 - rock - dirt), sum = rock + dirt + grass || 1;
      wts[k * 3] = grass / sum; wts[k * 3 + 1] = dirt / sum; wts[k * 3 + 2] = rock / sum;
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('wts', new THREE.BufferAttribute(wts, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));

  // Texturas pintadas con Flow (assets/tex): hierba, tierra y roca. Si no cargaran, quedan las procedurales de reserva.
  const gr = T.grass;
  const loadTex = (url, fallback) => {
    const tex = fallback;
    new THREE.TextureLoader().load(url, (t) => {
      t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      tex.image = t.image; tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.needsUpdate = true;
    });
    return tex;
  };
  const tGrass = loadTex('./assets/tex/grass.jpg', paintTexture('#' + new THREE.Color(gr[1]).getHexString(), gr.map((h) => '#' + new THREE.Color(h).getHexString()), { seed: 11, count: 300, blades: 500 }));
  const tDirt = loadTex('./assets/tex/dirt.jpg', paintTexture('#' + new THREE.Color(T.sand).getHexString(), ['#5a3d26', '#8a6140'], { seed: 23, count: 300, pebbles: 40 }));
  const tRock = loadTex('./assets/tex/rock.jpg', paintTexture('#' + new THREE.Color(T.rock).getHexString(), ['#7c8296', '#a9aec0'], { seed: 37, count: 300 }));
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  patchCurvature(mat);
  const curved = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    curved(shader);
    Object.assign(shader.uniforms, seasonUniforms, carpetUniforms); shader.uniforms.tGrass = { value: tGrass }; shader.uniforms.tDirt = { value: tDirt }; shader.uniforms.tRock = { value: tRock };
    shader.vertexShader = 'attribute vec3 wts;\nvarying vec3 vWts;\nvarying vec2 vTUv;\nvarying vec2 vWxz;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWts = wts; vTUv = uv; vWxz = position.xz;');
    shader.fragmentShader = 'uniform float uNoche;\nuniform vec3 uTinteHierba; uniform vec3 uTinteTierra; uniform vec3 uTinteRoca; uniform float uNieve; uniform float uMojado;\nuniform sampler2D tGrass; uniform sampler2D tDirt; uniform sampler2D tRock;\nuniform sampler2D tZona; uniform vec3 uCarpet; uniform float uZonaK;\nvarying vec3 vWts;\nvarying vec2 vTUv;\nvarying vec2 vWxz;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', '// ALFOMBRA: dentro de las zonas con hierba el suelo toma el color medio de la hierba (sin dejar ver otro color entre las matas)\n float zk = smoothstep( 0.35, 0.65, texture2D( tZona, ( vWxz + 320.0 ) / 640.0 * 0.99688 + 0.00156 ).r ) * uZonaK * ( 1.0 - vWts.z );\n outgoingLight = mix( outgoingLight, uCarpet, zk );\n#include <opaque_fragment>').replace('#include <map_fragment>',
      '#include <map_fragment>\n vec3 gC = texture2D( tGrass, vTUv ).rgb; vec3 dC = texture2D( tDirt, vTUv * 1.3 ).rgb; vec3 rC = texture2D( tRock, vTUv * 0.8 ).rgb; float rl = dot( rC, vec3( 0.333 ) ); rl = 0.5 + ( rl - 0.5 ) * 0.4; rC = mix( vec3( 0.22, 0.22, 0.36 ), vec3( 0.46, 0.42, 0.55 ), smoothstep( 0.15, 0.75, rl ) );\n diffuseColor.rgb *= gC * uTinteHierba * vWts.x + dC * uTinteTierra * vWts.y + rC * uTinteRoca * vWts.z;\n diffuseColor.rgb *= 1.0 - uMojado * 0.28 * (vWts.x + vWts.y);\n float nv = uNieve * smoothstep( 0.0, 0.6, 1.0 - vWts.z * 0.85 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.93, 1.0 ) * ( 0.8 + 0.2 * gC.g ), nv * 0.88 );');
  };
  mat.customProgramCacheKey = () => 'curved-splat';
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------- rocas
function makeRockVariant(rng) {
  const geo = new THREE.IcosahedronGeometry(1, 1); // sin índice -> facetas planas
  const p = geo.attributes.position;
  const disp = new Map();
  const uniq = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500);
    if (!disp.has(key)) disp.set(key, 0.74 + rng() * 0.46);
    const d = disp.get(key);
    const ny = y < -0.45 ? 0.7 : 1; // base algo achatada
    p.setXYZ(i, x * d, y * d * ny, z * d);
    if (!uniq.has(key)) uniq.set(key, [x * d, y * d * ny, z * d]);
  }
  geo.computeVertexNormals();
  const hull = new Float32Array(uniq.size * 3);
  let k = 0;
  for (const v of uniq.values()) { hull[k++] = v[0]; hull[k++] = v[1]; hull[k++] = v[2]; }
  return { geo, hull };
}

export function buildRocks(h, riverZ, rng) {
  const variants = [0, 1, 2, 3].map(() => makeRockVariant(rng));
  const half = WORLD.size / 2 - 5;
  const items = [];
  const tryPlace = (x, z, s) => {
    const y = h(x, z);
    if (y < -0.05 || y > 9) return false;
    if (Math.hypot(x - WORLD.start.x, z - WORLD.start.z) < 6) return false;
    const sx = s * (0.85 + rng() * 0.5), sy = s * (0.55 + rng() * 0.55), sz = s * (0.85 + rng() * 0.5);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5));
    items.push({ v: Math.floor(rng() * variants.length), x, y: y + s * 0.15, z, sx, sy, sz, q });
    return true;
  };
  // dispersas por todo el mapa
  for (let i = 0; i < 90; i++) tryPlace((rng() * 2 - 1) * half, (rng() * 2 - 1) * half, 0.07 + Math.pow(rng(), 2.4) * 0.3);
  // jardín de rocas al norte del río
  let placed = 0;
  for (let i = 0; i < 2000 && placed < 190; i++) {
    const x = (rng() * 2 - 1) * half, z = -12 - rng() * (half - 8);
    const big = rng() < 0.12;
    if (tryPlace(x, z, big ? 0.38 + rng() * 0.35 : 0.08 + Math.pow(rng(), 2) * 0.3)) placed++;
  }
  // pedregal alrededor del montículo
  placed = 0;
  for (let i = 0; i < 800 && placed < 50; i++) {
    const a = rng() * Math.PI * 2, r = 3 + rng() * 9;
    if (tryPlace(-16 + Math.cos(a) * r, -32 + Math.sin(a) * r, 0.1 + Math.pow(rng(), 1.8) * 0.4)) placed++;
  }

  const meshes = [];
  const color = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const grays = [0x8b8982, 0x9b978d, 0x77756f, 0xa9a59a, 0x86837b];
  variants.forEach((vr, vi) => {
    const list = items.filter((it) => it.v === vi);
    const mat = patchCurvature(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95, metalness: 0 }));
    const im = new THREE.InstancedMesh(vr.geo, mat, list.length);
    list.forEach((it, i) => {
      m4.compose(new THREE.Vector3(it.x, it.y, it.z), it.q, new THREE.Vector3(it.sx, it.sy, it.sz));
      im.setMatrixAt(i, m4);
      color.setHex(grays[Math.floor(rng() * grays.length)]);
      const j = 0.9 + rng() * 0.2; color.r *= j; color.g *= j; color.b *= j;
      im.setColorAt(i, color);
    });
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    im.instanceMatrix.needsUpdate = true;
    meshes.push(im);
  });

  // puntos del casco convexo de cada roca, en coordenadas del mundo
  const hulls = items.map((it) => {
    const vr = variants[it.v];
    const out = new Float32Array(vr.hull.length);
    const v = new THREE.Vector3();
    for (let i = 0; i < vr.hull.length; i += 3) {
      v.set(vr.hull[i] * it.sx, vr.hull[i + 1] * it.sy, vr.hull[i + 2] * it.sz).applyQuaternion(it.q);
      out[i] = v.x + it.x; out[i + 1] = v.y + it.y; out[i + 2] = v.z + it.z;
    }
    return out;
  });
  return { meshes, hulls, count: items.length };
}

// ---------------------------------------------------------------- pinos
function mergeParts(parts) {
  const geos = parts.map(({ geo, color, matrix }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    return g;
  });
  const total = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

export function buildPines(h, riverZ, rng, taken = []) {
  const Tr = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const geo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.11, 0.17, 2.2, 6), color: T.trunk, matrix: Tr(0, 1.1, 0) },
    { geo: new THREE.ConeGeometry(1.15, 1.7, 7), color: T.pine[0], matrix: Tr(0, 2.45, 0) },
    { geo: new THREE.ConeGeometry(0.9, 1.5, 7), color: T.pine[1], matrix: Tr(0, 3.3, 0) },
    { geo: new THREE.ConeGeometry(0.62, 1.3, 7), color: T.pine[2], matrix: Tr(0, 4.1, 0) },
  ]);
  const items = [];
  const half = WORLD.size / 2 - 4;
  for (let i = 0; i < 1500 && items.length < T.pines; i++) {
    const x = (rng() * 2 - 1) * half, z = (rng() * 2 - 1) * half;
    const y = h(x, z);
    if (y < 0.9 || y > 4.2) continue;
    const slope = Math.hypot(h(x + 0.6, z) - y, h(x, z + 0.6) - y) / 0.6;
    if (slope > 0.45) continue;
    if (Math.abs(z - riverZ(x)) < 9) continue;
    if (Math.hypot(x - WORLD.start.x, z - WORLD.start.z) < 9) continue;
    if (items.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 3)) continue;
    items.push({ x, y, z, s: 0.7 + rng() * 0.8, r: rng() * 6.28, hh: 1.1, rad: 0.15 });
  }
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  items.forEach((t, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r);
    m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
    im.setMatrixAt(i, m4);
  });
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  return { mesh: im, trunks: items };
}

// ---------------------------------------------------------------- álamos otoñales y arbustos
export function buildAspens(h, riverZ, rng, taken) {
  if (!T.aspen || !T.aspens) return { meshes: [], trunks: [] };
  const Tr = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  const make = (cols) => mergeParts([
    { geo: new THREE.CylinderGeometry(0.07, 0.11, 2.6, 5), color: T.aspen.trunk, matrix: Tr(0, 1.3, 0) },
    { geo: new THREE.IcosahedronGeometry(1, 0), color: cols[0], matrix: Tr(0, 2.7, 0, 0.95, 1.1, 0.95) },
    { geo: new THREE.IcosahedronGeometry(1, 0), color: cols[1], matrix: Tr(0.05, 3.6, 0.03, 0.75, 0.95, 0.75) },
    { geo: new THREE.IcosahedronGeometry(1, 0), color: cols[2], matrix: Tr(0, 4.3, 0, 0.5, 0.65, 0.5) },
  ]);
  const geos = [make(T.aspen.gold), make(T.aspen.rust)];
  const half = WORLD.size / 2 - 4;
  const items = [];
  for (let i = 0; i < 3000 && items.length < T.aspens; i++) {
    const x = (rng() * 2 - 1) * half, z = (rng() * 2 - 1) * half;
    const y = h(x, z);
    if (y < 0.7 || y > 4.6) continue;
    const slope = Math.hypot(h(x + 0.6, z) - y, h(x, z + 0.6) - y) / 0.6;
    if (slope > 0.5) continue;
    if (Math.abs(z - riverZ(x)) < 7) continue;
    if (Math.hypot(x - WORLD.start.x, z - WORLD.start.z) < 8) continue;
    if (items.some((t) => Math.hypot(t.x - x, t.z - z) < 3.2) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 3)) continue;
    items.push({ x, y, z, s: 0.75 + rng() * 0.75, r: rng() * 6.28, hh: 1.3, rad: 0.1, v: rng() < 0.6 ? 0 : 1 });
  }
  const meshes = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  geos.forEach((geo, vi) => {
    const list = items.filter((t) => t.v === vi);
    const mat = patchCurvature(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, t.r);
      m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    meshes.push(im);
  });
  return { meshes, trunks: items };
}

export function buildBushes(h, riverZ, rng) {
  if (!T.bushCount) return null;
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = patchCurvature(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }));
  const items = [];
  const half = WORLD.size / 2 - 3;
  for (let i = 0; i < 3000 && items.length < T.bushCount; i++) {
    const x = (rng() * 2 - 1) * half, z = (rng() * 2 - 1) * half, y = h(x, z);
    if (y < 0.55 || y > 5 || Math.abs(z - riverZ(x)) < 4 || Math.hypot(x - WORLD.start.x, z - WORLD.start.z) < 5) continue;
    items.push({ x, y, z, s: 0.18 + rng() * 0.4, r: rng() * 6.28, c: T.bushes[Math.floor(rng() * T.bushes.length)] });
  }
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  items.forEach((t, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r);
    m4.compose(new THREE.Vector3(t.x, t.y + t.s * 0.35, t.z), q, new THREE.Vector3(t.s * 1.3, t.s * 0.8, t.s * 1.3));
    im.setMatrixAt(i, m4);
    col.setHex(t.c); const j = 0.88 + rng() * 0.24; col.r *= j; col.g *= j; col.b *= j; im.setColorAt(i, col);
  });
  im.receiveShadow = true; im.frustumCulled = false;
  return im;
}

// ---------------------------------------------------------------- agua
// Agua (30-nov, referencia: el río turquesa del GIF «Whinch»): color por PROFUNDIDAD (orilla clara y transparente -> centro profundo y más oscuro), espuma blanca en la orilla y en los
// tramos poco profundos que corre con la corriente (el río va a lo largo de x), destellos del sol y flujo. La profundidad sale de una textura 512x512 con la altura real del terreno (opts.h).
export function buildWater(size = WORLD.size, seg = 160, opts = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  let depthTex = null;
  if (opts.h) {
    const N = 1024, data = new Uint8Array(N * N * 4), lvl = WORLD.waterLevel;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const d = Math.min(2, Math.max(0, lvl - opts.h((i / (N - 1) - 0.5) * size, (j / (N - 1) - 0.5) * size))), k = (j * N + i) * 4;
      data[k] = Math.round(d / 2 * 255); data[k + 1] = 0; data[k + 2] = 0; data[k + 3] = 255;
    }
    depthTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); depthTex.magFilter = THREE.LinearFilter; depthTex.minFilter = THREE.LinearFilter; depthTex.wrapS = depthTex.wrapT = THREE.ClampToEdgeWrapping; depthTex.needsUpdate = true;
  }
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uPlayerPos: curveUniforms.uPlayerPos,
      uCurvature: curveUniforms.uCurvature,
      uShallow: { value: new THREE.Color(T.water[0]) },
      uDeep: { value: new THREE.Color(T.water[1]) },
      uSize: { value: size }, uHasDepth: { value: depthTex ? 1 : 0 }, tDepth: { value: depthTex },
    },
  ]);
  // UniformsUtils.merge CLONA los valores: hay que volver a enlazar los uniforms compartidos de la curvatura, si no el agua no sigue al resto del mundo
  uniforms.uPlayerPos = curveUniforms.uPlayerPos; uniforms.uCurvature = curveUniforms.uCurvature; uniforms.tDepth.value = depthTex;
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime; uniform vec3 uPlayerPos; uniform float uCurvature;
      varying vec3 vWorld; varying float vWave;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        float w = sin( wp.x * 1.7 + uTime * 1.3 ) * 0.5 + sin( wp.z * 2.3 + uTime * 1.7 ) * 0.35 + sin( ( wp.x + wp.z ) * 3.1 + uTime * 2.1 ) * 0.15;
        wp.y += w * 0.012;
        vWave = w; vWorld = wp.xyz;
        vec2 dd = wp.xz - uPlayerPos.xz;
        wp.y -= dot( dd, dd ) * uCurvature;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uShallow; uniform vec3 uDeep; uniform float uTime; uniform float uSize; uniform float uHasDepth; uniform sampler2D tDepth;
      varying vec3 vWorld; varying float vWave;
      #include <fog_pars_fragment>
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float vnoise( vec2 p ) {
        vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
      }
      void main() {
        vec3 n = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
        vec3 v = normalize( cameraPosition - vWorld );
        float f = pow( 1.0 - max( dot( n, v ), 0.0 ), 3.0 );
        float d = uHasDepth > 0.5 ? texture2D( tDepth, vWorld.xz / uSize + 0.5 ).r * 2.0 : 0.6;   // profundidad en metros
        float dn = clamp( d / 0.9, 0.0, 1.0 );
        float t = uTime;
        float fl = vnoise( vec2( vWorld.x * 0.5 - t * 1.1, vWorld.z * 1.8 ) ) * 0.6 + vnoise( vec2( vWorld.x * 1.3 - t * 1.9, vWorld.z * 4.0 ) ) * 0.4;   // corriente
        vec3 col = mix( uShallow, uDeep, smoothstep( 0.0, 0.85, dn ) );
        col += ( fl - 0.5 ) * 0.14 + step( 0.62, vWave ) * 0.05;
        float shore = 1.0 - smoothstep( 0.0, 0.2, d );
        float foamN = vnoise( vec2( vWorld.x * 2.2 - t * 1.4, vWorld.z * 2.2 + t * 0.3 ) );
        float foam = shore * smoothstep( 0.3, 0.65, foamN + 0.3 ) + smoothstep( 0.7, 0.88, fl ) * ( 1.0 - smoothstep( 0.1, 0.55, d ) ) * 0.75;
        float sp = step( 0.93, vnoise( vWorld.xz * 7.0 + vec2( t * 0.9, -t * 0.6 ) ) ) * step( 0.45, vnoise( vWorld.xz * 1.5 - t * 0.3 ) );
        foam = clamp( foam, 0.0, 1.0 );
        col = mix( col, vec3( 1.0 ), foam * 0.92 ) + sp * 0.5;
        float a = mix( 0.5, 0.93, smoothstep( 0.0, 0.7, dn ) ) + 0.12 * f;
        gl_FragColor = vec4( col, clamp( max( a, foam ), 0.0, 1.0 ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  if (opts.zonas && opts.h) {   // agua por zonas de 40 m, solo donde el terreno baja del nivel del agua (los ríos)
    const Z = opts.zonas, ch = Z.chunk, nC = Math.ceil(size / ch), grupo = new THREE.Group();
    for (let cj = 0; cj < nC; cj++) for (let ci = 0; ci < nC; ci++) {
      const x0 = -size / 2 + ci * ch, z0 = -size / 2 + cj * ch; let mn = 1e9;
      for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) mn = Math.min(mn, opts.h(x0 + a * ch / 8, z0 + b * ch / 8));
      if (mn > 0.6) continue;
      const g = new THREE.PlaneGeometry(ch, ch, 10, 10); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mat); m.position.set(x0 + ch / 2, WORLD.waterLevel, z0 + ch / 2); m.frustumCulled = false; m.renderOrder = 2; grupo.add(m);
      Z.add(m, m.position.x, m.position.z, ch * 0.71, 0.3);
    }
    return { mesh: grupo, uniforms };
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.waterLevel;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------- cielo y nubes
export function buildSky() {
  const geo = new THREE.SphereGeometry(450, 20, 14);
  const p = geo.attributes.position;
  const top = new THREE.Color(COLORS.skyTop), hor = new THREE.Color(COLORS.horizon), c = new THREE.Color();
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / 450));
    c.copy(hor).lerp(top, Math.pow(t, 0.6));
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -10;
  return mesh;
}

export function buildClouds(rng) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: T.cloud, flatShading: true, fog: false });
  for (let i = 0; i < 14; i++) {
    const cl = new THREE.Group();
    const parts = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < parts; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), mat);
      m.position.set((k - parts / 2) * 5 + rng() * 2, rng() * 1.5, rng() * 3);
      const s = 3 + rng() * 3; m.scale.set(s * 1.5, s * 0.7, s);
      cl.add(m);
    }
    const a = rng() * Math.PI * 2, d = 90 + rng() * 150;
    cl.position.set(Math.cos(a) * d, 55 + rng() * 25, Math.sin(a) * d);
    group.add(cl);
  }
  return group;
}

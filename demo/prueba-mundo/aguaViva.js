// AGUA NUEVA (5-dic, PRUEBA en un solo tramo: el paso de agua a la hondonada).
// Se "fotografía" el tramo una vez (nivel del agua, fondo y distancia a lo seco) y con eso:
//  · el agua es casi transparente en lo somero y más azul en lo hondo, con espuma gruesa en orillas y rocas y ondas finas
//  · lo que queda DEBAJO (fondo, rocas, coche) se tiñe de azul según la profundidad; el fondo lleva arena y piedritas
// Con ?agua=antes se ve como estaba.
import * as THREE from 'three';

const N = 224, LADO = 56;      // 25 cm por punto

export const uViva = {
  uMapa: { value: null },
  uCaja: { value: new THREE.Vector4(0, 0, LADO, 0) },      // x0, z0, lado, altura de referencia
  uViva: { value: 0 },
  uVivaT: { value: 0 },
  uCoche: { value: new THREE.Vector4(0, 0, 0, 1) },        // x, z, sin, cos
  uCocheV: { value: new THREE.Vector2(0, 0) },             // dentro del agua, velocidad
};

// ruido y piedritas dibujados UNA vez en una textura que se repite (mucho más barato en el móvil)
function dibujarRuido() {
  const L = 512, datos = new Uint8Array(L * L * 4);
  const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const ruido = (x, y, p) => {      // x, y en celdas; se repite cada p
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const c = (a, b) => h(((a % p) + p) % p, ((b % p) + p) % p);
    return (c(i, j) * (1 - u) + c(i + 1, j) * u) * (1 - v) + (c(i, j + 1) * (1 - u) + c(i + 1, j + 1) * u) * v;
  };
  const C = 24;      // celdas de piedritas por lado
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const k = (y * L + x) * 4;
    datos[k] = 255 * ruido(x / 16, y / 16, 32);
    const px = x / L * C + (ruido(x / 32, y / 32, 16) - 0.5) * 0.6, py = y / L * C + (ruido(x / 32 + 7, y / 32 + 3, 16) - 0.5) * 0.6, ix = Math.floor(px), iy = Math.floor(py);
    let mejor = 9, tono = 0, suerte = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const cx = ix + a, cy = iy + b, mx = ((cx % C) + C) % C, my = ((cy % C) + C) % C;
      const dx = cx + h(mx, my) - px, dy = (cy + h(mx + 7.3, my + 7.3) - py) * 1.25, r = 0.14 + 0.38 * h(mx + 3.1, my + 3.1) * h(mx + 5.9, my + 5.9), d = Math.hypot(dx, dy) / r;
      if (d < mejor) { mejor = d; tono = h(mx + 11.7, my + 11.7); suerte = h(mx + 19, my + 19); }
    }
    const dentro = Math.max(0, Math.min(1, (1.0 - mejor) / 0.12)), hay = suerte > 0.5 ? 1 : 0;
    datos[k + 1] = 255 * dentro * hay; datos[k + 2] = 255 * tono; datos[k + 3] = 255;
  }
  const t = new THREE.DataTexture(datos, L, L, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
uViva.uRuido = { value: dibujarRuido() };

const RUIDO = `
  uniform sampler2D uRuido;
  float av_n( vec2 p ) { return texture2D( uRuido, p / 32.0 ).r; }
`;

// la superficie: devuelve color y opacidad del agua nueva (se usa desde agua.js)
export const SUPERFICIE = `
  uniform sampler2D uMapa; uniform vec4 uCaja, uCoche; uniform vec2 uCocheV; uniform float uViva;
  ${RUIDO}
  vec4 aguaNueva( vec3 w, float t, vec3 claro, vec3 hondo, out float peso ) {
    vec2 uv = ( w.xz - uCaja.xy ) / uCaja.z;
    peso = 0.0;
    if ( uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0 ) return vec4( 0.0 );
    vec4 m = texture2D( uMapa, uv );
    float nivel = m.r + uCaja.w;
    peso = uViva * m.a * step( abs( w.y - nivel ), 0.35 );
    if ( peso <= 0.0 ) return vec4( 0.0 );
    float p = max( nivel - ( m.g + uCaja.w ), 0.0 );      // profundidad
    float d = m.b;                                        // metros hasta lo seco (orilla o roca)
    float k = smoothstep( 0.05, 0.9, p );
    vec3 col = mix( mix( claro, vec3( 1.0 ), 0.12 ), hondo, k );
    float a = mix( 0.08, 0.42, smoothstep( 0.0, 1.0, p ) );
    // manchas de luz suaves que se mueven
    float l1 = av_n( w.xz * 0.55 + vec2( t * 0.12, t * 0.07 ) ), l2 = av_n( w.xz * 0.9 - vec2( t * 0.09, -t * 0.11 ) );
    float luz = smoothstep( 0.60, 0.64, l1 * 0.6 + l2 * 0.4 );
    col = mix( col, vec3( 0.75, 0.96, 1.0 ), luz * 0.16 ); a += luz * 0.04;
    // ondas finas que nacen de las orillas y las rocas
    float rn = av_n( w.xz * 1.9 + t * 0.15 );
    float aro = fract( d * 1.5 - t * 0.35 + av_n( w.xz * 0.7 ) * 0.5 );
    float onda = ( 1.0 - smoothstep( 0.04, 0.09, abs( aro - 0.5 ) ) ) * smoothstep( 0.35, 0.6, d ) * ( 1.0 - smoothstep( 0.9, 1.8, d ) ) * smoothstep( 0.32, 0.55, rn );
    // ondas alrededor del coche
    vec2 r = w.xz - uCoche.xy;
    vec2 loc = vec2( r.x * uCoche.w - r.y * uCoche.z, r.x * uCoche.z + r.y * uCoche.w );
    vec2 q = abs( loc ) - vec2( 0.55, 1.15 );
    float dc = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 0.35;
    float ac = fract( dc * 1.25 - t * ( 0.55 + uCocheV.y * 0.12 ) + av_n( w.xz * 1.3 ) * 0.35 );
    float ondaC = ( 1.0 - smoothstep( 0.05, 0.11, abs( ac - 0.5 ) ) ) * step( 0.0, dc ) * ( 1.0 - smoothstep( 0.8, 2.6, dc ) ) * uCocheV.x;
    float espC = ( 1.0 - smoothstep( 0.05, 0.12 + 0.05 * min( uCocheV.y, 4.0 ), dc + ( av_n( w.xz * 3.2 - t ) - 0.5 ) * 0.4 ) ) * step( -0.2, dc ) * uCocheV.x * smoothstep( 0.2, 1.5, uCocheV.y + 0.45 );
    // espuma gruesa en orillas y rocas, de borde irregular y duro (como pintada)
    float n1 = av_n( w.xz * 1.7 + vec2( t * 0.22, -t * 0.16 ) ), n2 = av_n( w.xz * 4.3 - vec2( t * 0.3, t * 0.12 ) );
    float borde = 0.10 + 0.55 * smoothstep( 0.3, 0.8, n1 ) + 0.16 * ( n2 - 0.5 );
    float espuma = 1.0 - smoothstep( borde - 0.03, borde + 0.03, d );
    float suelta = ( 1.0 - smoothstep( 0.03, 0.07, abs( d - borde - 0.28 - 0.06 * sin( t * 0.9 + n1 * 6.0 ) ) ) ) * smoothstep( 0.48, 0.6, n2 );
    float blanco = clamp( max( max( espuma, suelta * 0.85 ), espC ), 0.0, 1.0 );
    float lineas = clamp( onda * 0.55 + ondaC * 0.75, 0.0, 1.0 );
    col = mix( col, vec3( 0.86, 0.99, 1.0 ), lineas ); a = max( a, lineas * 0.8 );
    col = mix( col, vec3( 1.0 ), blanco ); a = max( a, blanco * 0.97 );
    return vec4( col, a );
  }
`;

// lo que queda bajo el agua: se añade al material de suelo, rocas y coche
export function mojar(material, esCoche) {
  if (material.userData.mojado || material.transparent || !material.isMaterial || material.isShaderMaterial) return;
  material.userData.mojado = true;
  const antes = material.onBeforeCompile, clave = material.customProgramCacheKey();
  material.customProgramCacheKey = () => clave + '|mojado';
  material.onBeforeCompile = (shader, r) => {
    antes.call(material, shader, r);
    if (shader.vertexShader.includes('vMoj')) return;
    if (!shader.vertexShader.includes('#include <begin_vertex>') || !shader.fragmentShader.includes('#include <opaque_fragment>')) return;
    Object.assign(shader.uniforms, { uMapa: uViva.uMapa, uCaja: uViva.uCaja, uViva: uViva.uViva, uVivaT: uViva.uVivaT, uHondoC: uViva.uHondoC, uRuido: uViva.uRuido, uEsCoche: { value: esCoche ? 1 : 0 } });
    shader.vertexShader = 'varying vec3 vMoj;\n' + shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 mj = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          mj = batchingMatrix * mj;
        #endif
        #ifdef USE_INSTANCING
          mj = instanceMatrix * mj;
        #endif
        vMoj = ( modelMatrix * mj ).xyz; }`);
    shader.fragmentShader = `varying vec3 vMoj; uniform sampler2D uMapa; uniform vec4 uCaja; uniform float uViva, uVivaT, uEsCoche; uniform vec3 uHondoC;
      ${RUIDO}
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {
        vec2 uv = ( vMoj.xz - uCaja.xy ) / uCaja.z;
        if ( uViva > 0.0 && uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0 ) {
          vec4 m = texture2D( uMapa, uv );
          float prof = m.r + uCaja.w - vMoj.y, peso = m.a * uViva;
          if ( peso > 0.0 && prof > -0.2 ) {
            vec3 c = gl_FragColor.rgb;
            float dentro = smoothstep( -0.01, 0.04, prof );
            float lz = clamp( dot( c, vec3( 0.3, 0.6, 0.1 ) ) * 5.0, 0.12, 1.1 );      // cuánta luz tiene (sombra, noche)
            c *= 1.0 - 0.24 * smoothstep( -0.2, -0.05, prof ) * ( 1.0 - dentro );      // franja mojada en la orilla
            if ( prof > -0.01 ) {
              vec3 nm = normalize( cross( dFdx( vMoj ), dFdy( vMoj ) ) );
              float arriba = smoothstep( 0.65, 0.85, abs( nm.y ) ) * ( 1.0 - uEsCoche );
              // fondo de arena clara con piedritas
              float mancha = av_n( vMoj.xz * 0.7 );
              c = mix( c, mix( vec3( 0.50, 0.46, 0.27 ), vec3( 0.66, 0.60, 0.38 ), smoothstep( 0.4, 0.6, mancha ) ) * lz, arriba * 0.72 * dentro );
              vec4 pd = texture2D( uRuido, vMoj.xz * 2.6 / 24.0 );
              float tono = pd.b;
              float piedra = pd.g * arriba * dentro * smoothstep( 0.25, 0.55, mancha + 0.1 );
              vec3 cp = tono < 0.5 ? vec3( 0.17, 0.17, 0.13 ) : ( tono < 0.75 ? vec3( 0.34, 0.27, 0.17 ) : vec3( 0.88, 0.86, 0.70 ) );
              c = mix( c, cp * lz, piedra * 0.85 );
              // cuanto más hondo, más azul
              float f = ( 1.0 - exp( -max( prof, 0.0 ) * 0.8 ) );
              c = mix( c, c * vec3( 0.34, 1.08, 1.14 ) + vec3( 0.0, 0.07, 0.09 ) * lz, dentro );
              c = mix( c, uHondoC * ( 0.55 + 0.45 * dot( c, vec3( 0.33 ) ) ) * lz, f * 0.88 );
              // reflejos de luz que bailan en el fondo
              float v1 = av_n( vMoj.xz * 1.6 + vec2( uVivaT * 0.35, uVivaT * 0.2 ) ), v2 = av_n( vMoj.xz * 1.9 - vec2( uVivaT * 0.25, -uVivaT * 0.3 ) );
              float red = 1.0 - smoothstep( 0.015, 0.06, abs( v1 - v2 ) );
              c += vec3( 0.06, 0.11, 0.10 ) * lz * red * dentro * smoothstep( 0.45, 0.7, av_n( vMoj.xz * 0.45 - uVivaT * 0.08 ) ) * ( 1.0 - smoothstep( 0.3, 1.0, prof ) );
            }
            gl_FragColor.rgb = mix( gl_FragColor.rgb, c, peso );
          }
        }
      }`);
  };
  material.needsUpdate = true;
}
uViva.uHondoC = { value: new THREE.Color(0x0a86d0) };

// la "foto" del tramo: nivel, fondo (suelo y rocas) y distancia a lo seco
export function fotografiar({ world, RAPIER, cx, cz, nivelAgua, hMalla }) {
  const x0 = cx - LADO / 2, z0 = cz - LADO / 2, paso = LADO / N, y0 = nivelAgua(cx, cz);
  const nivel = new Float32Array(N * N), fondo = new Float32Array(N * N), agua = new Uint8Array(N * N), dist = new Float32Array(N * N), cerca = new Uint8Array(N * N);
  const filtro = RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
  const rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = x0 + (i + 0.5) * paso, z = z0 + (j + 0.5) * paso, n = nivelAgua(x, z);
    nivel[k] = n > -50 ? n : y0;
    let h = hMalla(x, z);
    rayo.origin.x = x; rayo.origin.y = nivel[k] + 2.5; rayo.origin.z = z;
    const golpe = world.castRay(rayo, 9, true, filtro);
    if (golpe) h = Math.max(h, rayo.origin.y - (golpe.timeOfImpact ?? golpe.toi));
    fondo[k] = h;
    agua[k] = n > -50 ? 1 : 0;
    dist[k] = agua[k] && h < nivel[k] - 0.02 ? 99 : 0;
  }
  // distancia a lo seco, en dos pasadas
  const vecinos = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414], [-2, -1, 2.236], [2, -1, 2.236], [-1, -2, 2.236], [1, -2, 2.236]];
  for (const s of [1, -1]) for (let a = 0; a < N * N; a++) {
    const k = s > 0 ? a : N * N - 1 - a, i = k % N, j = (k - i) / N;
    for (const [di, dj, c] of vecinos) { const p = i + di * s, q = j + dj * s; if (p >= 0 && q >= 0 && p < N && q < N) dist[k] = Math.min(dist[k], dist[q * N + p] + c); }
  }
  // dónde vale la foto: el agua y la orilla que sobresale a su lado
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (agua[k]) { cerca[k] = 1; continue; }
    if (fondo[k] < nivel[k]) continue;      // suelo bajo sin agua: sigue seco
    for (let b = -6; b <= 6 && !cerca[k]; b += 2) for (let a = -6; a <= 6; a += 2) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < N && q < N && agua[q * N + p]) { cerca[k] = 1; break; } }
  }
  const datos = new Uint16Array(N * N * 4), medio = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < N * N; k++) {
    datos[k * 4] = medio(nivel[k] - y0); datos[k * 4 + 1] = medio(Math.max(-20, Math.min(20, fondo[k] - y0)));
    datos[k * 4 + 2] = medio(Math.min(4, dist[k] * paso)); datos[k * 4 + 3] = medio(cerca[k]);
  }
  const t = new THREE.DataTexture(datos, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  uViva.uMapa.value = t; uViva.uCaja.value.set(x0, z0, LADO, y0);
}

// AGUA DEL RÍO (4-dic): el agua del juego publicado (color por profundidad, espuma en la orilla, corriente y destellos), adaptada a ríos que bajan con la pendiente.
// Cada punto lleva su profundidad (aHondo) y su posición a lo largo y ancho de la corriente (aFlujo).
import * as THREE from 'three';
import { curveUniforms } from '../public/js/curvedWorld.js';
import { uViva, SUPERFICIE } from './aguaViva.js';

export function crearAgua() {
  const uniforms = { uTime: { value: 0 }, uShallow: { value: new THREE.Color(0x3af0f0) }, uDeep: { value: new THREE.Color(0x0a86d0) }, uLuz: { value: 1 }, uOrilla: { value: 1 }, uPlayerPos: curveUniforms.uPlayerPos, uCurvature: curveUniforms.uCurvature, uMapa: uViva.uMapa, uCaja: uViva.uCaja, uViva: uViva.uViva, uCoche: uViva.uCoche, uCocheV: uViva.uCocheV, uRuido: uViva.uRuido };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      attribute float aHondo; attribute vec2 aFlujo;
      uniform float uTime, uCurvature; uniform vec3 uPlayerPos;
      varying float vHondo, vOla; varying vec2 vFlujo; varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        float w = sin( wp.x * 1.7 + uTime * 1.3 ) * 0.5 + sin( wp.z * 2.3 + uTime * 1.7 ) * 0.35 + sin( ( wp.x + wp.z ) * 3.1 + uTime * 2.1 ) * 0.15;
        wp.y += w * 0.012;
        vOla = w; vHondo = aHondo; vFlujo = aFlujo; vWorld = wp.xyz;
        vec2 dd = wp.xz - uPlayerPos.xz;
        wp.y -= dot( dd, dd ) * uCurvature;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uShallow, uDeep; uniform float uTime, uLuz, uOrilla;
      varying float vHondo, vOla; varying vec2 vFlujo; varying vec3 vWorld;
      ${SUPERFICIE}
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
      void main() {
        if ( uOrilla < 0.5 && vHondo < 0.0 ) discard;      // ríos encajonados: donde hay tierra no se pinta agua
        float d = max( vHondo, 0.0 ), t = uTime;
        float fl = vnoise( vec2( vFlujo.x * 0.5 - t * 1.1, vFlujo.y * 1.8 ) ) * 0.6 + vnoise( vec2( vFlujo.x * 1.3 - t * 1.9, vFlujo.y * 4.0 ) ) * 0.4;
        vec3 col = mix( uShallow, uDeep, smoothstep( 0.0, 0.85, d / 0.9 ) );
        col += ( fl - 0.5 ) * 0.14 + step( 0.62, vOla ) * 0.05;
        float orilla = 1.0 - smoothstep( 0.0, 0.2, d );
        float espN = vnoise( vec2( vWorld.x * 2.2 - t * 1.4, vWorld.z * 2.2 + t * 0.3 ) );
        float espuma = clamp( orilla * smoothstep( 0.3, 0.65, espN + 0.3 ) + smoothstep( 0.7, 0.88, fl ) * ( 1.0 - smoothstep( 0.1, 0.55, d ) ) * 0.75, 0.0, 1.0 ) * mix( 0.12, 1.0, uOrilla );
        float brillo = step( 0.93, vnoise( vWorld.xz * 7.0 + vec2( t * 0.9, -t * 0.6 ) ) ) * step( 0.45, vnoise( vWorld.xz * 1.5 - t * 0.3 ) );
        col = mix( col, vec3( 1.0 ), espuma * 0.92 ) + brillo * 0.5;
        float a = mix( 0.55, 0.93, smoothstep( 0.0, 0.7, d / 0.9 ) );
        vec4 antes = vec4( col, clamp( max( a, espuma ), 0.0, 1.0 ) );
        float peso; vec4 nueva = aguaNueva( vWorld, uTime, uShallow, uDeep, peso );      // agua nueva solo en el tramo de prueba
        gl_FragColor = mix( antes, nueva, peso );
        gl_FragColor.rgb *= uLuz;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.sinCurva = true;      // ya se curva solo
  // ríos hondos de la zona 1: misma agua sin los parches blancos de la orilla
  const matLimpia = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uOrilla: { value: 0 } }, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  matLimpia.userData.sinCurva = true;

  // un río: puntos en planta (de fuera hacia dentro), ancho(x,z), nivel(x,z) del agua en el centro y altura(x,z) del lecho
  function rio(puntos, ancho, nivel, altura, limpio = false) {      // limpio: lámina plana que las orillas tapan
    const pos = [], hondo = [], flujo = [], idx = [], N = 9;
    let largo = 0;
    puntos.forEach((q, i) => {
      const a = puntos[Math.max(0, i - 1)], b = puntos[Math.min(puntos.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (i) largo += Math.hypot(q[0] - puntos[i - 1][0], q[1] - puntos[i - 1][1]);
      const w = ancho(q[0], q[1]), y = nivel(q[0], q[1]);
      for (let k = 0; k < N; k++) {
        const s = (k / (N - 1) - 0.5) * w, x = q[0] + nx * s, z = q[1] + nz * s, suelo = altura(x, z), yy = limpio ? y : Math.max(y, suelo - 0.05);
        pos.push(x, yy, z); hondo.push(yy - suelo); flujo.push(largo, s);
      }
      if (i < puntos.length - 1) for (let k = 0; k < N - 1; k++) { const o = i * N + k; idx.push(o, o + 1, o + N, o + 1, o + N + 1, o + N); }
    });
    const m = malla(pos, hondo, flujo, idx);
    if (limpio) m.material = matLimpia;
    return m;
  }
  // una balsa quieta (charca, paso hondo): se le pasa una geometría plana ya colocada
  function balsa(geo, altura) {
    const p = geo.getAttribute('position'), hondo = [], flujo = [];
    for (let i = 0; i < p.count; i++) { hondo.push(p.getY(i) - altura(p.getX(i), p.getZ(i))); flujo.push(p.getX(i) * 0.35, p.getZ(i) * 0.35); }
    return malla(Array.from(p.array), hondo, flujo, Array.from(geo.index.array));
  }
  function malla(pos, hondo, flujo, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aHondo', new THREE.Float32BufferAttribute(hondo, 1)); g.setAttribute('aFlujo', new THREE.Float32BufferAttribute(flujo, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.renderOrder = 2; return m;
  }
  return { mat, uniforms, rio, balsa };
}

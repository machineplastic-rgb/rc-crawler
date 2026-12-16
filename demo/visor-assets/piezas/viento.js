// VIENTO para árboles: se calcula en la tarjeta gráfica (ni un triángulo ni un dibujo más).
// El TRONCO y las raíces no se mueven: solo las ramas (cada vez más hacia la punta) y las hojas.
// Cada vértice trae su peso en 'aMece' (0 quieto, 1 punta de rama); madera, agujas y sombras usan lo mismo y nada se despega.
import * as THREE from 'three';

export const uT = { value: 0 };
export const uViento = { value: 1 };

// peso según lo lejos que está del eje del tronco: eje(y) -> punto del eje, radio(y) -> grosor del tronco a esa altura
export function pesoViento(geo, eje, radio) {
  const p = geo.attributes.position, peso = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), c = eje(y), r = Math.max(0.1, radio(y));
    const lejos = Math.hypot(p.getX(i) - c.x, p.getZ(i) - c.z);
    peso[i] = THREE.MathUtils.smoothstep(lejos, r + 0.3, r + 3.6) * THREE.MathUtils.smoothstep(y, 1.8, 4.5);
  }
  geo.setAttribute('aMece', new THREE.BufferAttribute(peso, 1));
}

const GLSL = `uniform float uT, uViento;
attribute float aMece;
vec3 mecer(vec3 p, vec4 donde) {
  float fase = donde.x * 0.21 + donde.z * 0.13;                          // cada árbol, a su aire
  float rama = atan(p.z, p.x) * 1.7 + p.y * 0.45;                        // y cada rama, un poco distinta
  float racha = 0.65 + 0.35 * sin(uT * 0.37 + fase * 0.5);
  float a = aMece * uViento * racha;
  p.y += a * 0.17 * sin(uT * 1.9 + fase + rama);
  p.x += a * 0.11 * sin(uT * 1.25 + fase + rama * 0.6);
  p.z += a * 0.08 * sin(uT * 0.95 + fase * 1.7 + rama * 0.8);
  return p;
}
`;
export function conViento(sh) {
  sh.uniforms.uT = uT; sh.uniforms.uViento = uViento;
  sh.vertexShader = GLSL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec4 donde = modelMatrix[3];\n  #ifdef USE_INSTANCING\n  donde = modelMatrix * instanceMatrix[3];\n  #endif\n  transformed = mecer(transformed, donde);');
}

// Mundo "semiesférico" estilo Animal Crossing: la física es plana, pero todo lo que se ve se curva hacia abajo
// con la distancia al jugador (vertex shader inyectado con onBeforeCompile).
import * as THREE from 'three';

export const curveUniforms = {
  uPlayerPos: { value: new THREE.Vector3() },
  uCurvature: { value: 0.002 },
};

export function patchCurvature(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlayerPos = curveUniforms.uPlayerPos;
    shader.uniforms.uCurvature = curveUniforms.uCurvature;
    shader.vertexShader =
      'uniform vec3 uPlayerPos;\nuniform float uCurvature;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 wpos = modelMatrix * mvPosition;
        vec2 dd = wpos.xz - uPlayerPos.xz;
        wpos.y -= dot( dd, dd ) * uCurvature;
        mvPosition = viewMatrix * wpos;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
  material.customProgramCacheKey = () => 'curved';
  return material;
}

// Nombres del esquema original
export const curvedWorldUniforms = curveUniforms;
export const applyCurvedWorldShader = patchCurvature;

// Se elige la distancia del horizonte (en metros), no la curvatura: el suelo desaparece donde
// la caída (d² · k) iguala a la altura de la cámara, o sea k = alturaCámara / d². d = 0 -> mundo plano.
export function setHorizon(distance, cameraHeight) {
  curveUniforms.uCurvature.value = distance > 0 ? cameraHeight / (distance * distance) : 0;
}

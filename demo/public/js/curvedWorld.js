// Mundo "semiesférico" estilo Animal Crossing: la física es plana, pero todo lo que se ve se curva hacia abajo
// con la distancia al jugador (vertex shader inyectado con onBeforeCompile).
import * as THREE from 'three';

export const curveUniforms = {
  uPlayerPos: { value: new THREE.Vector3() },
  uCurvature: { value: 0.002 },
  // PERSPECTIVA ATMOSFÉRICA por color (1-dic, Iluminación 4 «pintada»): lo lejano se mezcla con el color del horizonte (NO es niebla: no usa la profundidad, usa la distancia en el suelo
  // al jugador, así que sigue valiendo con la curvatura). uHazeP = (inicio como fracción del final, final en metros, cantidad 0-1). Cantidad 0 = apagado (todas las demás iluminaciones).
  uHazeColor: { value: new THREE.Vector3(0.8, 0.9, 0.97) },
  uHazeP: { value: new THREE.Vector3(0.14, 100, 0) },
};

export function patchCurvature(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlayerPos = curveUniforms.uPlayerPos;
    shader.uniforms.uCurvature = curveUniforms.uCurvature;
    // la mezcla con el horizonte solo se añade si este vertex shader puede darle la distancia al fragment (los ShaderMaterial propios no pasan por aquí)
    const conVertice = shader.vertexShader.includes('#include <project_vertex>') && shader.fragmentShader.includes('#include <dithering_fragment>');
    if (conVertice) {
      shader.uniforms.uHazeColor = curveUniforms.uHazeColor;
      shader.uniforms.uHazeP = curveUniforms.uHazeP;
      shader.fragmentShader = 'varying float vHazeD;\nuniform vec3 uHazeColor;\nuniform vec3 uHazeP;\n' +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\n        gl_FragColor.rgb = mix( gl_FragColor.rgb, uHazeColor, uHazeP.z * smoothstep( uHazeP.x * uHazeP.y, uHazeP.y, vHazeD ) );'
        );
    }
    shader.vertexShader =
      'uniform vec3 uPlayerPos;\nuniform float uCurvature;\n' + (conVertice ? 'varying float vHazeD;\n' : '') +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 wpos = modelMatrix * mvPosition;
        vec2 dd = wpos.xz - uPlayerPos.xz;
        ${conVertice ? 'vHazeD = length( dd );' : ''}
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
  curveUniforms.uHazeP.value.y = distance > 0 ? distance * 1.1 : 220;   // el color del horizonte llega al máximo justo donde el suelo se pierde
}

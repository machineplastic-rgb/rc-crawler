// Veta de madera (256 px, gris casi blanco: multiplica el color de cada pieza, así vale para cualquier color).
// Sale de la imagen de ChatGPT del 13-dic (tex/originales/madera_chatgpt.png): 3 tablones por repetición.
import * as THREE from 'three';

let tex = null;
export function veta() {
  if (tex) return tex;
  tex = new THREE.TextureLoader().load('../visor-assets/tex/madera.png');
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

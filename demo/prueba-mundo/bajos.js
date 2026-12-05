// BAJOS DE COCHE RC (5-dic, el autor): «los rc tienen piezas de suspensión o metálicas debajo y en ocasiones de colores».
// Cuerpos de amortiguador amarillos, muelles rojos que se estiran de verdad, botellas rojas, tapas de diferencial y barras amarillas.
// Se cuelgan de las piezas que ya se mueven (ejes y amortiguadores del modelo), así que no hay que calcular nada de la suspensión. Sin marcas.
import * as THREE from 'three';
import { patchCurvature } from '../public/js/curvedWorld.js';
import { fundir } from './fundir.js';

export function crearBajos({ model }) {
  const raiz = model.root || model.bodyGroup, body = model.bodyGroup;
  raiz.updateMatrixWorld(true);
  const material = (nombre, color) => { const m = patchCurvature(new THREE.MeshStandardMaterial({ color, roughness: 0.89, metalness: 0 })); m.name = nombre; return m; };
  const amarillo = material('bajo_amarillo', 0xf2b705), rojo = material('bajo_rojo', 0xd8281c), plata = material('bajo_plata', 0xb9bfc7);
  const poner = (padre, geo, mat, x = 0, y = 0, z = 0) => { grupos.add(padre); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; m.name = 'bajo'; padre.add(m); return m; };
  // grupo dentro de una pieza del modelo que trabaja en medidas del juego (x = lado, y = arriba, z = morro)
  const grupos = new Set([body]);      // dónde hay piezas, para juntarlas al final
  const marco = (nodo) => { const g = new THREE.Group(), k = nodo.getWorldScale(new THREE.Vector3()).x; g.rotation.x = Math.PI / 2; g.scale.setScalar(1 / k); nodo.add(g); return g; };
  const tubo = (r, largo, lados = 10) => new THREE.CylinderGeometry(r, r, largo, lados);

  // ---------- amortiguadores: cuerpo amarillo, muelle rojo y botella
  const LARGO = 0.39, muelles = [];
  const helice = new THREE.TubeGeometry(new (class extends THREE.Curve {
    getPoint(t, p = new THREE.Vector3()) { const a = t * Math.PI * 2 * 7; return p.set(Math.cos(a) * 0.052, -0.035 - t * (LARGO - 0.07), Math.sin(a) * 0.052); }
  })(), 112, 0.0095, 5, false);
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  for (const eje of ['del', 'tras']) for (const lado of ['izq', 'dcha']) {
    const sup = raiz.getObjectByName(`amort_sup_${eje}_${lado}`), inf = raiz.getObjectByName(`amort_inf_${eje}_${lado}`);
    if (!sup || !inf) continue;
    sup.traverse((o) => { if (o.isMesh) o.material = amarillo; });
    const g = marco(sup), muelle = new THREE.Group(); g.add(muelle);      // dentro, el eje del amortiguador baja por -y
    poner(muelle, helice, rojo);
    for (const y of [-0.025, -(LARGO - 0.025)]) poner(muelle, tubo(0.062, 0.016, 14), plata, 0, y, 0);      // platillos del muelle
    muelles.push({ sup, inf, muelle });
    // botella de gas junto al anclaje de arriba, fija al chasis
    pa.setFromMatrixPosition(sup.matrixWorld); body.worldToLocal(pa);
    const x = pa.x - Math.sign(pa.x) * 0.1, y = pa.y - 0.16;
    poner(body, tubo(0.033, 0.15), rojo, x, y, pa.z);
    poner(body, tubo(0.022, 0.03), plata, x, y - 0.088, pa.z);
  }

  // ---------- ejes: tapa del diferencial y barra transversal (se mueven con el eje)
  for (const [nombre, s] of [['eje_delantero', 1], ['eje_trasero', -1]]) {
    const nodo = raiz.getObjectByName(nombre); if (!nodo) continue;
    const g = marco(nodo);
    const tapa = poner(g, new THREE.SphereGeometry(0.072, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), rojo, 0, 0, s * 0.052);
    tapa.rotation.x = s * Math.PI / 2; tapa.scale.y = 0.65;
    poner(g, new THREE.TorusGeometry(0.074, 0.01, 6, 22), plata, 0, 0, s * 0.055);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; poner(g, new THREE.SphereGeometry(0.0095, 6, 5), plata, Math.cos(a) * 0.074, Math.sin(a) * 0.074, s * 0.064); }
    const z = s * 0.105, y = -0.075;
    poner(g, tubo(0.019, 0.86), amarillo, 0, y, z).rotation.z = Math.PI / 2;
    poner(g, tubo(0.027, 0.15, 6), plata, 0.12, y, z).rotation.z = Math.PI / 2;      // tensor
    for (const x of [-0.43, 0.43]) {
      poner(g, new THREE.TorusGeometry(0.026, 0.012, 6, 14), plata, x, y, z);      // rótulas
      poner(g, tubo(0.01, 0.11, 6), plata, x, y, z - s * 0.05).rotation.x = Math.PI / 2;      // espárrago hasta el eje
    }
  }

  // cada grupo se mueve entero, así que sus piezas del mismo color pueden ser una sola (sin sombra propia: van debajo del coche)
  for (const g of grupos) fundir(g, g.children.filter((o) => o.name === 'bajo'));

  return {
    actualizar() {
      for (const m of muelles) {
        pa.setFromMatrixPosition(m.sup.matrixWorld); pb.setFromMatrixPosition(m.inf.matrixWorld);
        m.muelle.scale.y = pa.distanceTo(pb) / LARGO;
      }
    },
  };
}

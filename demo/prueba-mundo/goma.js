// GOMA BLANDA v2 (5-dic; referencia de el autor «mira este neumático!»). SOLO VISUAL.
// En llano la rueda es REDONDA. Alrededor de cada rueda se mira con rayos qué piezas (tronco, roca, arista) se meten en su círculo
// y la goma se hunde SOLO ahí, con el flanco abombado en ese trozo. Sobre un bulto, la rueda además se sienta un poco en él.
// (La v1 aplastaba toda la base contra un plano y parecía pinchada.)
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const N = 21, ARCO = 2.2;      // direcciones de sondeo: de -126° a +126° desde abajo
const NIVELES = [null, { fondo: 0.68, asiento: 0.1 }, { fondo: 0.6, asiento: 0.17 }];   // duros · blandos · muy blandos (fondo: hasta dónde se hunde, en radios)

export function crearGoma({ world, model, car, radio }) {
  const ruedas = [0, 1, 2, 3].map(() => ({
    sit: 0, lim: new Float32Array(N).fill(radio), mallas: [], pivote: null,
    u: { uGOn: { value: 0 }, uGR: { value: radio }, uLim: { value: new Float32Array(N).fill(radio) }, uGH: { value: new THREE.Vector3() }, uGA: { value: new THREE.Vector3(1, 0, 0) }, uGD: { value: new THREE.Vector3(0, -1, 0) } },
  }));
  let puesta = false;
  const q = new THREE.Quaternion(), H = new THREE.Vector3(), A = new THREE.Vector3(), D = new THREE.Vector3(), F = new THREE.Vector3(), v = new THREE.Vector3();
  const rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

  function ablandar(material, u) {
    const antes = material.onBeforeCompile, clave = material.customProgramCacheKey();
    material.customProgramCacheKey = () => clave + '|goma2';
    material.onBeforeCompile = (shader, r) => {
      antes.call(material, shader, r);
      Object.assign(shader.uniforms, u);
      shader.vertexShader = `uniform float uGOn, uGR; uniform float uLim[ ${N} ]; uniform vec3 uGH, uGA, uGD;\n` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if ( uGOn > 0.5 ) {
        vec3 gw = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
        float lado = dot( gw - uGH, uGA );
        vec3 radial = gw - uGH - uGA * lado;
        float rr = length( radial ), llanta = uGR * 0.55;                        // la llanta no se deforma
        float th = atan( dot( radial, cross( uGA, uGD ) ), dot( radial, uGD ) );
        float s = ( th / ${ARCO.toFixed(3)} * 0.5 + 0.5 ) * ${(N - 1).toFixed(1)};
        if ( rr > llanta && s > 0.0 && s < ${(N - 1).toFixed(1)} ) {
          int i = int( floor( s ) );
          float lim = mix( uLim[ i ], uLim[ i + 1 ], smoothstep( 0.0, 1.0, fract( s ) ) );
          float k = ( lim - llanta ) / ( uGR - llanta );
          if ( k < 0.999 ) {
            float nuevo = llanta + ( rr - llanta ) * k;                            // el flanco se encoge y el taco conserva su forma
            float panza = sin( 3.14159 * clamp( ( rr - llanta ) / ( uGR - llanta ), 0.0, 1.0 ) * 0.8 + 0.4 );
            vec3 mueve = radial / rr * ( nuevo - rr ) + uGA * sign( lado ) * ( uGR - lim ) * 0.4 * max( panza, 0.0 );
            transformed += ( mueve * mat3( modelMatrix ) ) / dot( modelMatrix[ 0 ].xyz, modelMatrix[ 0 ].xyz );
          }
        }
      }`);
    };
    material.needsUpdate = true;
  }

  function buscar() {
    const vistos = new Set();
    model.root.traverse((o) => {
      const i = o.isMesh ? o.material?.userData?.rueda : undefined; if (i === undefined || vistos.has(o.material)) return;
      vistos.add(o.material); let a = o; while (a.parent && a.parent !== model.root) a = a.parent;
      ruedas[i].pivote = a; ruedas[i].mallas.push(o); ablandar(o.material, ruedas[i].u);
    });
    for (const r of ruedas) r.pivote?.traverse((o) => { if (o.isMesh && o.name === 'tapa_neumatico') ablandar(o.material, r.u); });
  }

  // distancia desde p en la dirección d hasta lo primero sólido (sin contar el coche ni los sensores)
  function sondear(p, d, largo) {
    Object.assign(rayo.origin, { x: p.x, y: p.y, z: p.z }); Object.assign(rayo.dir, { x: d.x, y: d.y, z: d.z });
    const h = world.castRay(rayo, largo, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, car.body);
    return h ? h.timeOfImpact ?? h.toi : largo;
  }

  return {
    ruedas,
    radio(r) { radio = r; for (const w of ruedas) { w.u.uGR.value = r; w.lim.fill(r); } },
    // llamar después de model.sync
    actualizar(dt, nivel) {
      if (!puesta) { buscar(); puesta = true; }
      const n = NIVELES[nivel], h = Math.min(dt, 0.05);
      for (const r of ruedas) r.u.uGOn.value = n ? 1 : 0;
      if (!n) return;
      model.root.updateMatrixWorld(true);
      for (let i = 0; i < 4; i++) {
        const r = ruedas[i]; if (!r.pivote) continue;
        r.pivote.getWorldPosition(H); r.pivote.getWorldQuaternion(q);
        A.set(1, 0, 0).applyQuaternion(q);                                      // eje de la rueda
        D.set(0, -1, 0).applyQuaternion(model.root.quaternion); F.crossVectors(A, D).normalize(); D.crossVectors(F, A).normalize();
        // ¿está sobre un bulto? el suelo bajo el centro sobresale respecto a lo que hay delante y detrás
        const abajo = (dz) => sondear(v.copy(H).addScaledVector(F, dz), D, radio * 3);
        const bulto = car.vc.wheelIsInContact(i) ? Math.max(0, Math.min(1, ((abajo(radio * 0.85) + abajo(-radio * 0.85)) / 2 - abajo(0)) / (radio * 0.3) - 0.12)) : 0;
        // 8-dic: el apoyo (crawlerVehicle) sujeta la rueda como un disco duro: car.vc.wheelRadius es mayor que la rueda cuando hay un
        // obstáculo debajo. Esa parte (hasta el máximo de la goma) se baja en el dibujo para que la goma lo abrace. En llano es 0.
        const alzada = car.vc.wheelIsInContact(i) ? Math.max(0, car.vc.wheelRadius(i) - radio - radio * 0.02) : 0;
        r.sit += (Math.max(radio * n.asiento * bulto, Math.min(radio * n.asiento, alzada)) - r.sit) * (1 - Math.exp(-12 * h));
        r.pivote.position.addScaledVector(v.copy(D).applyQuaternion(q.copy(model.root.quaternion).invert()), r.sit);
        H.addScaledVector(D, r.sit); r.pivote.updateMatrixWorld(true);
        for (let k = 0; k < N; k++) {
          const th = (k / (N - 1) * 2 - 1) * ARCO, c = Math.cos(th), s = Math.sin(th);
          const dir = { x: D.x * c + F.x * s, y: D.y * c + F.y * s, z: D.z * c + F.z * s };
          let d = radio;
          for (const l of [-0.28, 0, 0.28]) d = Math.min(d, sondear(v.copy(H).addScaledVector(A, l * radio), dir, radio));
          if (d > radio * 0.975) d = radio; else d = Math.max(radio * n.fondo, d);      // los roces mínimos del llano no deforman
          r.lim[k] += (d - r.lim[k]) * (1 - Math.exp(-(d < r.lim[k] ? 40 : 11) * h));
        }
        r.u.uLim.value.set(r.lim); r.u.uGH.value.copy(H); r.u.uGA.value.copy(A); r.u.uGD.value.copy(D);
      }
    },
  };
}

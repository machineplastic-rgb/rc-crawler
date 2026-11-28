// Antena flexible para el coche (Three.js). La antena del GLB son 8 nodos encadenados: antena_0 > antena_1 > ... > antena_7.
// Cada nodo se dobla un poquito (rotation.x / rotation.y) con un muelle amortiguado, empujado por la aceleracion del coche.
// Uso:
//   const antena = new AntenaFlexible(gltf.scene.getObjectByName('antena_0'));
//   // en cada frame, con la aceleracion del coche EN LOS EJES DEL MODELO (x = lateral, y = longitudinal, z = vertical):
//   antena.update(dt, aLocal);          // aLocal: THREE.Vector3 (o {x,y,z})
//   antena.impulso(1.5, 0);             // golpe puntual (choque, salto): empuja en x / y
// Nota: el modelo esta en Z arriba (el coche mira hacia -Y). Si giras el modelo a Y arriba, las rotaciones locales siguen valiendo.
export class AntenaFlexible {
  constructor(raiz, o = {}) {
    this.k = o.rigidez ?? 90;            // cuanto vuelve a recta (mas alto = mas dura)
    this.c = o.amortiguacion ?? 2.4;     // cuanto frena el balanceo (mas alto = menos rebote)
    this.s = o.sensibilidad ?? 0.006;    // cuanto se dobla por cada unidad de aceleracion
    this.max = o.maxAngulo ?? 0.22;      // limite por segmento, en radianes (x8 segmentos ~ 100 grados en total)
    this.acople = o.acople ?? 0.25;      // cuanto arrastra cada segmento al siguiente (latigazo)
    this.segs = [];
    for (let o2 = raiz; o2 && o2.name?.startsWith('antena_'); o2 = o2.children.find(c => c.name?.startsWith('antena_')))
      this.segs.push({ o: o2, ax: 0, ay: 0, vx: 0, vy: 0 });
    this._kx = 0; this._ky = 0;
  }
  impulso(ix = 0, iy = 0) { for (const g of this.segs) { g.vx += iy; g.vy -= ix; } }
  update(dt, a = { x: 0, y: 0, z: 0 }) {
    dt = Math.min(dt, 1 / 30);
    const n = this.segs.length; if (!n) return;
    // empuje inercial: la antena "se queda atras" al acelerar -> fuerza = -aceleracion
    const fx = (a.y ?? 0) * this.s;   // giro en X inclina la punta hacia -Y
    const fy = -(a.x ?? 0) * this.s;  // giro en Y inclina la punta hacia +X
    const rebote = 1 + Math.min(Math.abs(a.z ?? 0) / 9.8, 3) * 0.15; // los baches la hacen mas nerviosa
    let pAx = 0, pAy = 0; // aceleracion angular del segmento anterior (latigazo: el siguiente "se queda atras")
    for (let i = 0; i < n; i++) {
      const g = this.segs[i];
      const w = 1 + i * 0.2;                         // la punta se mueve algo mas que la base
      const accX = (-this.k * g.ax - this.c * g.vx + this.k * fx * w) * rebote - this.acople * pAx;
      const accY = (-this.k * g.ay - this.c * g.vy + this.k * fy * w) * rebote - this.acople * pAy;
      pAx = accX; pAy = accY;
      g.vx += accX * dt; g.vy += accY * dt;
      g.ax += g.vx * dt; g.ay += g.vy * dt;
      const m = this.max;
      if (g.ax > m) { g.ax = m; g.vx = Math.min(g.vx, 0); } else if (g.ax < -m) { g.ax = -m; g.vx = Math.max(g.vx, 0); }
      if (g.ay > m) { g.ay = m; g.vy = Math.min(g.vy, 0); } else if (g.ay < -m) { g.ay = -m; g.vy = Math.max(g.vy, 0); }
      g.o.rotation.x = g.ax; g.o.rotation.y = g.ay;
    }
  }
}

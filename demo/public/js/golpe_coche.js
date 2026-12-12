// Golpe del coche (Three.js): el capot se abre, sale humo de la bateria, saltan chispas y el LED del receptor parpadea en rojo.
// Todo son nodos del GLB (capot, bateria, humo_origen, receptor_luz) + particulas sueltas: el modelo no gana poligonos.
//
//   const golpe = new GolpeCoche(gltf.scene, { escena: scene });   // escena = donde viven las particulas (world space)
//   golpe.impacto(fuerza);              // fuerza = cambio de velocidad del choque (m/s o la unidad que uses) -> se compara con 'umbral'
//   golpe.impacto(fuerza, dirLocal);    // dirLocal (THREE.Vector3, ejes del modelo) = hacia donde sale despedida la bateria
//   golpe.update(dt);                   // en cada frame
//   golpe.reiniciar();                  // cierra el capot y apaga el humo (reparar)
//
//   Con Rapier: en el evento de colision llama a golpe.impacto(velocidadRelativa.length()).
//   fuerza < umbral*0.4  -> nada
//   fuerza < umbral      -> el capot "tiembla" (se levanta un poco y vuelve), la bateria se mueve
//   fuerza >= umbral     -> el capot se abre de golpe, chispas, humo y LED rojo parpadeando
import * as THREE from 'three';

const ABIERTO = -65 * Math.PI / 180; // rotacion X del nodo 'capot' totalmente abierto

function texturaHumo() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class GolpeCoche {
  constructor(modelo, o = {}) {
    this.factor = o.factor ?? 1;   // (RC CRAWLER 28-nov) agranda humo y chispas: a la escala del juego salían diminutos
    this.escena = o.escena; this.umbral = o.umbral ?? 4; this.duracionHumo = o.duracionHumo ?? 1.1;
    this.capot = modelo.getObjectByName('capot');
    this.bateria = modelo.getObjectByName('bateria');
    this.origen = modelo.getObjectByName('humo_origen');
    this.led = modelo.getObjectByName('receptor_luz');
    if (this.led?.material) { this.led.material = this.led.material.clone(); this.led.material.emissive = new THREE.Color(0x000000); }
    // estado del capot (muelle amortiguado) y de la bateria (3 ejes + giro)
    this.ang = 0; this.vel = 0; this.abierto = false;
    this.bpos = this.bateria ? this.bateria.position.clone() : new THREE.Vector3();
    this.bOff = new THREE.Vector3(); this.bVel = new THREE.Vector3(); this.bRot = 0; this.bRotVel = 0;
    this.t = 0; this.humoT = 0; this.ledT = 0; this._acu = 0;
    // particulas: humo (sprites reutilizables) y chispas
    this.tex = texturaHumo(); this.humo = []; this.chispas = [];
    // rayitas de lápiz (como las del coche) en vez de humo: un rombo muy fino en dos planos cruzados, de (0,0,0) a (0,1,0)
    const trazo = new THREE.BufferGeometry();
    trazo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.35, 0, 0, 1, 0, -0.5, 0.35, 0, 0, 0, 0, 0, 0.35, 0.5, 0, 1, 0, 0, 0.35, -0.5], 3));
    trazo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const parche = o.parche || ((m) => m);
    for (let i = 0; i < 28; i++) {
      const s = new THREE.Mesh(trazo, parche(new THREE.MeshBasicMaterial({ color: 0x3b3f44, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, fog: false })));
      s.frustumCulled = false; s.visible = false; s.userData = { vida: 0, max: 1, v: new THREE.Vector3() }; this.escena?.add(s); this.humo.push(s);
    }
    this.noche = 0; this._dia = new THREE.Color(0x3b3f44); this._noche = new THREE.Color(0xf2ead8); this._eje = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: 0xffaa33, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      s.visible = false; s.userData = { vida: 0, max: 0.5, v: new THREE.Vector3() }; this.escena?.add(s); this.chispas.push(s);
    }
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  impacto(fuerza, dir) {
    if (fuerza < this.umbral * 0.4) return;
    const k = Math.min(fuerza / this.umbral, 3);
    const d = dir ? dir.clone().normalize() : new THREE.Vector3(Math.random() - 0.5, -0.4, 0.6).normalize();
    this.bVel.addScaledVector(d, 30 * k); this.bRotVel += (Math.random() - 0.5) * 6 * k;      // la bateria salta y se ladea
    if (fuerza < this.umbral) { this.vel -= 2.2 * k; return; }                                  // golpe flojo: el capot tiembla
    this.abierto = true; this.vel -= 7 + 2 * k;                                                 // golpe fuerte: se abre de golpe
    this.humoT = this.duracionHumo; this.ledT = 11; this._acu = 0;
    this._rayitas(12);
    this._chispas(10 + Math.round(6 * k));
  }

  reiniciar() {
    this.abierto = false; this.humoT = 0; this.ledT = 0;
    for (const s of this.humo.concat(this.chispas)) { s.visible = false; s.userData.vida = 0; }
  }

  _escala() { this.origen?.getWorldScale(this._s); return (this._s.x || 1) * this.factor; }

  _chispas(n) {
    if (!this.origen) return;
    this.origen.getWorldPosition(this._p); const e = this._escala();
    for (let i = 0, usadas = 0; i < this.chispas.length && usadas < n; i++) {
      const s = this.chispas[i]; if (s.userData.vida > 0) continue; usadas++;
      s.position.copy(this._p); s.userData.vida = s.userData.max = 0.25 + Math.random() * 0.35;
      s.userData.v.set((Math.random() - 0.5) * 120, 60 + Math.random() * 120, (Math.random() - 0.5) * 120).multiplyScalar(e); s.visible = true;
    }
  }

  _rayitas(n) {
    if (!this.origen) return;
    const e = this._escala();
    for (let i = 0, hechas = 0; i < this.humo.length && hechas < n; i++) {
      const s = this.humo[i]; if (s.userData.vida > 0) continue; hechas++;
      const d = s.userData.v.set(Math.random() - 0.5, Math.random() * 0.7 + 0.1, Math.random() - 0.5).normalize();      // hacia fuera y hacia arriba
      this.origen.getWorldPosition(s.position); s.position.addScaledVector(d, (12 + Math.random() * 10) * e);
      s.quaternion.setFromUnitVectors(this._eje, d);
      s.userData.largo = (10 + Math.random() * 12) * e; s.userData.ancho = (0.55 + Math.random() * 0.35) * e;
      s.userData.vida = s.userData.max = 0.22 + Math.random() * 0.25; d.multiplyScalar(55 * e); s.visible = true;
    }
  }

  update(dt) {
    dt = Math.min(dt, 1 / 30); this.t += dt;
    // capot: muelle hacia 0 (cerrado) o ABIERTO; el rebote final sale de la baja amortiguacion
    const objetivo = this.abierto ? ABIERTO : 0;
    this.vel += (-70 * (this.ang - objetivo) - 5.5 * this.vel) * dt; this.ang += this.vel * dt;
    if (this.ang > 0) { this.ang = 0; this.vel = Math.abs(this.vel) * -0.2; }                   // no entra en el coche
    if (this.capot) this.capot.rotation.x = this.ang;
    // bateria: vuelve a su sitio como un muelle flojo
    if (this.bateria) {
      this.bVel.addScaledVector(this.bOff, -90 * dt).multiplyScalar(1 - 3.2 * dt); this.bOff.addScaledVector(this.bVel, dt);
      this.bRotVel += (-90 * this.bRot - 4 * this.bRotVel) * dt; this.bRot += this.bRotVel * dt;
      this.bateria.position.copy(this.bpos).add(this.bOff); this.bateria.rotation.z = this.bRot;
    }
    // rayitas: mientras dure el golpe saltan unas pocas cada 0,18 s
    if (this.humoT > 0) {
      this.humoT -= dt; this._acu += dt;
      if (this._acu > 0.18) { this._acu = 0; this._rayitas(4); }
    }
    const e = this._escala();
    for (const s of this.humo) {
      if (s.userData.vida <= 0) { s.visible = false; continue; }
      s.userData.vida -= dt; const u = 1 - s.userData.vida / s.userData.max;
      s.position.addScaledVector(s.userData.v, dt); s.userData.v.multiplyScalar(1 - 3 * dt);
      s.scale.set(s.userData.ancho, s.userData.largo * (1 - 0.5 * u), s.userData.ancho);
      s.material.opacity = Math.min(1, 2.5 * (1 - u)); s.material.color.copy(this._dia).lerp(this._noche, this.noche);      // de noche, claras para que se vean
    }
    for (const s of this.chispas) {
      if (s.userData.vida <= 0) { s.visible = false; continue; }
      s.userData.vida -= dt; s.userData.v.y -= 260 * e * dt; s.position.addScaledVector(s.userData.v, dt);
      s.scale.setScalar(3.5 * e); s.material.opacity = Math.max(s.userData.vida / s.userData.max, 0);
    }
    // LED del receptor: parpadeo rojo mientras dure
    if (this.led?.material) {
      if (this.ledT > 0) {
        this.ledT -= dt; const on = Math.sin(this.t * 18) > 0;
        this.led.material.color.set(on ? 0xff1a1a : 0x330000); this.led.material.emissive.set(on ? 0xff0000 : 0x000000);
      } else { this.led.material.color.set(this.abierto ? 0x330000 : 0xf28c1e); this.led.material.emissive.set(0x000000); }
    }
  }
}

// Luces del coche (Three.js): faros, luz de posicion, freno, marcha atras, intermitentes, antinieblas frontales y de la baca.
// El GLB trae las lentes como materiales con nombre (lente_faro, lente_antiniebla_frontal, lente_antiniebla_baca, lente_freno,
// lente_intermitente_izq / _dcha, lente_marcha_atras, lente_posicion_delantera) y nodos 'ancla_*' donde se cuelgan las luces reales.
// Cada lente se enciende con emissive; los focos de luz (SpotLight) iluminan el suelo y se pueden desactivar con {luzReal:false} (mas barato).
//
//   const luces = new LucesCoche(gltf.scene, { escala: 1 });   // escala = tamano del modelo en el mundo (1 = unidades del GLB)
//   luces.faros = true;                // luz normal: faros + luz de posicion delantera + pilotos traseros tenues
//   luces.freno = true;                // pilotos traseros a tope
//   luces.marchaAtras = true;
//   luces.antinieblaFrontal = true;    // los dos focos de la defensa
//   luces.antinieblaBaca = true;       // las 4 luces de la baca
//   luces.intermitente = 'izq';        // 'izq' | 'dcha' | 'emergencia' | null
//   luces.update(dt);                  // en cada frame (parpadeo)
// Nota: izquierda del coche = +x del modelo (el coche mira hacia -y).
import * as THREE from 'three';

export class LucesCoche {
  constructor(modelo, o = {}) {
    this.escala = o.escala ?? 1; this.luzReal = o.luzReal ?? true; this.t = 0;
    this.faros = false; this.freno = false; this.marchaAtras = false; this.antinieblaFrontal = false; this.antinieblaBaca = false; this.intermitente = null;
    this.m = {};
    modelo.traverse(ob => {
      if (!ob.isMesh) return;
      for (const mt of [].concat(ob.material)) if (mt.name?.startsWith('lente_') && !this.m[mt.name]) { this.m[mt.name] = mt; mt.emissive = mt.emissive || new THREE.Color(); mt.emissiveIntensity = 0; }
    });
    this.anclas = {}; modelo.traverse(ob => { if (ob.name?.startsWith('ancla_')) this.anclas[ob.name] = ob; });
    this.focos = { faros: [], antinieblaFrontal: [], antinieblaBaca: [] };
    if (this.luzReal) {
      const e = this.escala;
      const crear = (grupo, prefijo, color, intensidad, angulo, penumbra, dist, caida = -0.12) => {
        for (const [n, a] of Object.entries(this.anclas)) {
          if (!n.startsWith(prefijo)) continue;
          const s = new THREE.SpotLight(color, 0, dist * e, angulo, penumbra, 1); s.userData.max = intensidad * e;
          const diana = new THREE.Object3D(); diana.position.set(0, -100, 100 * caida); a.add(s, diana); s.target = diana; this.focos[grupo].push(s);
        }
      };
      crear('faros', 'ancla_faro_', 0xfff1d0, 900, 0.5, 0.45, 900, -0.38);
      crear('antinieblaFrontal', 'ancla_antiniebla_frontal_', 0xeaf4ff, 700, 0.85, 0.6, 700, -0.55);
      crear('antinieblaBaca', 'ancla_antiniebla_baca_', 0xeaf4ff, 450, 0.55, 0.5, 700, -0.32);
    }
  }
  _emit(nombre, hex, i) { const m = this.m[nombre]; if (!m) return; m.emissive.set(hex); m.emissiveIntensity = i; }
  _focos(grupo, on) { for (const s of this.focos[grupo]) s.intensity = on ? s.userData.max : 0; }
  update(dt) {
    this.t += dt;
    this._emit('lente_faro', 0xfff3d6, this.faros ? 2.2 : 0);
    this._emit('lente_posicion_delantera', 0xffffff, this.faros ? 1.3 : 0);
    // (RC CRAWLER 29-nov) rojo PURO y poca intensidad: con 0xff1a1a x2,4 el mapeo de tonos del juego desaturaba el brillo hacia rosa
    { const m = this.m.lente_freno; if (m) { if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(this.freno ? this._rojoOscuro || (this._rojoOscuro = new THREE.Color(0x280000)) : m.userData.c0); } }   // base oscura al frenar: base+brillo juntos se pasaban de 1 y el mapeo de tonos los pasaba a rosa
    this._emit('lente_freno', 0xff0000, this.freno ? 1.0 : (this.faros ? 0.4 : 0));
    this._emit('lente_marcha_atras', 0xffffff, this.marchaAtras ? 2.2 : 0);
    this._emit('lente_antiniebla_frontal', 0xeaf4ff, this.antinieblaFrontal ? 2.4 : 0);
    this._emit('lente_antiniebla_baca', 0xeaf4ff, this.antinieblaBaca ? 2.4 : 0);
    const on = (this.t * 1.5) % 1 < 0.5, iz = on && (this.intermitente === 'izq' || this.intermitente === 'emergencia'), de = on && (this.intermitente === 'dcha' || this.intermitente === 'emergencia');
    this._emit('lente_intermitente_izq', 0xff6a00, iz ? 1.5 : 0); this._emit('lente_intermitente_dcha', 0xff6a00, de ? 1.5 : 0);
    this._focos('faros', this.faros); this._focos('antinieblaFrontal', this.antinieblaFrontal); this._focos('antinieblaBaca', this.antinieblaBaca);
  }
}

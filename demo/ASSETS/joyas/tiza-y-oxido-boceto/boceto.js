// Lineas de boceto: trazos oscuros finos, separados de algunos cantos, que siempre miran a la camara. No tienen colision.
import * as THREE from 'three';

// aristas reales (no diagonales) de cada pieza suelta de una geometria
function piezas(geoEntrada) {
  const geo = geoEntrada.index ? geoEntrada.toNonIndexed() : geoEntrada, P = geo.attributes.position, ids = new Map(), pts = [], w = [];
  for (let i = 0; i < P.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(P, i), k = v.toArray().map((x) => x.toFixed(4)).join();
    if (!ids.has(k)) { ids.set(k, pts.length); pts.push(v); } w.push(ids.get(k));
  }
  const par = pts.map((_, i) => i), raiz = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const caras = new Map();
  for (let t = 0; t < w.length; t += 3) {
    const [a, b, c] = [w[t], w[t + 1], w[t + 2]], n = pts[b].clone().sub(pts[a]).cross(pts[c].clone().sub(pts[a])).normalize();
    par[raiz(b)] = raiz(a); par[raiz(c)] = raiz(a);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = Math.min(p, q) + '-' + Math.max(p, q); (caras.get(k) || caras.set(k, []).get(k)).push(n); }
  }
  const out = new Map();
  pts.forEach((p, i) => { const r = raiz(i); if (!out.has(r)) out.set(r, { caja: new THREE.Box3(), aristas: [] }); out.get(r).caja.expandByPoint(p); });
  for (const [k, ns] of caras) {
    if (ns.length === 2 && ns[0].dot(ns[1]) > .9) continue;
    const [a, b] = k.split('-').map(Number); out.get(raiz(a)).aristas.push([pts[a], pts[b]]);
  }
  return [...out.values()];
}

export function lineasBoceto(geometrias, semilla = 5) {
  let s = semilla * 131 + 7; const r = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (s / 2147483647) * (a - b); };
  const todas = geometrias.flatMap(piezas), total = new THREE.Box3(); todas.forEach((p) => total.union(p.caja));
  const centro = total.getCenter(new THREE.Vector3()), medio = total.getSize(new THREE.Vector3()).multiplyScalar(.5);

  // candidatas: aristas largas que quedan en el borde de fuera de la estructura
  const cand = [];
  for (const p of todas) {
    const c = p.caja.getCenter(new THREE.Vector3());
    for (const [a, b] of p.aristas) {
      const dir = b.clone().sub(a), largo = dir.length(); if (largo < .28) continue; dir.normalize();
      const m = a.clone().add(b).multiplyScalar(.5);
      const fuera = m.clone().sub(c); fuera.addScaledVector(dir, -fuera.dot(dir)).normalize();
      const borde = Math.max(Math.abs(m.x - centro.x) / medio.x, Math.abs(m.z - centro.z) / medio.z);
      const haciaFuera = fuera.x * (m.x - centro.x) / medio.x + fuera.z * (m.z - centro.z) / medio.z;
      if (borde < .86 || haciaFuera < .45) continue;
      cand.push({ a, b, m, fuera, largo, orden: r() - Math.min(largo, 2.5) * .35 });
    }
  }
  cand.sort((x, y) => x.orden - y.orden);
  const elegidas = [];
  for (const c of cand) { if (elegidas.length >= 13) break; if (elegidas.every((e) => e.m.distanceTo(c.m) > .9)) elegidas.push(c); }

  const pos = [], tan = [], lado = [], uv = [];
  const trazo = (puntos, grueso) => {
    const n = puntos.length - 1;
    for (let i = 0; i < n; i++) {
      const esq = [i, i + 1].flatMap((j) => {
        const t = puntos[Math.min(n, j + 1)].clone().sub(puntos[Math.max(0, j - 1)]).normalize();
        const g = grueso * (.25 + .75 * Math.sin(Math.PI * (.08 + .84 * j / n)));     // afilado en las puntas
        return [1, -1].map((l) => ({ p: puntos[j], t, g: g * l, l }));
      });
      for (const k of [0, 1, 2, 1, 3, 2]) { pos.push(...esq[k].p.toArray()); tan.push(...esq[k].t.toArray()); lado.push(esq[k].g); uv.push(esq[k].l); }
    }
  };
  for (const { a, b, fuera, largo } of elegidas) {
    const dir = b.clone().sub(a).normalize(), usa = Math.min(largo * r(1.05, .65), r(2.4, 1.1)), ini = r(Math.max(0, largo - usa) + .12, -.12);
    const sep = r(.075, .04), sube = r(.04, -.01), caida = r(.035, -.035), dos = r() > .8;
    for (let v = 0; v < (dos ? 2 : 1); v++) {
      const l = v ? usa * r(.6, .35) : usa, o = v ? ini + r(.25, .05) : ini, N = 9, pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, p = a.clone().addScaledVector(dir, o + l * u).addScaledVector(fuera, sep + v * r(.03, .018) + caida * (u - .5) * 2 + r(.006, -.006));
        p.y += sube + r(.005, -.005); pts.push(p);
      }
      trazo(pts, v ? .012 : r(.019, .015));
    }
  }
  // esquinas en L de fuera, como apuntadas a mano
  for (const [sx, sz] of [[-1, -1], [1, 1]]) {
    const xx = sx < 0 ? total.min.x : total.max.x, zz = sz < 0 ? total.min.z : total.max.z;
    const cerca = todas.flatMap((p) => p.aristas).flat().filter((v) => Math.abs(v.x - xx) < .22 && Math.abs(v.z - zz) < .22);
    const y = cerca.length ? Math.max(...cerca.map((v) => v.y)) : total.max.y;
    const esq = new THREE.Vector3(xx + sx * .055, y, zz + sz * .06), lx = r(.7, .4), lz = r(.9, .5);
    const tramo = (p, q) => Array.from({ length: 8 }, (_, i) => p.clone().lerp(q, i / 7).add(new THREE.Vector3(r(.008, -.008), r(.006, -.006), r(.008, -.008))));
    trazo(tramo(esq.clone().add(new THREE.Vector3(-sx * lx, 0, sz * .03)), esq.clone().add(new THREE.Vector3(sx * .03, 0, 0))), .014);
    trazo(tramo(esq.clone().add(new THREE.Vector3(0, 0, sz * .04)), esq.clone().add(new THREE.Vector3(sx * .02, 0, -sz * lz))), .012);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(lado, 1)); g.setAttribute('aBorde', new THREE.Float32BufferAttribute(uv, 1));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aTan; attribute float aLado, aBorde; varying vec3 vP; varying float vB;
      void main(){ vP = position; vB = aBorde; vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 t = normalize((modelViewMatrix * vec4(aTan, 0.)).xyz);
        mv.xyz += normalize(cross(t, -mv.xyz)) * aLado;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vP; varying float vB;
      float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float fino = n(vP * 75.), medio = n(vP * 17.);
        if (fino * .65 + medio * .35 < .2 + .3 * vB * vB) discard;   // grano de lapiz: mas roto en los bordes, sin transparencia
        gl_FragColor = vec4(mix(vec3(.13, .075, .055), vec3(.27, .17, .12), smoothstep(.35, .75, medio)), 1.); }`,
  });
  const malla = new THREE.Mesh(g, mat);
  console.log('boceto: trazos', elegidas.length, 'triangulos', pos.length / 9);
  return malla;
}

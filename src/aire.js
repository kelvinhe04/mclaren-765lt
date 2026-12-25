import * as THREE from 'three';
import P from './perfil.json';

// Líneas de aire que siguen el perfil real del modelo: por encima (altura) y por los lados (ancho).
const lee = (t, n, i, z) => { const k = Math.min(P.NZ - 1.001, Math.max(0, (z + 2.4) / 4.8 * P.NZ)), a = Math.floor(k), f = k - a; const j = Math.min(n - 1, Math.max(0, i)); return (t[j * P.NZ + a] * (1 - f) + t[j * P.NZ + a + 1] * f) / 1000; };

export function creaAire() {
  const pos = [], uv = [], rnd = [], cen = [], idx = [], N = 110, Z0 = 3.5, Z1 = -5.6;
  const linea = puntos => {
    const r = Math.random(), base = pos.length / 3;
    puntos.forEach((p, i) => {
      const q = puntos[Math.min(i + 1, puntos.length - 1)], o = puntos[Math.max(i - 1, 0)], t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
      for (const s of [-1, 1]) { pos.push(...p); uv.push(i / (puntos.length - 1), s); rnd.push(r); cen.push(...t); }
      if (i) { const b = base + i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); }
    });
  };
  const suave = (v, k) => { for (let r = 0; r < k; r++) { const c = v.slice(); for (let i = 1; i < v.length - 1; i++) v[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; } return v; };
  for (let j = 0; j < 30; j++) {
    const x = (j / 29 - .5) * 2 * .98, i = Math.floor((x + 1.1) / 2.2 * P.NX), g = .02 + Math.random() * .12;
    const y = []; let ult = .3;
    for (let k = 0; k < N; k++) {
      const z = Z0 + (Z1 - Z0) * k / (N - 1);
      let h = z < 2.32 && z > -2.3 ? lee(P.alto, P.NX, i, z) : 0;
      if (z >= 2.32) h = .28; else if (z <= -2.3) h = Math.max(.55, ult - .035); else if (h < .3) h = ult;
      ult = h; y.push(h + g);
    }
    suave(y, 5);
    linea(y.map((h, k) => { const z = Z0 + (Z1 - Z0) * k / (N - 1); return [x * (1 + (z < -2.2 ? (z + 2.2) * .05 : 0)), h, z]; }));
  }
  for (const lado of [-1, 1]) for (let j = 0; j < 9; j++) {
    const alt = .22 + j * .075, i = Math.floor(alt / 1.25 * P.NY), g = .03 + Math.random() * .1, w = [];
    for (let k = 0; k < N; k++) { const z = Z0 + (Z1 - Z0) * k / (N - 1); w.push((z < 2.3 && z > -2.28 ? Math.max(.6, lee(P.ancho, P.NY, i, z)) : z >= 2.3 ? .72 : .85) + g); }
    suave(w, 8);
    linea(w.map((x, k) => [x * lado, alt, Z0 + (Z1 - Z0) * k / (N - 1)]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('azar', new THREE.Float32BufferAttribute(rnd, 1)); g.setAttribute('tang', new THREE.Float32BufferAttribute(cen, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uOp: { value: 0 }, uFreno: { value: 0 } },
    vertexShader: `attribute float azar; attribute vec3 tang; uniform float uFreno; varying vec2 v; varying float r, f;
      void main() { v = uv; r = azar; vec3 p = position; float atras = smoothstep(-1.55, -2.1, p.z) * step(.5, p.y) * smoothstep(.95, .55, abs(p.x));
        float caida = smoothstep(-5.6, -2.3, p.z); p.y += uFreno * atras * (.42 + azar * .5) * mix(1.5, 1., caida); f = uFreno * atras;
        vec4 e = modelViewMatrix * vec4(p, 1.); vec3 t = normalize((modelViewMatrix * vec4(tang, 0.)).xyz); vec3 n = normalize(cross(t, normalize(e.xyz)));
        e.xyz += n * uv.y * (.0035 + .0009 * -e.z); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform float uT, uOp; varying vec2 v; varying float r, f;
      void main() { float s = fract(v.x * 1.3 - uT * (.55 + r * .35) + r * 7.); float cola = smoothstep(0., .75, s) * smoothstep(1., .96, s);
        float a = (cola * .85 + .10) * smoothstep(0., .14, v.x) * smoothstep(1., .72, v.x) * (1. - v.y * v.y);
        vec3 c = mix(vec3(.55, .95, .92), vec3(1., .72, .18), clamp(f * 1.4, 0., 1.)); gl_FragColor = vec4(c * 1.5, a * uOp); }`,
  });
  const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; malla.renderOrder = 5;
  return { malla, u: m.uniforms };
}

import * as THREE from 'three';
import { x as TX, y as TY, col as COL, cuadros as CUADROS, casos as CASOS, segundos as SEGUNDOS } from './fuego.json';

// Fuego del escape. Cada llamarada es una simulación guardada (tools/fuego.mjs) que se dibuja como volumen:
// se ve bien desde cualquier lado, sale por el tubo, se enrosca y se apaga.
const NY = 5, NZ = CUADROS * CASOS / NY, MAX = 12, V = THREE.Vector3; // 40 instantes en una textura 3D de 5 por 8
const TUBOS = [-.1442, -.0484, .0484, .1442];

async function volumen() {
  const img = await createImageBitmap(await (await fetch('fuego.webp')).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, W = TX, H = TY * NY, v = new Uint8Array(W * H * TY * NZ), luz = [], tam = []; // tam: hasta dónde llega la llama en cada instante, para no recorrer aire vacío
  for (let k = 0; k < CUADROS * CASOS; k++) {
    let suma = 0, fx = 0, fr = 0; const oy = k % NY * TY, oz = Math.floor(k / NY) * TY;
    for (let z = 0; z < TY; z++) { const q = k * TY + z, x0 = q % COL * TX, y0 = Math.floor(q / COL) * TY; for (let y = 0; y < TY; y++) for (let x = 0; x < TX; x++) { const t = d[(x0 + x + (y0 + y) * c.width) * 4]; if (t < 5) continue; v[x + (oy + y) * W + (oz + z) * W * H] = t; suma += t * t; if (t > 9) { fx = Math.max(fx, x + 2); fr = Math.max(fr, Math.abs(y - TY / 2 + .5) + 2, Math.abs(z - TY / 2 + .5) + 2); } } }
    luz.push(suma); tam.push([Math.min(1, fx / TX), Math.min(1, fr / (TY / 2))]);
  }
  const m = Math.max(...luz), t = new THREE.Data3DTexture(v, W, H, TY * NZ); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { t, tam, luz: luz.map(l => l / m) };
}

export async function creaFuego(uTiempo) {
  const { t, tam, luz } = await volumen();
  const caja = new THREE.BoxGeometry(1, 1, 1).translate(.5, 0, 0), datos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); caja.setAttribute('aTiro', datos); const recorte = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); caja.setAttribute('aRecorte', recorte);
  const malla = new THREE.InstancedMesh(caja, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { v: { value: t }, uTiempo, uClaro: { value: 1 } },
    vertexShader: `attribute vec4 aTiro; attribute vec2 aRecorte; varying vec3 vP; flat varying vec3 vO, vE; flat varying vec4 vT; flat varying vec2 vF;
      void main() { mat4 m = modelMatrix * instanceMatrix; vec3 r = position * vec3(aRecorte, aRecorte.y); vF = aRecorte; vP = r; vO = (inverse(m) * vec4(cameraPosition, 1.)).xyz; vE = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)); vT = aTiro; gl_Position = projectionMatrix * viewMatrix * m * vec4(r, 1.); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D v; uniform float uTiempo, uClaro; varying vec3 vP; flat varying vec3 vO, vE; flat varying vec4 vT; flat varying vec2 vF;
      const vec3 N = vec3(1., ${NY}., ${NZ}.);
      // vT: instante, fuerza, semilla y tipo (0 llamarada, 1 chorro azul)
      float calor(vec3 p, vec3 o) { return textureLod(v, (o + vec3(p.x, clamp(p.yz + .5, .5 / ${TY}., 1. - .5 / ${TY}.))) / N, 0.).r; }
      void main() {
        vec3 d = vP - vO, i = 1. / d, a = (vec3(0., vec2(-.5 * vF.y)) - vO) * i, b = (vec3(vF.x, vec2(.5 * vF.y)) - vO) * i, M = max(a, b), m = min(a, b);
        float t0 = max(max(m.x, max(m.y, m.z)), 0.), t1 = min(M.x, min(M.y, M.z)), K = clamp(ceil(length(d * (t1 - t0) * vE) / .016), 5., 40.);
        vec3 s = d * (t1 - t0) / K, p = vO + d * t0 + s * (.25 + .5 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uTiempo * 7.3)); float L = length(s * vE);
        vec3 o = vec3(0., mod(vT.x, ${NY}.), floor(vT.x / ${NY}.)), c = vec3(0.); float tapa = 0.;
        for (float k = 0.; k < K && tapa < .97; k++, p += s) {
          vec3 e; float T;
          if (vT.w > .5) { // premezcla que arde al salir: azul, casi sin hollín
            float r = length(p.yz) * 2., w = .17 * (1. + p.x * .5), n = .72 + .28 * sin(p.x * 21. - uTiempo * 95. + vT.z + sin(p.y * 40. + uTiempo * 61.) * 1.4);
            T = exp(-r * r / (w * w)) * pow(max(0., 1. - p.x / (.55 + .3 * n)), 1.4) * n * vT.y; e = mix(vec3(.05, .20, 1.2), vec3(.42, .26, .75), smoothstep(.2, .7, p.x)) * T * 5.; T *= .05;
          } else {
            vec3 q = p + (sin(p.yzx * vec3(61., 47., 53.) + vT.z + vec3(0., 2., 4.) - uTiempo * 21.) + .5 * sin(p.zxy * vec3(131., 117., 109.) + vT.z)) * vec3(.006, .013, .013) * smoothstep(.03, .2, p.x);
            T = calor(q, o); if (T < .004) continue;
            // del rojo oscuro al amarillo casi blanco, según la temperatura; junto a la boca, el azul del gas que arde limpio
            e = vec3(pow(T, 1.9) * 1.25, pow(T, 2.7) * .66, pow(T, 4.6) * .20) * 33. + vec3(.05, .14, .85) * 15. * T * T * (1. - T) * exp(-p.x * 15.); e *= vT.y;
          }
          c += (1. - tapa) * e * L; tapa += (1. - tapa) * min(.9, T * vT.y * 9. * L);
        }
        gl_FragColor = vec4(c * uClaro, tapa);
      }`,
  }), MAX);
  malla.frustumCulled = false; malla.renderOrder = 6; malla.count = 0; malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage); datos.setUsage(THREE.DynamicDrawUsage);
  const foco = new THREE.PointLight('#ff7d2a', 0, 6, 1.4);

  const tiros = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), g = new THREE.Quaternion(), p = new V(), s = new V(), EJE = new V(1, 0, 0), ATRAS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, .16, 'YZX'));
  let azul = 0, brillo = 0;
  return {
    malla, foco, u: malla.material.uniforms, get brillo() { return brillo; }, get tiros() { return tiros.length; },
    // fuerza de 0 a 1; tubos: por cuáles de los cuatro sale
    dispara(fuerza = 1, tubos = [0, 1, 2, 3]) {
      for (const k of tubos) { while (tiros.length >= MAX - 4) tiros.shift(); const f = fuerza * (.8 + Math.random() * .35); tiros.push({ k, t: -Math.random() * .014, caso: Math.floor(Math.random() * CASOS), f, largo: .55 + f * 1.0 + Math.random() * .2, ancho: .29 + f * .15, giro: Math.random() * 6.283, semilla: Math.random() * 50, ritmo: 1.12 - f * .3 }); }
    },
    apaga() { tiros.length = 0; azul = brillo = 0; malla.count = 0; },
    avanza(dt, chorro) {
      azul += (chorro - azul) * (1 - Math.exp(-dt * 18)); let n = 0; brillo = 0;
      const pon = (k, largo, ancho, giro, [fx, fr], ...v) => { p.set(TUBOS[k], .751, -2.172); g.setFromAxisAngle(EJE, giro); q.copy(ATRAS).multiply(g); malla.setMatrixAt(n, M.compose(p, q, s.set(largo, ancho, ancho))); recorte.setXY(n, fx, fr); datos.setXYZW(n++, ...v); };
      for (let i = tiros.length - 1; i >= 0; i--) {
        const o = tiros[i]; o.t += dt * o.ritmo; const c = Math.floor(o.t / SEGUNDOS * CUADROS); if (c >= CUADROS) { tiros.splice(i, 1); continue; } if (c < 0) continue;
        const k = o.caso * CUADROS + c; brillo += luz[k] * o.f * .25; pon(o.k, o.largo, o.ancho, o.giro, tam[k], k, .55 + o.f * .6, o.semilla, 0);
      }
      if (azul > .02) for (let k = 0; k < 4; k++) pon(k, .30 + azul * .12, .22, 0, [.85, .8], 0, azul, k * 7.7, 1);
      malla.count = n; malla.visible = n > 0; malla.instanceMatrix.needsUpdate = datos.needsUpdate = recorte.needsUpdate = n > 0; foco.intensity = brillo * 7 + azul * .05;
    },
  };
}

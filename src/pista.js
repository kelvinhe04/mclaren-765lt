import * as THREE from 'three';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import { prepara, U } from './materiales.js';

// Decodifica el WebP del circuito (raíz cúbica, luz de 0 a 6)
// y lo lleva a la hora dorada: ámbar en el horizonte, azul arriba.
const DECODIFICA = `vec3 luz(vec3 c, float y) { c = c * c * c * 6.; float h = (y - .5) * 3.14159;
  vec3 tinte = mix(vec3(1.22, .92, .58), vec3(.72, .90, 1.10), smoothstep(-.02, .75, h));
  return c * mix(vec3(1.), tinte, smoothstep(-.10, .02, h)); }`;

export function creaCielo(renderer, textura, giro, lado = 2048) {
  textura.colorSpace = THREE.NoColorSpace; textura.wrapS = THREE.RepeatWrapping; textura.anisotropy = 8;
  // versión lineal para los reflejos
  const rt = new THREE.WebGLRenderTarget(lado, lado / 2, { type: THREE.HalfFloatType, depthBuffer: false });
  const paso = new THREE.ShaderMaterial({
    uniforms: { t: { value: textura } }, depthTest: false,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D t; varying vec2 v; ${DECODIFICA} void main() { gl_FragColor = vec4(luz(texture2D(t, v).rgb, v.y), 1.); }`,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paso), e = new THREE.Scene(); e.add(q);
  renderer.setRenderTarget(rt); renderer.render(e, new THREE.Camera()); renderer.setRenderTarget(null);
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer), dia = pm.fromEquirectangular(rt.texture).texture;
  rt.dispose(); paso.dispose();

  const cielo = new GroundedSkybox(textura, 1.75, 90, 96);
  cielo.material = new THREE.ShaderMaterial({
    depthWrite: false, side: THREE.FrontSide,
    uniforms: { t: { value: textura }, uNoche: U.uNoche, uTiempo: U.uTiempo, uVel: { value: 0 } },
    vertexShader: 'varying vec2 v; varying vec3 d; void main() { v = uv; d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D t; uniform float uNoche, uTiempo; varying vec2 v; varying vec3 d; ${DECODIFICA}
      float az(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 c = luz(textureLod(t, v, 0.).rgb, v.y);
        float g = dot(c, vec3(.3, .5, .2)), h = normalize(d).y;
        vec3 n = mix(vec3(.010, .016, .028), vec3(.0035, .006, .013), smoothstep(0., .35, h)) * smoothstep(.0, .5, g);
        n += vec3(.075, .026, .014) * exp(-abs(h) * 24.) * smoothstep(.25, .6, g) * smoothstep(-.012, .02, h); // brasa del horizonte
        n = mix(n, vec3(.011, .0115, .0125), smoothstep(.0, -.03, h));
        vec2 q = v * vec2(1400., 700.), i = floor(q); float s = az(i);
        n += step(.9975, s) * smoothstep(.5, .1, length(fract(q) - .5)) * smoothstep(.06, .3, h) * (.10 + .16 * az(i + 7.)) * vec3(.9, .95, 1.);
        gl_FragColor = vec4(mix(c, n, uNoche), 1.);
      }`,
  });
  cielo.position.y = 1.74; cielo.rotation.y = giro; cielo.renderOrder = -10; cielo.frustumCulled = false;
  return { cielo, dia, pm };
}

// Estudio nocturno: cajas de luz largas sobre un fondo casi negro
export function creaEstudio(pm) {
  const e = new THREE.Scene(); e.background = new THREE.Color(.006, .008, .011);
  const caja = (w, h, x, y, z, c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, .4, 0); e.add(m);
  };
  caja(1.1, 13, 2.2, 6.2, 0, '#dff3f2', 9); caja(1.1, 13, -2.2, 6.2, 0, '#dff3f2', 9); // techo
  caja(12, .8, 9, 2.3, 0, '#9fdcd6', 4); caja(12, .8, -9, 2.3, 0, '#ffd9a0', 4);        // costados
  caja(7, 1.6, 0, 3, 11, '#ffffff', 2.4); caja(7, 1.2, 0, 2.2, -11, '#ffb36b', 3);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .014, .016) })); s.rotation.x = -Math.PI / 2; s.position.y = -.6; e.add(s);
  return pm.fromScene(e, 0, .1, 100).texture;
}

// ---------- texto pintado ----------
export async function texturaTexto(txt, { w = 2048, h = 512, peso = 800, ancho = 'ultra-expanded' } = {}) {
  await document.fonts.load(`${peso} 100px "Anybody Variable"`, txt).catch(() => {});
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
  g.fontStretch = ancho; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let t = h; g.font = `${peso} ${t}px "Anybody Variable", sans-serif`;
  const m = g.measureText(txt), alto = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  // el texto llena el lienzo: la proporción real la pone la malla que lo usa
  const sx = w * .985 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), sy = h * .97 / alto;
  g.setTransform(sx, 0, 0, sy, w / 2, h * .985 - m.actualBoundingBoxDescent * sy);
  g.fillText(txt, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 0);
  const x = new THREE.CanvasTexture(c); x.anisotropy = 16; x.colorSpace = THREE.NoColorSpace;
  return { textura: x, proporcion: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / alto };
}

// ---------- asfalto ----------
export function creaSuelo({ asfalto, normales, sombra, texto }) {
  for (const t of [asfalto, normales]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  asfalto.colorSpace = THREE.SRGBColorSpace; normales.colorSpace = THREE.NoColorSpace;
  const u = {
    uAsfalto: { value: asfalto }, uNormales: { value: normales }, uSombra: { value: sombra }, uTexto: { value: texto },
    uAvance: { value: 0 }, uLinea: { value: 1 }, uCarriles: { value: 0 }, uTextoOp: { value: 0 }, uTextoCaja: { value: new THREE.Vector4(-2.5, 0, 1.3, 6) },
    uSombraFuerza: { value: 1 }, uMojado: { value: 0 }, uBorron: { value: 0 },
  };
  const m = prepara(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0, transparent: true, envMapIntensity: 1 }), {
    posicion: true, uniforms: u,
    cabeza: `uniform sampler2D uAsfalto, uNormales, uSombra, uTexto; uniform float uAvance, uLinea, uCarriles, uTextoOp, uSombraFuerza, uMojado, uBorron; uniform vec4 uTextoCaja;
      float raya(float d, float a) { float w = fwidth(d) + .004; return smoothstep(a + w, a - w, abs(d)); }
      float gPint, gSomb;`,
    color: `vec2 p = vMundo.xz, q = p + vec2(0., uAvance);
      vec3 as = texture2D(uAsfalto, q * .31).rgb, as2 = texture2D(uAsfalto, q.yx * .083 + .37).rgb;
      if (uBorron > .02) for (int i = 1; i < 7; i++) { vec2 w = q + vec2(0., uBorron * float(i) / 6.); as += texture2D(uAsfalto, w * .31).rgb; as2 += texture2D(uAsfalto, w.yx * .083 + .37).rgb; if (i == 6) { as /= 7.; as2 /= 7.; } }
      diffuseColor.rgb = (as * .75 + as2 * .45) * vec3(1.55, 1.75, 1.95);
      float grano = smoothstep(.012, .05, as.g + as2.g * .4), gasto = mix(.55, 1., grano);
      float linea = raya(q.y - 2.95 + (p.x) * .12, .062) * uLinea;                                  // la línea amarilla de la foto: es la salida
      float c = abs(abs(p.x) - 2.6), dis = step(.52, fract(q.y / 7.));
      float carril = raya(c, .06) * dis * uCarriles;
      vec2 tx = vec2((p.y - uTextoCaja.y) / uTextoCaja.w, (p.x - uTextoCaja.x) / uTextoCaja.z) + .5;
      float letra = 0.; if (uTextoOp > .002 && tx.x > 0. && tx.x < 1. && tx.y > 0. && tx.y < 1.) letra = texture2D(uTexto, tx).r * uTextoOp;
      vec3 crema = vec3(.80, .77, .68), ambar = vec3(.86, .50, .02);
      gPint = max(max(linea, carril), letra) * gasto;
      diffuseColor.rgb = mix(diffuseColor.rgb, linea > max(carril, letra) ? ambar : crema, gPint * .92);
      vec2 su = p / 7. + .5; gSomb = 0.;
      if (su.x > 0. && su.x < 1. && su.y > 0. && su.y < 1.) { vec2 k = texture2D(uSombra, su).rg; gSomb = (1. - (1. - min(1., k.r * 1.12)) * (1. - k.g * .85)) * uSombraFuerza; }
      diffuseColor.rgb *= 1. - gSomb * .94;
      diffuseColor.a = smoothstep(34., 9., length(p * vec2(1., mix(1., .55, uCarriles))));`,
    rugosidad: 'roughnessFactor = mix(roughnessFactor, .55, gPint * .5); roughnessFactor = mix(roughnessFactor, .34 + .3 * as.g * 9., uMojado);',
    normal: `{ vec2 qq = vMundo.xz + vec2(0., uAvance); vec3 nn = texture2D(uNormales, qq * .31).xyz * 2. - 1.; float lejos = smoothstep(16., 3., length(vViewPosition));
      normal = normalize((viewMatrix * vec4(normalize(vec3(nn.x * .9 * lejos, 1., -nn.y * .9 * lejos)), 0.)).xyz); }`,
  });
  const ant = m.onBeforeCompile;
  m.onBeforeCompile = s => { ant(s); s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 1. - gSomb * .95; reflectedLight.directDiffuse *= 1. - gSomb * .8; { float k = mix(1., .52, uNoche); reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k; }'); };
  const malla = new THREE.Mesh(new THREE.CircleGeometry(36, 96).rotateX(-Math.PI / 2), m);
  malla.receiveShadow = true; malla.renderOrder = -5;
  return { malla, u };
}

// ---------- balizas a los lados de la recta: dan la medida de la velocidad ----------
export function creaBalizas() {
  const L = 126, cada = 9, n = L / cada, g = new THREE.InstancedBufferGeometry(), c = new THREE.BoxGeometry(.045, .1, .05).translate(0, .42, 0);
  g.index = c.index; g.setAttribute('position', c.attributes.position); const d = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) d.push(s * 6.2, i * cada);
  g.setAttribute('lugar', new THREE.InstancedBufferAttribute(new Float32Array(d), 2)); g.instanceCount = n * 2;
  const u = { uAvance: { value: 0 }, uLargo: { value: 0 }, uOp: { value: 0 } };
  const malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute vec2 lugar; uniform float uAvance, uLargo; varying float a; void main() { float z = mod(lugar.y - uAvance, ${L}.) - 14.; a = smoothstep(112., 60., z) * smoothstep(-14., -8., z);
      vec3 p = position; p.z += step(0., p.z) * uLargo; p.x += lugar.x; p.z += z; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform float uOp; varying float a; void main() { gl_FragColor = vec4(vec3(2.6, 1.35, .22), a * uOp); }' }));
  malla.frustumCulled = false; malla.renderOrder = 1; return { malla, u };
}

// ---------- sombra de contacto: profundidad vista desde abajo y desenfocada ----------
export function creaSombra(renderer) {
  const n = 512, op = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat };
  const a = new THREE.WebGLRenderTarget(n, n, op), b = new THREE.WebGLRenderTarget(n, n, { ...op, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-3.5, 3.5, 3.5, -3.5, 0, 1.1); cam.position.y = 0; cam.up.set(0, 0, 1); cam.lookAt(0, 1, 0);
  // r: el carro entero, muy difusa; g: solo lo que toca el piso, casi nítida
  const prof = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: 'varying float y; void main() { vec4 w = modelMatrix * vec4(position, 1.); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(pow(clamp(1. - y / .75, 0., 1.), 1.6), smoothstep(.16, .0, y), 0., 1.); }' });
  const borra = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 v; void main() { vec2 s = vec2(0.); float k = 0.; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 34.); s += vec2(texture2D(t, v + d * float(i)).r, texture2D(t, v + d * float(i) * .3).g) * w; k += w; } gl_FragColor = vec4(s / k, 0., 1.); }` });
  const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), borra)); const c0 = new THREE.Camera();
  return {
    textura: a.texture,
    actualiza(raiz) {
      const padre = raiz.parent, s = new THREE.Scene(); s.overrideMaterial = prof; s.add(raiz);
      const claro = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(), sm = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(a); renderer.clear(); renderer.render(s, cam); padre.add(raiz);
      for (const r of [2.6, 1.1]) for (const h of [1, 0]) { const [de, aa] = h ? [a, b] : [b, a]; borra.uniforms.t.value = de.texture; borra.uniforms.d.value.set(h ? r / n : 0, h ? 0 : r / n); renderer.setRenderTarget(aa); renderer.render(e, c0); }
      renderer.setRenderTarget(null); renderer.setClearColor(claro, al); renderer.shadowMap.autoUpdate = sm;
    },
  };
}

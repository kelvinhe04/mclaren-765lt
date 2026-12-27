import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, NoiseEffect, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { creaMateriales, U } from './materiales.js';
import { creaBalizas, creaCielo, creaEstudio, creaSombra, creaSuelo, texturaTexto } from './pista.js';
import { creaAire } from './aire.js';

let GIRO = 5.2; // gira el circuito para colocar el sol
const V = THREE.Vector3, mezcla = THREE.MathUtils.lerp, limita = THREE.MathUtils.clamp;
const esMovil = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

class Velocidad extends Effect {
  constructor() {
    super('Velocidad', `uniform float f; uniform vec2 centro;
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) {
        vec2 d = uv - centro; float r = smoothstep(.16, .85, length(d * vec2(1.25, 1.))) * f; vec4 s = c; float n = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 1; i < 11; i++) s += texture2D(inputBuffer, uv - d * r * .34 * (float(i) - n) / 11.);
        o = s / 11.; }`, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['f', new THREE.Uniform(0)], ['centro', new THREE.Uniform(new THREE.Vector2(.5, .52))]]) });
  }
}

export async function creaEscena(lienzo, avance = () => {}, { giro = GIRO } = {}) {
  GIRO = giro;
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1, .04, 260);

  // ---------- descargas ----------
  const pesos = {}, suma = (k, v) => { pesos[k] = v; avance((pesos.carro ?? 0) * .44 + (pesos.cielo ?? 0) * .1 + (pesos.suelo ?? 0) * .1); };
  const tex = u => new THREE.TextureLoader().loadAsync(u);
  const [gltf, tCielo, tAs, tAsN, tPiso, tGrande] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('765lt.glb', e => suma('carro', e.loaded / (e.total || 2.43e6))),
    tex(esMovil ? 'circuito-m.webp' : 'circuito.webp').then(t => (suma('cielo', 1), t)),
    tex('asfalto.webp'), tex('asfalto-n.webp').then(t => (suma('suelo', 1), t)),
    texturaTexto('LONGTAIL', { w: 2048, h: 256 }), texturaTexto('765LT', { w: 2048, h: 640, peso: 900, ancho: innerWidth < innerHeight ? 'semi-condensed' : 'ultra-expanded' }),
  ]);

  // Entre tramos pesados se suelta el hilo para que la pantalla de carga avance
  const respira = () => new Promise(r => { if (document.hidden) return r(); const t = setTimeout(r, 900); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
 avance(.76, .9, 'Encendiendo las luces'); await respira();

  // ---------- luz ----------
  const { cielo, dia, pm } = creaCielo(renderer, tCielo, GIRO);
  escena.add(cielo); escena.environment = dia; escena.environmentRotation.y = GIRO;
  U.uEnvNoche.value = creaEstudio(pm); pm.dispose();
  const sol = new THREE.DirectionalLight('#ffd3a0', 2.4), a = .628 - GIRO;
  const dirSol = new V(Math.cos(a), .2, Math.sin(a)).normalize();
  sol.position.copy(dirSol).multiplyScalar(14); sol.castShadow = true; sol.shadow.mapSize.setScalar(esMovil ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2, far: 28 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .02; sol.shadow.radius = 3;
  escena.add(sol, sol.target);

  // ---------- carro ----------
  // El material se decide por el nombre del nodo (parte_material_zona): el compresor funde los materiales iguales.
 await respira();
  const originales = {}, tipo = o => o.name.split('_')[1];
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const n = tipo(o); originales[/^(rin|llanta|disco|tornillo|logo)$/.test(n) ? 'rueda' : n] ??= o.material;
    // la compresión deja escala y posición en cada nodo: se pasan a la geometría para trabajar en metros
    o.updateMatrix(); const g = o.geometry = o.geometry.clone();
    for (const k of ['position', 'normal']) { const v = g.attributes[k], f = new Float32Array(v.count * 3); for (let i = 0; i < v.count; i++) f.set([v.getX(i), v.getY(i), v.getZ(i)], i * 3); g.setAttribute(k, new THREE.BufferAttribute(f, 3)); }
    g.applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
  });
  const M = creaMateriales(originales), carro = gltf.scene, P = {}, trozos = [];
  for (const m of Object.values(M)) { m.envMap = dia; m.envMapRotation.y = GIRO; }
  carro.traverse(o => {
    if (o.isMesh) {
      const n = tipo(o); o.material = M[n] ?? M.negro;
      const claro = n === 'vidrio' || n === 'vidrioDentro'; o.castShadow = !claro; o.receiveShadow = !claro; if (claro) o.renderOrder = n === 'vidrio' ? 3 : 2;
    }
  });
  for (const o of carro.children) { P[o.name] = o; o.userData.base = o.position.clone(); }
  for (const o of P.cuerpo.children) { o.userData.base = o.position.clone(); trozos.push(o); }
  escena.add(carro);
  const ruedas = ['ruedaDI', 'ruedaDD', 'ruedaTI', 'ruedaTD'].map(n => P[n]);

  // Hacia dónde sale cada grupo al desarmar el carro (metros)
  const DESARMA = {
    pintura_F: [0, .12, 1.25], pintura_T: [0, .55, -.95], carbono_F: [0, -.02, 1.75], carbono_T: [0, .1, -1.55], carbono_C: [0, .02, 0], carbonoMate_T: [0, .95, -.5], carbonoMate_C: [0, 1.05, 0],
    faros_F: [0, .2, 1.05], faros_T: [0, .3, -1.25], vidrio_F: [0, .2, 1.05], vidrio_C: [0, 1.05, 0], vidrioDentro_C: [0, 1.05, 0], vidrio_T: [0, .85, -.45], negro_F: [0, 0, .75], negro_T: [0, 0, -.65], negro_C: [0, 0, 0],
    rejilla_F: [0, .02, 1.0], rejilla_T: [0, .15, -1.0], rejilla_C: [0, 0, 0], placa_T: [0, 0, -1.75], escape: [0, .28, -1.75], base_F: [0, 0, .35], base_T: [0, 0, -.3], tinte_T: [0, .85, -.45], insignia: [0, 0, 0],
  };

  // ---------- suelo, sombra, texto, aire, fuego ----------
  const sombra = creaSombra(renderer), suelo = creaSuelo({ asfalto: tAs, normales: tAsN, sombra: sombra.textura, texto: tPiso.textura });
  escena.add(suelo.malla); suelo.malla.material.envMap = dia; suelo.malla.material.envMapRotation.y = GIRO;
  const grande = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: tGrande.textura }, op: { value: 0 }, uNoche: U.uNoche, tinta: { value: new THREE.Color(1.5, .82, .06) } },
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D t; uniform float op, uNoche; uniform vec3 tinta; varying vec2 v; void main() { float a = texture2D(t, v).r; vec3 c = tinta;
      gl_FragColor = vec4(mix(c, vec3(1.3, .36, -.03), uNoche), a * op); }`, // de noche sube la exposición: este tono da el ámbar de la carga
  })); grande.renderOrder = -6; escena.add(grande);
  const aire = creaAire(), balizas = creaBalizas(); escena.add(aire.malla, balizas.malla);
  const fuego = new THREE.Group(), mFuego = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { f: { value: 0 }, t: U.uTiempo },
    vertexShader: 'varying vec2 v; varying float s; void main() { v = uv; s = modelMatrix[3].x * 40.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float f, t; varying vec2 v; varying float s; float n(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, q.x), mix(h.z, h.w, q.x), q.y); }
      void main() { float x = v.x, y = abs(v.y - .5) * 2.; float q = n(vec2(x * 5. - t * 26. + s, v.y * 4. + s)); float largo = f * (.55 + .45 * q); float w = (1. - x / max(largo, .001)) * (.75 + .35 * q);
        float a = smoothstep(0., .5, w - y) * step(x, largo); vec3 c = mix(vec3(.25, .45, 2.2), vec3(2.6, .75, .1), smoothstep(.12, .5, x)); gl_FragColor = vec4(c * 1.6, a * f); }` });
  for (const x of [-.135, -.045, .045, .135]) for (const r of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, .085).translate(.31, 0, 0), mFuego); m.rotation.set(0, Math.PI / 2, 0); m.position.set(x, .762, -2.17); m.rotateX(r); fuego.add(m); }
  fuego.visible = false; fuego.renderOrder = 6; escena.add(fuego);
  const haces = new THREE.Group(); // luz de los faros sobre el asfalto
  const focoI = new THREE.SpotLight('#fff1dc', 0, 26, .42, .8, 1.3), focoD = focoI.clone();
  for (const [f, x] of [[focoI, .74], [focoD, -.74]]) { f.position.set(x, .62, 2.0); f.target.position.set(x * 1.6, -.3, 9); haces.add(f, f.target); } escena.add(haces);
  // destello de los faros al encenderse, siempre de cara a la cámara
  const mDestello = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { f: { value: 0 } },
    vertexShader: 'varying vec2 v; void main() { v = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(3.4, 1.5); gl_Position = projectionMatrix * c; }',
    fragmentShader: `uniform float f; varying vec2 v; void main() { vec2 q = v * vec2(1.7, .75); float d = length(q), borde = smoothstep(1., .55, length(v));
      float a = exp(-d * d * 520.) * 6. + exp(-d * 11.) * .9 + exp(-abs(q.y) * 120.) * exp(-abs(q.x) * 2.6) * .9; gl_FragColor = vec4(vec3(1., .93, .82) * a * f * borde, 1.); }` });
  const destellos = new THREE.Group(); for (const x of [.83, -.83]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mDestello); m.position.set(x, .585, 1.9); m.frustumCulled = false; destellos.add(m); } destellos.renderOrder = 7; escena.add(destellos);

  // ---------- postproceso ----------
  const comp = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: esMovil ? 2 : 4 });
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.6, luminanceSmoothing: .4, intensity: .55, radius: .7 }), vel = new Velocidad(), tono = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const grano = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); grano.blendMode.opacity.value = .05;
  const vin = new VignetteEffect({ offset: .28, darkness: .52 });
  comp.addPass(new RenderPass(escena, camara)); const pasoVel = new EffectPass(camara, vel); pasoVel.enabled = false; comp.addPass(pasoVel); comp.addPass(new EffectPass(camara, bloom, tono, vin, grano));

  // ---------- estado ----------
  const e = { px: 4.6, py: 1, pz: 6, tx: 0, ty: .6, tz: 0, fov: 26, sx: 0, sy: 0, noche: 0, puertas: 1, aleron: 0, explota: 0, texto: 0, textoLargo: .5, grande: 1, faros: 0, traseras: 0, aire: 0, carriles: 0, disco: 0, escape: 0, fuego: 0, vel: 0, exposicion: 1, techo: 0 };
  const EJE = { I: new V(1, -.30, -.33).normalize(), D: new V(1, .30, .33).normalize() };
  let ancho = 1, alto = 1, dpr = Math.min(devicePixelRatio || 1, esMovil ? 1.6 : 1.75), sucia = true, firma = '';
  const t = new V(), raton = { x: 0, y: 0, vx: 0, vy: 0 };
  function mide() { ancho = lienzo.clientWidth || innerWidth; alto = lienzo.clientHeight || innerHeight; renderer.setPixelRatio(dpr); comp.setSize(ancho, alto, false); camara.aspect = ancho / alto; }
  function pose(k, dt) {
    const s = 1 - Math.exp(-dt * 5); raton.vx += (raton.x - raton.vx) * s; raton.vy += (raton.y - raton.vy) * s;
    t.set(e.tx, e.ty, e.tz); camara.position.set(e.px, e.py, e.pz).sub(t);
    camara.position.applyAxisAngle(new V(0, 1, 0), (e.giroCam ?? 0) - raton.vx * .055 * k); camara.position.y = Math.max(.12 - t.y, camara.position.y + raton.vy * .16 * k * Math.min(1, camara.position.length() / 5)); camara.position.add(t);
    camara.fov = e.fov; camara.lookAt(t); if (e.tiembla) camara.rotateZ(Math.sin(U.uTiempo.value * 43) * e.tiembla * .5), camara.position.y += Math.sin(U.uTiempo.value * 61) * e.tiembla, camara.position.x += Math.sin(U.uTiempo.value * 53) * e.tiembla; camara.setViewOffset(ancho, alto, e.sx * ancho, e.sy * alto, ancho, alto);
  }
  function dibuja(dt = 1 / 60, tiempo = 0, k = 1) {
    renderer.toneMappingExposure = e.exposicion * mezcla(.62, 1, e.noche); U.uTiempo.value = tiempo; U.uNoche.value = e.noche; U.uFaros.value = e.faros * mezcla(2.2, 5, e.noche); U.uTraseras.value = e.traseras * 3.4; U.uDisco.value = e.disco; U.uEscape.value = e.escape;
    U.uLuzNoche.value = 1.55; sol.intensity = 2.4 * (1 - e.noche) ** 2; sol.shadow.autoUpdate = sol.intensity > .01; // las luces nunca se ocultan: cambiar su número recompila todos los materiales
    focoI.intensity = focoD.intensity = e.faros * e.noche * 34;
    mDestello.uniforms.f.value = e.destello || 0; destellos.visible = e.destello > .004;
    // puertas
    const ab = e.puertas * 74 * Math.PI / 180;
    P.puertaI.quaternion.setFromAxisAngle(EJE.I, ab); P.puertaD.quaternion.setFromAxisAngle(EJE.D, ab);
    // desarme
    const x = e.explota; for (const o of trozos) { const d = DESARMA[o.name.replace('cuerpo_', '')]; if (d) o.position.set(o.userData.base.x + d[0] * x, o.userData.base.y + d[1] * x, o.userData.base.z + d[2] * x); }
    P.puertaI.position.copy(P.puertaI.userData.base); P.puertaI.position.x += 1.05 * x; P.puertaI.position.y += .12 * x; P.puertaD.position.copy(P.puertaD.userData.base); P.puertaD.position.x -= 1.05 * x; P.puertaD.position.y += .12 * x;
    for (const r of ruedas) { r.position.copy(r.userData.base); r.position.x += Math.sign(r.userData.base.x) * .85 * x; }
    // alerón: 0 guardado, 1 levantado, 2 freno de aire
    const al = Math.min(1, e.aleron), fr = limita(e.aleron - 1, 0, 1); P.aleron.position.copy(P.aleron.userData.base); P.aleron.position.y += al * .075 + fr * .15 + x * 1.0; P.aleron.position.z += -x * 1.35 - fr * .03; P.aleron.rotation.x = al * .06 + fr * .62;
    carro.position.y = -e.agacha * .02 || 0;
    // textos y efectos
    suelo.u.uTextoOp.value = e.texto; suelo.u.uTextoCaja.value.w = mezcla(2.6, 7.6, e.textoLargo); suelo.u.uCarriles.value = e.carriles; suelo.u.uMojado.value = e.noche * .85;
    grande.material.uniforms.op.value = e.grande; grande.visible = e.grande > .004; grande.position.y = (grande.userData.y ?? 0) - (e.subeGrande || 0);
    aire.u.uOp.value = e.aire; aire.u.uT.value = tiempo; aire.u.uFreno.value = fr; aire.malla.visible = e.aire > .004;
    balizas.u.uOp.value = e.carriles * e.noche; balizas.malla.visible = balizas.u.uOp.value > .01; balizas.u.uAvance.value = suelo.u.uAvance.value; balizas.u.uLargo.value = (e.kmh || 0) / 3.6 / 50; suelo.u.uBorron.value = (e.kmh || 0) / 3.6 / 45;
    mFuego.uniforms.f.value = e.fuego; fuego.visible = e.fuego > .02;
    vel.uniforms.get('f').value = e.vel; pasoVel.enabled = e.vel > .01;
    // la sombra de contacto solo se recalcula cuando algo se mueve
    const f = [e.puertas, e.explota, e.aleron].map(v => v.toFixed(3)).join(); if (f !== firma) { firma = f; sombra.actualiza(carro); }
    pose(k, dt); comp.render(dt);
  }
  // el rótulo gigante se planta detrás del carro, de cara a la cámara de la portada, y ocupa el ancho de la pantalla
  function planta({ px, pz, tx, tz, fov }, { dist = 30, ocupa = .9, forma = 3.45, y = -.25 } = {}) {
    const d = new V(tx - px, 0, tz - pz), l = d.length(); d.normalize();
    const w = 2 * (l + dist) * Math.tan(fov * Math.PI / 360) * (ancho / alto) * ocupa, h = w / forma;
    grande.position.set(tx, y + h / 2, tz).addScaledVector(d, dist); grande.scale.set(w, h, 1); grande.lookAt(grande.position.clone().sub(d)); grande.userData.y = grande.position.y;
  }
  mide(); addEventListener('resize', mide);
  // Precalienta: compila todo, en paralelo si la tarjeta puede, y dibuja una vez con todo encendido para que nada se compile a mitad del recorrido
 avance(.92, 1.5); await respira();
  const limpio = { ...e }, compila = async (que, cam, a) => { renderer.setRenderTarget(a); const listo = renderer.compileAsync(que, cam); renderer.setRenderTarget(null); await listo.catch(() => {}); };
  for (const o of [fuego, balizas.malla, aire.malla, grande, destellos]) o.visible = true;
  await Promise.all([compila(escena, camara, comp.inputBuffer), ...comp.passes.slice(1).map((p, i, l) => compila(p.scene, p.camera, i === l.length - 1 ? null : comp.outputBuffer))]);
 avance(.97, .8); await respira();
  for (const caso of [{ puertas: 1 }, { noche: .5, puertas: .5, aleron: 2, aire: 1, carriles: 1, faros: 1, traseras: 1, fuego: 1, destello: 1, vel: 1, disco: 1, escape: 1, texto: 1, kmh: 100 }, { noche: 1, vel: .5, carriles: 1 }]) { Object.assign(e, limpio, caso); dibuja(1 / 60, 0, 0); await respira(); }
  // Antes de mostrar nada se cronometra el amanecer, que es lo más pesado de la portada, y se ajusta la nitidez para que vaya fluido
  const gl = renderer.getContext(), punto = new Uint8Array(4), cronometra = () => { let m = 1e3; for (let i = 0; i < 4; i++) { const t0 = performance.now(); Object.assign(e, limpio, { noche: .5, puertas: .3 + i * .1, destello: 1, faros: 1 }); dibuja(1 / 60, 0, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punto); m = Math.min(m, performance.now() - t0); } return m; };
  for (let i = 0; i < 2; i++) { const ms = cronometra(); if (ms < 14 || dpr <= .85) break; dpr = Math.max(.85, dpr * Math.sqrt(12.5 / ms)); mide(); await respira(); }
  Object.assign(e, limpio, { kmh: 0, destello: 0 });
  return { renderer, escena, camara, carro, P, ruedas, suelo, sol, grande, planta, estado: e, raton, dibuja, mide, comp, bloom, U, dirSol,
    calidad(d) { dpr = d; mide(); }, get dpr() { return dpr; }, get ancho() { return ancho; }, get alto() { return alto; } };
}

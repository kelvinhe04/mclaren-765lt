import * as THREE from 'three';
import { prepara } from './materiales.js';

// ---------- grano de las telas ----------
// Una sola textura que se repite: rg inclina la superficie (pelillo de la gamuza), b aclara y oscurece, a son las manchas del cepillado.
function granoTela(n = 256) {
  let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const capa = f => { const g = Float32Array.from({ length: f * f }, az), q = t => t * t * (3 - 2 * t); return (x, y) => { const u = x / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v), a = q(u - i), b = q(v - j), p = (k, l) => g[((l + f) % f) * f + (k + f) % f]; return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; }; };
  const fino = capa(128), medio = capa(64), m1 = capa(4), m2 = capa(9), m3 = capa(21), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = fino(x, y) * .65 + medio(x, y) * .35;
  const H = (x, y) => h[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4; d[o] = 128 + (H(x - 1, y) - H(x + 1, y)) * 160; d[o + 1] = 128 + (H(x, y - 1) - H(x, y + 1)) * 160; d[o + 2] = 255 * H(x, y);
    d[o + 3] = 255 * Math.min(1, Math.max(0, m1(x, y) * .45 + m2(x, y) * .35 + m3(x, y) * .2));
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------- rótulos de los botones ----------
// Cada botón del modelo apunta a un hueco de la textura; aquí se escribe lo que va en cada uno. La textura está invertida en vertical.
const CAJA = [.18, .10, .74, .34]; // u, v, ancho y alto que cubre el lienzo
function rotulos() {
  const W = 1480, H = 680, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const en = (u0, v0, u1, v1, f) => { const x0 = (u0 - CAJA[0]) / CAJA[2] * W, x1 = (u1 - CAJA[0]) / CAJA[2] * W, y0 = (v0 - CAJA[1]) / CAJA[3] * H, y1 = (v1 - CAJA[1]) / CAJA[3] * H; g.save(); g.translate((x0 + x1) / 2, (y0 + y1) / 2); g.scale(1, -1); g.beginPath(); g.rect((x0 - x1) * .48, (y0 - y1) * .48, (x1 - x0) * .96, (y1 - y0) * .96); g.clip(); f(x1 - x0, y1 - y0); g.restore(); };
  const texto = (t, k = .62) => (w, h) => { g.font = `600 ${h * k}px "Archivo Variable", Arial, sans-serif`; const m = g.measureText(t).width; if (m > w * .94) g.scale(w * .94 / m, 1); g.fillText(t, 0, h * .03); };
  const traza = (p, a = .09) => (w, h) => { const l = Math.min(w, h) / 2; g.lineWidth = l * a * 2; g.beginPath(); for (const q of p) { q.forEach(([x, y], i) => i ? g.lineTo(x * l, y * l) : g.moveTo(x * l, y * l)); } g.stroke(); };
  const lleno = p => (w, h) => { const l = Math.min(w, h) / 2; g.beginPath(); for (const q of p) q.forEach(([x, y], i) => i ? g.lineTo(x * l, y * l) : g.moveTo(x * l, y * l)); g.fill(); };
  const punto = r => (w, h) => { g.beginPath(); g.arc(0, 0, Math.min(w, h) / 2 * r, 0, 7); g.fill(); };
  const encendido = (w, h) => { const l = Math.min(w, h) / 2; g.lineWidth = l * .17; g.beginPath(); g.arc(0, 0, l * .55, -Math.PI / 2 + .6, Math.PI * 1.5 - .6); g.stroke(); g.beginPath(); g.moveTo(0, -l * .75); g.lineTo(0, -l * .1); g.stroke(); };
  for (const [a, f] of [
    [[.341, .16, .40, .199], punto(.42)], [[.341, .195, .40, .245], punto(.42)], [[.411, .167, .467, .243], encendido],
    [[.205, .359, .338, .396], texto('ACTIVE')], [[.207, .385, .340, .424], texto('AERO')], [[.437, .352, .506, .404], texto('S')], [[.442, .257, .496, .298], texto('C')], [[.442, .306, .496, .347], texto('T')],
    [[.848, .347, .884, .378], texto('C')], [[.818, .347, .854, .374], texto('S')], [[.784, .345, .823, .378], texto('T')],
    [[.657, .317, .708, .367], lleno([[[-.5, -.5], [.1, 0], [-.5, .5]], [[.1, -.5], [.6, 0], [.1, .5]]])], [[.767, .169, .803, .212], lleno([[[.5, -.5], [-.1, 0], [.5, .5]], [[-.1, -.5], [-.6, 0], [-.1, .5]]])],
    [[.593, .254, .634, .286], traza([[[-.6, -.5], [0, .45], [.6, -.5], [-.6, -.5]]], .12)], [[.345, .338, .395, .376], traza([[[-.7, -.4], [.7, -.4]], [[-.7, 0], [.7, 0]], [[-.7, .4], [.7, .4]]], .11)],
    [[.512, .22, .548, .258], traza([[[-.5, .5], [.5, -.5]], [[-.5, -.5], [.5, .5]], [[0, -.7], [0, .7]]], .1)], [[.635, .244, .676, .276], texto('A/C')], [[.348, .29, .391, .332], texto('AUTO')],
    [[.203, .283, .324, .358], (w, h) => { g.font = `650 ${h * .3}px "Archivo Variable", Arial, sans-serif`; g.fillText('START', 0, -h * .2); g.fillText('STOP', 0, h * .2); }],
    [[.396, .367, .429, .398], texto('D', .8)], [[.396, .309, .429, .340], texto('N', .8)], [[.396, .25, .429, .281], texto('R', .8)], [[.591, .374, .635, .404], texto('P', .8)], [[.783, .381, .886, .409], texto('LAUNCH')],
    [[.349, .383, .393, .407], texto('LIFT')], [[.515, .367, .589, .407], texto('AERO')], [[.348, .247, .389, .288], traza([[[-.6, 0], [.6, 0]], [[-.3, -.5], [.3, -.5]], [[-.3, .5], [.3, .5]]], .11)],
    [[.539, .158, .569, .191], traza([[[-.6, 0], [.6, 0]]], .14)], [[.50, .159, .531, .192], traza([[[-.6, 0], [.6, 0]], [[0, -.6], [0, .6]]], .14)],
    [[.80, .178, .887, .2595], punto(.8)], [[.791, .2605, .895, .3465], punto(.8)], [[.817, .121, .909, .17], punto(.7)],
    [[.592, .232, .636, .25], traza([[[-.9, 0], [.9, 0]]], .2)], [[.58, .132, .648, .169], traza([[[-.6, .4], [0, -.4], [.6, .4]]], .13)], [[.466, .214, .512, .233], traza([[[-.9, 0], [.9, 0]]], .2)], [[.656, .142, .727, .161], texto('OFF')], [[.654, .163, .734, .18], texto('AUTO')], [[.656, .181, .718, .211], texto('II')], [[.678, .214, .729, .236], texto('I')],
    [[.544, .122, .582, .156], traza([[[-.5, .4], [0, -.5], [.5, .4]]], .13)], [[.484, .125, .53, .16], traza([[[-.5, -.4], [0, .5], [.5, -.4]]], .13)],
    ...[[.511, .292], [.543, .249], [.544, .217], [.545, .184], [.509, .294], [.543, .292], [.512, .258], [.544, .329], [.641, .281], [.505, .330], [.505, .189]].map(([u, v]) => [[u, v, u + .036, v + .032], punto(.3)]),
    [[.627, .367, .72, .41], traza([[[-1, .5], [-1, -.5], [1, -.5], [1, .5], [-1, .5]]], .1)], [[.722, .378, .782, .41], traza([[[-.8, .4], [0, -.5], [.8, .4]]], .13)],
  ]) en(...a, f);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}

// ---------- tapicería ----------
// En el modelo cada pieza apunta a una muestra de la textura. Con esa muestra se decide de qué está hecha.
let telas, letras;
export function materialCabina(original, perforada = false) {
  telas ??= granoTela(); letras ??= rotulos();
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0xffffff, roughness: .8, metalness: 0, map: original.map, normalMap: original.normalMap });
  return prepara(m, {
    sombra: true, posicion: true, uniforms: { tTela: { value: telas }, tRotulos: { value: letras } },
    cabeza: `uniform sampler2D tTela, tRotulos;
      float gTela, gMetal, gAspero, gRotulo, gHilo; vec4 gFibra;
      bool en(vec2 u, vec2 a, vec2 b) { return u.x > a.x && u.y > a.y && u.x < b.x && u.y < b.y; }
      vec4 tela(vec3 p, vec3 n, float k) { vec3 w = pow(abs(n) + .01, vec3(4.)); w /= w.x + w.y + w.z; // solo se leen las caras que pesan: casi siempre una
        vec4 t = vec4(0.); if (w.x > .04) t += textureGrad(tTela, p.zy * k, dFdx(p.zy) * k, dFdy(p.zy) * k) * w.x; if (w.y > .04) t += textureGrad(tTela, p.xz * k, dFdx(p.xz) * k, dFdy(p.xz) * k) * w.y; if (w.z > .04) t += textureGrad(tTela, p.xy * k, dFdx(p.xy) * k, dFdy(p.xy) * k) * w.z;
        return t / (step(.04, w.x) * w.x + step(.04, w.y) * w.y + step(.04, w.z) * w.z); }`,
    color: `{ vec2 q = ${perforada ? 'vec2(.24, .98)' : 'fract(vMapUv)'}; // el centro del asiento es la misma gamuza, con agujeritos
      gTela = 0.; gMetal = 0.; gAspero = .55; gRotulo = 0.; gHilo = 0.;
      vec3 c = diffuseColor.rgb;
      if (en(q, vec2(.19, .118), vec2(.92, .43)) && c.g > .7) { // botones: solo queda la letra
        gRotulo = texture2D(tRotulos, (q - vec2(${CAJA[0]}, ${CAJA[1]})) / vec2(${CAJA[2]}, ${CAJA[3]})).r; gRotulo = smoothstep(.25, .6, gRotulo);
        bool tapa = en(q, vec2(.79, .118), vec2(.92, .3465)) ; if (tapa && !en(q, vec2(.79, .347), vec2(.92, .43))) { gRotulo = 0.; c = vec3(.012); gAspero = .5; } else {
          // el fondo del letrero es el del botón: rojo en el arranque, metal en las levas y negro en los demás
          bool rojo = en(q, vec2(.2, .28), vec2(.327, .3585)), leva = en(q, vec2(.498, .156), vec2(.572, .1935)); vec3 fondo = rojo ? vec3(.42, .010, .008) : leva ? vec3(.50, .50, .51) : vec3(.009);
          if (leva) { gMetal = 1. - gRotulo; gAspero = .24; c = mix(fondo, vec3(.01), gRotulo); gRotulo = 0.; } else c = mix(fondo, vec3(.55), gRotulo);
        }
      } else if (en(q, vec2(.225, .957), vec2(.265, 1.))) { c = vec3(.0235, .0245, .0265); gTela = 1.; }                    // gamuza
      else if (en(q, vec2(.30, .85), vec2(.345, .878))) { c = vec3(.0175, .018, .0195); gTela = 1.; }                         // gamuza oscura: volante y visera
      else if (en(q, vec2(.265, .957), vec2(.30, 1.))) { c = vec3(.011); gTela = .55; gAspero = 1.; }                         // piso
      else if (en(q, vec2(.265, .885), vec2(.30, .915))) { c = vec3(.013); gTela = .5; }                                      // techo
      else if (en(q, vec2(.30, .925), vec2(.345, .956))) { c = vec3(.0025); gAspero = .07; }                                  // vidrio de las pantallas
      else if (en(q, vec2(.22, .921), vec2(.262, .953))) { c = vec3(.50, .50, .51); gMetal = 1.; gAspero = .24; }             // aros cromados
      else if (en(q, vec2(.265, .921), vec2(.30, .956))) { c = vec3(.006); gAspero = .12; }                                   // negro brillante
      else if (en(q, vec2(.30, .957), vec2(.345, 1.))) { c = vec3(.0095); gAspero = .48; }                                    // plástico satinado
      else if (en(q, vec2(.30, .885), vec2(.345, .918)) || en(q, vec2(.205, .82), vec2(.23, .86)) || en(q, vec2(.06, .085), vec2(.2, .135))) { c = vec3(.0085); gAspero = .7; } // gomas
      else if (en(q, vec2(.78, .60), vec2(1., .67))) { c = vec3(.005); gAspero = .85; }                                       // rejilla del desempañador
      else if (q.y < .1) { gHilo = smoothstep(.10, .45, c.g); c = mix(vec3(.02), vec3(.17, .175, .18), gHilo); gTela = .6; }  // costuras
      else if (c.r > c.g * 3.) { c = vec3(.42, .010, .008); gAspero = .3; }                                                    // hebilla y arranque
      else { c *= .62; gAspero = .42; }
      ${perforada ? '{ vec2 h = fract(vNormalMapUv) - .5; float a = length(fwidth(vNormalMapUv)); c *= mix(.1, 1., mix(smoothstep(.2, .27, length(h)), .8, smoothstep(.25, .8, a))); }' : ''}
      if (gTela > 0.) { vec4 t = tela(vLocal, vNLocal, 2.6), f = gFibra = tela(vLocal + .37, vNLocal, 17.); float mancha = t.a - .5; c *= 1. + gTela * (mancha * .9 + (f.b - .5) * .55); gAspero = mix(gAspero, .86, gTela); gTela *= 1. + mancha * 1.1; }
      diffuseColor.rgb = c; }`,
    rugosidad: 'roughnessFactor = gAspero;', metal: 'metalnessFactor = gMetal;',
    normal: `if (gTela > 0.) { float cerca = smoothstep(2.4, .35, length(vViewPosition)); vec2 f = gFibra.rg - .5; vec3 t1 = normalize(cross(normal, vec3(.31, .87, .39))); normal = normalize(normal + (t1 * f.x + cross(normal, t1) * f.y) * .9 * cerca * min(gTela, 1.)); }`,
    emision: 'totalEmissiveRadiance += vec3(1., .97, .92) * gRotulo * mix(.22, .55, uNoche);',
    // El pelillo de la gamuza devuelve luz de refilón: los bordes se aclaran. Y dentro, la luz del cielo rebota antes en la tapicería: pierde el azul y se entibia
    final: `{ vec3 g = vec3(.35, .5, .15), t = vec3(1.05, 1., .94), pelo = clamp(gTela, 0., 1.6) * vec3(.30, .32, .35) * (.045 + .5 * pow(1. - saturate(dot(normal, geometryViewDir)), 2.6)) / max(diffuseColor.rgb, vec3(.002));
      reflectedLight.indirectDiffuse *= 1. + pelo; reflectedLight.directDiffuse *= 1. + pelo;
      reflectedLight.indirectDiffuse = mix(vec3(dot(reflectedLight.indirectDiffuse, g)), reflectedLight.indirectDiffuse, mix(.4, 1., step(.1, diffuseColor.r - diffuseColor.g))) * t;
      if (gMetal < .5) reflectedLight.indirectSpecular = mix(vec3(dot(reflectedLight.indirectSpecular, g)), reflectedLight.indirectSpecular, .55); }`,
  });
}

// ---------- pantallas ----------
function lienzo(w, h, pinta) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; pinta(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
const letra = (g, p, k = 500) => { g.font = `${k} ${p}px "Archivo Variable", Arial, sans-serif`; };

// Tablero angosto, como cuando el del 765LT se pliega: marcha, revoluciones y velocidad
const tablero = () => lienzo(2048, 256, (g, w, h) => {
  g.fillStyle = '#01030a'; g.fillRect(0, 0, w, h);
  const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0a1c4a'); f.addColorStop(1, '#02040c'); g.fillStyle = f; g.globalAlpha = .75; g.fillRect(330, 0, 1400, h); g.globalAlpha = 1;
  g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = '#ff4326'; letra(g, 190, 600); g.fillText('N', 300, 196); letra(g, 52, 600); g.fillText('M', 398, 196);
  const x = k => 540 + (k - 1) * 108; g.strokeStyle = '#7e93c8'; g.lineWidth = 5; g.beginPath(); g.moveTo(x(1), 96); g.lineTo(x(7.5), 96); g.stroke(); g.strokeStyle = '#ff4326'; g.beginPath(); g.moveTo(x(7.5), 96); g.lineTo(x(9), 96); g.stroke();
  letra(g, 62, 500); for (let k = 1; k <= 9; k += .5) { const e = k % 1 === 0, r = k > 7.4; g.fillStyle = r ? '#ff4326' : '#c9d6f5'; g.fillRect(x(k) - 2.5, 96, 5, e ? 26 : 14); if (e) g.fillText(k, x(k), 190); }
  g.textAlign = 'right'; letra(g, 170, 600); g.fillText('0', 1700, 184); g.textAlign = 'left'; letra(g, 46, 500); g.fillStyle = '#9fb2e0'; g.fillText('km/h', 1716, 184);
});

// Pantalla central, en vertical: telemetría de pista y clima
const central = () => lienzo(768, 1136, (g, w, h) => {
  const f = g.createLinearGradient(0, 0, w * .4, h); f.addColorStop(0, '#081a3c'); f.addColorStop(.55, '#04102a'); f.addColorStop(1, '#020714'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.textBaseline = 'alphabetic'; g.fillStyle = '#cfe0ff'; letra(g, 34, 500); g.fillText('18:42', 48, 70); g.textAlign = 'right'; g.fillText('24 °C', w - 48, 70); g.textAlign = 'left';
  g.strokeStyle = '#24498a'; g.lineWidth = 2; g.beginPath(); g.moveTo(48, 98); g.lineTo(w - 48, 98); g.stroke();
  g.fillStyle = '#fff'; letra(g, 50, 600); g.fillText('Telemetría de pista', 48, 176);
  // trazado del circuito
  const p = [[.2, .82], [.12, .55], [.2, .3], [.38, .2], [.5, .34], [.62, .42], [.74, .22], [.9, .3], [.93, .55], [.8, .68], [.66, .62], [.55, .74], [.42, .9]], X = q => 60 + q[0] * (w - 120), Y = q => 215 + q[1] * 430;
  const curva = () => { g.beginPath(); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = (X(a) + X(b)) / 2, y = (Y(a) + Y(b)) / 2; i ? g.quadraticCurveTo(X(a), Y(a), x, y) : g.moveTo(x, y); } g.quadraticCurveTo(X(p[0]), Y(p[0]), (X(p[0]) + X(p[1])) / 2, (Y(p[0]) + Y(p[1])) / 2); };
  g.lineJoin = 'round'; g.strokeStyle = '#12336e'; g.lineWidth = 34; curva(); g.stroke(); g.strokeStyle = '#4b9bff'; g.lineWidth = 9; curva(); g.stroke();
  g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc((X(p[1]) + X(p[2])) / 2, (Y(p[1]) + Y(p[2])) / 2, 17, 0, 7); g.fill();
  const dato = (x, y, n, v, c = '#fff') => { g.fillStyle = '#7fa3df'; letra(g, 32, 500); g.fillText(n, x, y); g.fillStyle = c; letra(g, 74, 600); g.fillText(v, x, y + 76); };
  dato(48, 736, 'Vuelta', '1:47.3'); dato(420, 736, 'Mejor', '1:46.8', '#ff9a4a');
  g.fillStyle = '#0a1f47'; g.fillRect(0, h - 210, w, 210); g.fillStyle = '#fff'; letra(g, 92, 500); g.fillText('20°', 48, h - 76); g.textAlign = 'right'; g.fillText('20°', w - 48, h - 76); g.textAlign = 'center'; letra(g, 40, 600); g.fillStyle = '#9cc2ff'; g.fillText('AUTO', w / 2, h - 116);
  for (let i = 0; i < 7; i++) { g.fillStyle = i < 3 ? '#4b9bff' : '#1b3b74'; g.fillRect(w / 2 - 105 + i * 31, h - 84, 22, 14); }
});

// Esquinas en metros, medidas en la malla y vistas desde el volante: arriba izquierda, arriba derecha, abajo izquierda y abajo derecha
export function creaPantallas(brillo, aguja) {
  const grupo = new THREE.Group();
  // la aguja del tablero se dibuja aparte porque sigue al motor
  const cuenta = `{ vec2 q = vec2(vEmissiveMapUv.x * 2048., (1. - vEmissiveMapUv.y) * 256.); float x = 540. + (uAguja - 1.) * 108., y = clamp((q.y - 60.) / 154., 0., 1.), en = step(60., q.y) * step(q.y, 214.);
    totalEmissiveRadiance += step(540., q.x) * step(q.x, x) * step(56., q.y) * step(q.y, 90.) * mix(vec3(.18, .42, 1.), vec3(1., .07, .02), step(1242., q.x)) * uBrillo;
    totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(uBrillo), en * (1. - smoothstep(-1.5, 1.5, abs(q.x - x) - mix(9., 3., y)))); }`;
  for (const [t, a, b, c, d, extra = ''] of [
    [tablero(), [.426, .803, .649], [.216, .803, .651], [.397, .777, .652], [.244, .777, .653], cuenta],
    [central(), [.014, .690, .616], [-.100, .691, .590], [.025, .518, .560], [-.089, .520, .535]],
  ]) {
    const g = new THREE.BufferGeometry(), N = 8, P = [], W = [], I = [], mez = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k), ancho = q => Math.hypot(...q[0].map((v, i) => v - q[1][i]));
    const wa = ancho([a, b]), wc = ancho([c, d]); // el tablero es más angosto abajo: la imagen se recorta, no se encoge
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const v = j / N, u = i / N, w = (wa + (wc - wa) * v) / Math.max(wa, wc); P.push(...mez(mez(a, b, u), mez(c, d, u), v)); W.push(.5 + (u - .5) * w, 1 - v); if (i < N && j < N) { const k = j * (N + 1) + i; I.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); g.computeVertexNormals();
    const n = g.attributes.normal, s = n.getZ(0) > 0 ? -1 : 1; for (let i = 0; i < n.count; i++) { n.setXYZ(i, n.getX(i) * s, n.getY(i) * s, n.getZ(i) * s); g.attributes.position.setXYZ(i, P[i * 3] + n.getX(i) * .0012, P[i * 3 + 1] + n.getY(i) * .0012, P[i * 3 + 2] + n.getZ(i) * .0012); }
    const m = prepara(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x020203, roughness: .1, metalness: 0, emissive: 0xffffff, emissiveMap: t, envMapIntensity: .55 }), { emision: 'totalEmissiveRadiance *= uBrillo;' + extra, cabeza: 'uniform float uBrillo, uAguja;', uniforms: { uBrillo: brillo, uAguja: aguja } });
    grupo.add(new THREE.Mesh(g, m));
  }
  return grupo;
}

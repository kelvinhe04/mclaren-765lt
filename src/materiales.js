import * as THREE from 'three';
import { materialCabina } from './cabina.js';

// Valores compartidos por todos los materiales: se cambian aquí una vez por cuadro.
export const U = {
  uNoche: { value: 0 },
  uEnvNoche: { value: null },
  uLuzDia: { value: 1 },
  uLuzNoche: { value: 1 },
  uTiempo: { value: 0 },
  uPuertas: { value: 1 },
  uFaros: { value: 0 },
  uTraseras: { value: 0 },
  uDisco: { value: 0 },
  uEscape: { value: 0 },
  uLlama: { value: 0 },
};

// El entorno del circuito y el del estudio nocturno conviven: cada material mezcla los dos.
const CHUNK = 'envmap_physical_pars_fragment', LEE = `
#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
  #ifdef MEZCLA_ENV
    uniform samplerCube uEnvNoche; uniform float uNoche, uLuzDia, uLuzNoche;
    vec4 leeEnv(vec3 d, float lod) {
      vec4 c = vec4(0.);
      if (uNoche < .999) c += textureLod(envMap, envMapRotation * d, lod) * uLuzDia * (1. - uNoche);
      if (uNoche > .001) c += textureLod(uEnvNoche, d, lod) * uLuzNoche * uNoche;
      return c;
    }
  #else
    vec4 leeEnv(vec3 d, float lod) { return textureLod(envMap, envMapRotation * d, lod); }
  #endif
#endif
`;
THREE.ShaderChunk[CHUNK] = LEE + THREE.ShaderChunk[CHUNK].replace(/textureLod\( envMap, envMapRotation \* (\w+), /g, 'leeEnv($1, ');

// La única luz puntual es la del fuego del escape y no lleva mapa de sombras: el propio carro la tapa hacia adelante
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('pointLight.distance, pointLight.decay );', 'pointLight.distance, pointLight.decay ) * smoothstep( 1.5, .75, - dot( viewMatrix[ 2 ].xyz, lVector ) );');
// Con el fuego o los faros apagados, su luz ni se calcula
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/(get(?:Point|Spot)LightInfo\([\s\S]*?)RE_Direct\(/g, '$1if ( directLight.visible ) RE_Direct(');

// Prepara un material para mezclar entornos y, si hace falta, le añade código propio.
// Los cuatro módulos LED del faro, medidos en la malla: metros, lado +x (el otro es su reflejo)
export const MODULOS = [[.722, .588, 1.700], [.752, .596, 1.678], [.790, .606, 1.660], [.834, .612, 1.645]];

const preparaBase = prepara;
export function prepara(m, { cabeza = '', color = '', emision = '', rugosidad = '', metal = '', normal = '', luces = '', final = '', uniforms = {}, posicion = false, tapado = 0, sombra = false, minimo = 0 } = {}) {
  if (tapado) posicion = true; // zonas bajas: el propio carro les tapa el cielo
  const tapa = `reflectedLight.indirectSpecular *= mix(${(1 - tapado).toFixed(2)}, 1., smoothstep(.12, .62, vMundo.y));`;
  // La sombra de contacto viene calculada en cada vértice: tapa la luz del entorno y, según el brillo, también los reflejos
  const contacto = `{ float s = max(mix(${minimo.toFixed(2)}, 1., vSombra), gLibre), nv = saturate(dot(normal, geometryViewDir)), r = saturate(pow(nv + s, exp2(-16. * material.roughness - 1.)) - 1. + s);
    reflectedLight.indirectDiffuse *= s; reflectedLight.indirectSpecular *= r;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= saturate(pow(nv + s, .35) - 1. + s);
    #endif
  }\n`;
  m.defines = { ...m.defines, MEZCLA_ENV: '' };
  m.onBeforeCompile = s => {
    let arriba = cabeza; Object.assign(s.uniforms, U, uniforms);
    if (posicion) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vLocal; varying vec3 vNLocal;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLocal = transformed; vNLocal = normal; vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;');
      arriba = 'varying vec3 vMundo; varying vec3 vLocal; varying vec3 vNLocal;\n' + arriba;
    }
    if (sombra) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _sombra; uniform float uPuertas; varying float vSombra;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSombra = mix(_sombra.x, _sombra.y, uPuertas);');
      arriba = 'varying float vSombra; float gLibre = 0.;\n' + arriba; // gLibre: 1 en los espejos, que no se oscurecen
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + arriba)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + metal)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + luces)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rugosidad)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (sombra ? contacto : '') + (tapado ? tapa : '') + final)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emision);
  };
  const clave = [cabeza, color, emision, rugosidad, metal, normal, luces, final, posicion, tapado, sombra, minimo].join('|');
  m.customProgramCacheKey = () => clave;
  return m;
}

const RUIDO = `
float azar(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 azar3(vec3 p) { return vec3(azar(p), azar(p + 19.7), azar(p + 47.3)); }`;

// Las letras de atrás, recortadas de la textura de la insignia: una plantilla con bordes suaves que se lee también de lejos
function letrero(img) {
  const w = 512, h = 92, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, -294); const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) { const x = i % w, y = Math.floor(i / w), r = d.data[i * 4], ajeno = r > 45 || y < 4 || x < 370 && y > 58 || x < 445 && y > 78; d.data[i * 4] = ajeno ? 0 : Math.min(255, Math.max(0, (r - 26) / 7 * 255)); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

// Pinturas: el color de frente y el que asoma en los bordes, como en una perlada real.
export const PINTURAS = {
  turquesa: { nombre: 'Turquesa', frente: '#0d7f7c', borde: '#075a78', brillo: '#7fe0c4' },
  papaya: { nombre: 'Papaya', frente: '#e04a00', borde: '#b01c00', brillo: '#ffb05e' },
  amarillo: { nombre: 'Amarillo', frente: '#e6a400', borde: '#c46a00', brillo: '#fff0a0' },
  rojo: { nombre: 'Rojo', frente: '#9c0610', borde: '#3d0210', brillo: '#ff8a70' },
  azul: { nombre: 'Azul', frente: '#0a2fae', borde: '#2a0f86', brillo: '#7fb6ff' },
  verde: { nombre: 'Verde', frente: '#0b3a26', borde: '#041f2a', brillo: '#7fd09a' },
  plata: { nombre: 'Plata', frente: '#9aa3a8', borde: '#5b6a76', brillo: '#ffffff' },
  grafito: { nombre: 'Grafito', frente: '#1c2124', borde: '#0c1014', brillo: '#9fb0ba' },
};
export const RINES = { negro: { nombre: 'Negro', c: '#101214', m: .5 }, plata: { nombre: 'Plata', c: '#a9adb0', m: 1 }, bronce: { nombre: 'Bronce', c: '#7a5630', m: 1 } };
export const PINZAS = { negro: { nombre: 'Negras', c: '#0b0c0d' }, naranja: { nombre: 'Naranja', c: '#e24a00' }, amarillo: { nombre: 'Amarillas', c: '#e8b000' }, rojo: { nombre: 'Rojas', c: '#a80a10' } };

export const pintura = {
  uFrente: { value: new THREE.Color(PINTURAS.turquesa.frente) },
  uBorde: { value: new THREE.Color(PINTURAS.turquesa.borde) },
  uBrillo: { value: new THREE.Color(PINTURAS.turquesa.brillo) },
};

// Sarga 2x2: cada mechón es un cilindro acostado, en una dirección o en la otra, y por eso unos brillan y otros no
function tejidoCarbono() {
  const n = 256, k = 32, lienzo = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, a = lienzo(), b = lienzo(), ga = a.getContext('2d'), gb = b.getContext('2d'), A = ga.createImageData(n, n), B = gb.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const arriba = (((Math.floor(x / k) + Math.floor(y / k)) % 4) + 4) % 4 < 2, t = ((arriba ? x : y) % k + .5) / k * 2 - 1, hebra = Math.sin((arriba ? x : y) * 2.1) * .5 + (Math.random() - .5) * .8, v = 205 - Math.abs(t) ** 5 * 120 + hebra * 16, o = (y * n + x) * 4, s = t * .42 + hebra * .05;
    A.data[o] = A.data[o + 1] = A.data[o + 2] = v; A.data[o + 3] = B.data[o + 3] = 255;
    B.data[o] = 128 + (arriba ? s : 0) * 127; B.data[o + 1] = 128 + (arriba ? 0 : s) * 127; B.data[o + 2] = 255 * Math.sqrt(1 - s * s);
  }
  ga.putImageData(A, 0, 0); gb.putImageData(B, 0, 0);
  return [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; return t; });
}

export function creaMateriales(originales) {
  const prepara = (m, op = {}) => preparaBase(m, { sombra: true, ...op }); // todas las piezas del carro traen su sombra de contacto
  const M = {}, o = n => originales[n] ?? {}, fibra = tejidoCarbono();
  const fis = p => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...p }), est = p => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p });

  M.pintura = prepara(fis({ color: 0xffffff, metalness: .55, roughness: .34, clearcoat: .85, clearcoatRoughness: .03, envMapIntensity: .95 }), {
    posicion: true, uniforms: pintura,
    cabeza: `uniform vec3 uFrente, uBorde, uBrillo; uniform float uPuertas; float gDentro;${RUIDO}`,
    color: `float mira = saturate(dot(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), normalize(vViewPosition)));
      diffuseColor.rgb = mix(uBorde, uFrente, smoothstep(.12, .78, mira));
      diffuseColor.rgb = mix(diffuseColor.rgb, uBrillo, .22 * pow(mira, 6.));
      // con la puerta cerrada, el marco que asoma por el parabrisas va forrado de negro
      gDentro = (1. - uPuertas) * step(abs(vMundo.x), .67) * step(.8, vMundo.y) * step(abs(vMundo.z - .2), .7) * smoothstep(.05, .3, -vNLocal.x * sign(vMundo.x)); diffuseColor.rgb *= 1. - gDentro * .97;`,
    final: 'reflectedLight.indirectSpecular *= 1. - gDentro; reflectedLight.directSpecular *= 1. - gDentro; clearcoatSpecularIndirect *= 1. - gDentro; clearcoatSpecularDirect *= 1. - gDentro;',
    // escamas metálicas de medio milímetro: de cerca chispean y de lejos se funden en un brillo liso
    normal: `{ vec3 q = vLocal * 2100.; float k = smoothstep(1.1, .3, length(fwidth(q))); if (k > 0.) { vec3 h = azar3(floor(q)) - .5; normal = normalize(normal + h * .13 * k); } }`,
  });

  // veces: cuántas repeticiones extra necesita cada pieza para que el mechón mida unos dos milímetros, como el de verdad
  const carbono = (r, cc, veces) => { const [map, normalMap] = fibra.map(t => { const c = t.clone(); c.repeat.setScalar(veces); return c; }); return prepara(fis({ color: 0xffffff, metalness: 0, roughness: r, clearcoat: cc, clearcoatRoughness: .09, specularIntensity: .6, map, normalMap, normalScale: new THREE.Vector2(.55, .55) }), {
    tapado: .35, color: 'diffuseColor.rgb *= .030;',
    // el hueco del faro queda hundido en el morro: ahí no llegan los reflejos del entorno
    final: `{ vec3 q = vec3(abs(vLocal.x), vLocal.yz); float hueco = smoothstep(.40, .43, q.y) * smoothstep(.68, .65, q.y) * smoothstep(1.50, 1.56, q.z) * smoothstep(.30, .36, q.x) * smoothstep(.95, .92, q.x);
      clearcoatSpecularIndirect *= 1. - .85 * hueco; reflectedLight.indirectSpecular *= 1. - .6 * hueco; }`,
  }); };
  M.carbono = carbono(.40, .75, 2);
  M.carbonoMate = carbono(.46, .22, 1.5);
  // Los cristales de los tres espejos son parte de esta pieza: se reconocen por su sitio (metros) y porque miran hacia atrás
  M.negro = prepara(est({ color: 0x0b0c0d, roughness: .42, metalness: 0 }), { tapado: .4,
    color: `{ vec3 q = vec3(abs(vLocal.x), vLocal.yz); bool centro = q.x < .108 && q.y > .995 && q.y < 1.055 && q.z > .345 && q.z < .424, lado = q.x > .095 && q.x < .272 && q.y > -.034 && q.y < .082 && q.z > -.42 && q.z < -.337;
      if (vNLocal.z < -.6 && (centro || lado)) { gLibre = 1.; diffuseColor.rgb = vec3(.8, .82, .84); } }`,
    rugosidad: 'if (gLibre > 0.) roughnessFactor = .03;', metal: 'metalnessFactor = max(metalnessFactor, gLibre);' });
  M.base = prepara(est({ color: 0x08090a, roughness: .8, metalness: 0 }), { tapado: .4 });
  // Rejillas: el agujero no refleja nada, así se ve hondo y no pintado
  const rejilla = (k, { color = 0x5c5e60, r = .42, m = 0, corte = [.004, .011] } = {}) => { const { map, normalMap } = o('rejilla' + k); if (map) map.anisotropy = 16; if (normalMap) normalMap.anisotropy = 16; return prepara(est({ color, roughness: r, metalness: m, map, normalMap }), {
    cabeza: 'float gBarra;', color: `gBarra = smoothstep(${corte[0].toFixed(4)}, ${corte[1].toFixed(4)}, sampledDiffuseColor.g); diffuseColor.rgb *= gBarra;`,
    final: 'reflectedLight.directSpecular *= gBarra; reflectedLight.indirectSpecular *= gBarra;' }); };
  M.rejilla1 = rejilla(1); M.rejilla2 = rejilla(2, { color: 0x1c1d1e, r: .55, corte: [.02, .06] }); M.rejilla3 = rejilla(3, { corte: [.02, .08] }); M.rejilla4 = rejilla(4, { color: 0x141516, r: .75, corte: [.05, .2] }); M.rejilla5 = rejilla(5, { corte: [.015, .05] });
  M.interior = materialCabina(o('interior'));
  M.rejilla6 = materialCabina(o('rejilla6'), true);
  M.cinturon = prepara(est({ color: 0x1a1c1e, roughness: .8 }));
  M.tinte = prepara(est({ color: 0x050607, roughness: .3, normalMap: o('tinte').normalMap }));
  // El letrero de la marca viene sobre un rectángulo: se recorta y quedan solo las letras, en cromo oscuro
  M.insignia = prepara(est({ color: 0xffffff, roughness: .4, metalness: .3, map: o('insignia').map, normalMap: o('insignia').normalMap, alphaToCoverage: true }), {
    cabeza: 'float gCromo; bool gAtras; uniform sampler2D uLetras;', uniforms: { uLetras: { value: letrero(o('insignia').map.image) } }, color: `gCromo = step(.56, vMapUv.y) * step(sampledDiffuseColor.r, .03); if (gCromo > 0. && sampledDiffuseColor.r < .0123) discard;
      gAtras = vMapUv.y > .3 && vMapUv.y < .485; if (gAtras) { diffuseColor.a = texture2D(uLetras, vec2(vMapUv.x, (vMapUv.y - .304) / .179)).r; if (diffuseColor.a < .02) discard; gCromo = 1.; }
      if (gCromo > 0.) diffuseColor.rgb = vec3(.09, .092, .096);`,
    rugosidad: 'if (gCromo > 0.) roughnessFactor = .24;', metal: 'if (gCromo > 0.) metalnessFactor = 1.;', normal: 'if (gAtras) normal = nonPerturbedNormal;' });
  M.placa = prepara(est({ color: 0xffffff, roughness: .55, map: o('placa').map }));
  M.faros = prepara(est({ color: 0xffffff, roughness: .22, metalness: .1, map: o('faros').map }), {
    posicion: true, cabeza: 'uniform float uFaros, uTraseras;',
    emision: `{ vec3 t = diffuseColor.rgb; float l = smoothstep(.12, .9, max(t.r, max(t.g, t.b)));
      // delante brillan los módulos LED de arriba y la tira de abajo, que ocupa el borde de la textura
      float led = step(.965, vMapUv.y) * .9; vec3 q = vec3(abs(vLocal.x), vLocal.yz); ${MODULOS.map(m => `led = max(led, smoothstep(.026, .006, distance(q, vec3(${m.map(v => v.toFixed(3))}))) * 1.4);`).join(' ')}
      totalEmissiveRadiance += vMundo.z > 0. ? vec3(1., .965, .91) * (l + led) * uFaros : vec3(1., .035, .015) * (l + .02) * uTraseras; }`,
  });
  const vidrio = (c, op) => prepara(fis({ color: c, roughness: .02, metalness: 0, transparent: true, opacity: op, depthWrite: false, envMapIntensity: 1.3, specularIntensity: 1 }), {
    sombra: false, // sus bordes van dentro del sello: esa sombra se estiraría por toda la ventana
    color: `float fr = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.); diffuseColor.a = mix(diffuseColor.a, .92, fr);`,
  });
  M.vidrio = vidrio(0x0a0d0e, .42);
  M.vidrioDentro = vidrio(0x0a0d0e, .12);
  // En el metal pulido la sombra baja menos: casi todo lo que se ve es reflejo
  M.escape = prepara(est({ color: 0x8f8a86, roughness: .3, metalness: 1 }), {
    minimo: .85, posicion: true, cabeza: `uniform float uEscape, uLlama;
      // qué tan adentro del tubo está el punto (0 en la boca, 1 al fondo) y si es la pared interior
      vec2 tubo(vec3 p) { float z = p.z + 2.205; return vec2(clamp(z / .16, 0., 1.), 1. - smoothstep(.0355, .0385, length(vec2(abs(abs(p.x) - .0963) - .0479, p.y - .763 + .38 * z)))); }`,
    color: `{ float k = smoothstep(-2.24, -2.06, vLocal.z); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.55, .32, .12), vec3(.12, .2, .5), smoothstep(.35, .9, k)), .55 * k); }`,
    // el calor viene del fondo: rojo oscuro cerca de la boca, naranja adentro; por fuera el titanio apenas se enciende
    emision: `{ vec2 h = tubo(vLocal); float c = uEscape * mix(.3, 1., smoothstep(0., .95, h.x));
      totalEmissiveRadiance += h.y * (vec3(1.1, .13 * c, .008) * c * c * c + vec3(1.5, .62, .16) * uLlama * mix(.35, 1., h.x)) + (1. - h.y) * vec3(.35, .02, 0.) * c * c * c * h.x; }`,
  });
  M.rin = prepara(fis({ color: RINES.negro.c, roughness: .34, metalness: RINES.negro.m, clearcoat: .6, clearcoatRoughness: .1 }), { minimo: .55 });
  M.llanta = prepara(est({ color: 0xffffff, roughness: .86, metalness: 0, map: o('rueda').map, normalMap: o('rueda').normalMap }), { color: 'diffuseColor.rgb = diffuseColor.rgb * .55 + .004;' });
  M.disco = prepara(est({ color: 0xffffff, roughness: .42, metalness: .25, map: o('rueda').map }), {
    minimo: .3, posicion: true, cabeza: 'uniform float uDisco;',
    color: 'diffuseColor.rgb = diffuseColor.rgb * 4.2 + .015;',
    emision: `{ float r = length(vLocal.yz); totalEmissiveRadiance += vec3(1., .075, .006) * uDisco * mix(.25, 1., smoothstep(.09, .18, r)) * smoothstep(.215, .2, r) * (.5 + diffuseColor.g * 1.4) * 1.05; }`,
  });
  M.tornillo = prepara(est({ color: 0x9a8f86, roughness: .28, metalness: 1 }), { posicion: true, color: 'if (length(vLocal.yz) < .032) diffuseColor.rgb = vec3(.012);' }); // la tapa del centro es negra
  M.logo = prepara(est({ color: 0x17181a, roughness: .3, metalness: .4 }));
  M.pinza = prepara(fis({ color: PINZAS.negro.c, roughness: .35, metalness: .1, clearcoat: .8 }));
  return M;
}

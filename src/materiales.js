import * as THREE from 'three';

// Valores compartidos por todos los materiales: se cambian aquí una vez por cuadro.
export const U = {
  uNoche: { value: 0 },
  uEnvNoche: { value: null },
  uLuzDia: { value: 1 },
  uLuzNoche: { value: 1 },
  uTiempo: { value: 0 },
  uFaros: { value: 0 },
  uTraseras: { value: 0 },
  uDisco: { value: 0 },
  uEscape: { value: 0 },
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

// Prepara un material para mezclar entornos y, si hace falta, le añade código propio.
// Los cuatro módulos LED del faro, medidos en la malla: metros, lado +x (el otro es su reflejo)
export const MODULOS = [[.722, .588, 1.700], [.752, .596, 1.678], [.790, .606, 1.660], [.834, .612, 1.645]];

export function prepara(m, { cabeza = '', color = '', emision = '', rugosidad = '', normal = '', uniforms = {}, posicion = false, tapado = 0 } = {}) {
  if (tapado) posicion = true; // zonas bajas: el propio carro les tapa el cielo
  const tapa = `reflectedLight.indirectSpecular *= mix(${(1 - tapado).toFixed(2)}, 1., smoothstep(.12, .62, vMundo.y));`;
  m.defines = { ...m.defines, MEZCLA_ENV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    if (posicion) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vLocal;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLocal = transformed; vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;');
      cabeza = 'varying vec3 vMundo; varying vec3 vLocal;\n' + cabeza.replace(/^varying vec3 vMundo; varying vec3 vLocal;\n/, '');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + cabeza)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rugosidad)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (tapado ? tapa : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emision);
  };
  const clave = [cabeza, color, emision, rugosidad, normal, posicion, tapado].join('|');
  m.customProgramCacheKey = () => clave;
  return m;
}

const RUIDO = `
float azar(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 azar3(vec3 p) { return vec3(azar(p), azar(p + 19.7), azar(p + 47.3)); }`;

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

function tejidoCarbono() {
  const n = 128, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = n;
  const img = g.createImageData(n, n), k = 16;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / k), j = Math.floor(y / k), arriba = ((i + j) % 4 + 4) % 4 < 2; // sarga 2x2
    const u = (arriba ? (y % k) : (x % k)) / k, h = arriba ? 1 : 0;
    const v = 95 + h * 70 + Math.sin(u * Math.PI) * 60 + (Math.random() - .5) * 26, o = (y * n + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function creaMateriales(originales) {
  const M = {}, o = n => originales[n] ?? {}, tejido = tejidoCarbono();
  const fis = p => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...p }), est = p => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p });

  M.pintura = prepara(fis({ color: 0xffffff, metalness: .55, roughness: .34, clearcoat: .85, clearcoatRoughness: .03, envMapIntensity: .95 }), {
    posicion: true, uniforms: pintura,
    cabeza: `uniform vec3 uFrente, uBorde, uBrillo;${RUIDO}`,
    color: `float mira = saturate(dot(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), normalize(vViewPosition)));
      diffuseColor.rgb = mix(uBorde, uFrente, smoothstep(.12, .78, mira));
      diffuseColor.rgb = mix(diffuseColor.rgb, uBrillo, .22 * pow(mira, 6.));`,
    normal: `{ vec3 celda = floor(vLocal * 900.); float lejos = smoothstep(9., 2., length(vViewPosition));
      vec3 h = azar3(celda) - .5; normal = normalize(normal + h * .16 * lejos); }`,
  });

  const carbono = (r, cc) => prepara(fis({ color: 0x8b9094, metalness: .35, roughness: r, clearcoat: cc, clearcoatRoughness: .12, specularIntensity: .5, envMapIntensity: .7, map: tejido }), {
    tapado: .8, color: 'diffuseColor.rgb *= .16;', rugosidad: 'roughnessFactor *= mix(1.25, .7, sampledDiffuseColor.r);',
  });
  M.carbono = carbono(.42, .6);
  M.carbonoMate = carbono(.5, .3);
  M.negro = prepara(est({ color: 0x0b0c0d, roughness: .5, metalness: .1, envMapIntensity: .8 }), { tapado: .75 });
  M.base = prepara(est({ color: 0x08090a, roughness: .75, metalness: .2, envMapIntensity: .6 }), { tapado: .7 });
  M.rejilla = prepara(est({ color: 0x9a9da0, roughness: .5, metalness: .5, map: o('rejilla').map, normalMap: o('rejilla').normalMap }));
  M.interior = prepara(est({ color: 0xffffff, roughness: .74, metalness: .05, envMapIntensity: .55, map: o('interior').map, normalMap: o('interior').normalMap }));
  M.cinturon = prepara(est({ color: 0x1a1c1e, roughness: .8 }));
  M.tinte = prepara(est({ color: 0x050607, roughness: .3, normalMap: o('tinte').normalMap }));
  M.insignia = prepara(est({ color: 0xffffff, roughness: .4, metalness: .3, map: o('insignia').map, normalMap: o('insignia').normalMap }));
  M.placa = prepara(est({ color: 0xffffff, roughness: .55, map: o('placa').map }));
  M.faros = prepara(est({ color: 0xffffff, roughness: .22, metalness: .1, map: o('faros').map }), {
    posicion: true, cabeza: 'uniform float uFaros, uTraseras;',
    emision: `{ vec3 t = diffuseColor.rgb; float l = smoothstep(.12, .9, max(t.r, max(t.g, t.b)));
      // delante brillan los módulos LED de arriba y la tira de abajo, que ocupa el borde de la textura
      float led = step(.965, vMapUv.y) * .9; vec3 q = vec3(abs(vLocal.x), vLocal.yz); ${MODULOS.map(m => `led = max(led, smoothstep(.026, .006, distance(q, vec3(${m.map(v => v.toFixed(3))}))) * 1.4);`).join(' ')}
      totalEmissiveRadiance += vMundo.z > 0. ? vec3(1., .965, .91) * (l + led) * uFaros : vec3(1., .035, .015) * (l + .02) * uTraseras; }`,
  });
  const vidrio = (c, op) => prepara(fis({ color: c, roughness: .02, metalness: 0, transparent: true, opacity: op, depthWrite: false, envMapIntensity: 1.3, specularIntensity: 1 }), {
    color: `float fr = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.); diffuseColor.a = mix(diffuseColor.a, .92, fr);`,
  });
  M.vidrio = vidrio(0x0a0d0e, .42);
  M.vidrioDentro = vidrio(0x0a0d0e, .12);
  M.escape = prepara(est({ color: 0x8f8a86, roughness: .3, metalness: 1 }), {
    posicion: true, cabeza: 'uniform float uEscape;',
    color: `{ float k = smoothstep(-2.24, -2.06, vMundo.z); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.55, .32, .12), vec3(.12, .2, .5), smoothstep(.35, .9, k)), .55 * k * (1. - uEscape * .5)); }`,
    emision: 'totalEmissiveRadiance += vec3(1., .16, .02) * uEscape * smoothstep(-2.23, -2.02, vMundo.z) * 1.1;',
  });
  M.rin = prepara(fis({ color: RINES.negro.c, roughness: .34, metalness: RINES.negro.m, clearcoat: .6, clearcoatRoughness: .1 }));
  M.llanta = prepara(est({ color: 0xffffff, roughness: .86, metalness: 0, map: o('rueda').map, normalMap: o('rueda').normalMap }), { color: 'diffuseColor.rgb = diffuseColor.rgb * .55 + .004;' });
  M.disco = prepara(est({ color: 0xffffff, roughness: .5, metalness: .55, map: o('rueda').map }), {
    posicion: true, cabeza: 'uniform float uDisco;',
    color: 'diffuseColor.rgb = diffuseColor.rgb * 1.6 + .01;',
    emision: `{ float r = length(vLocal.yz); totalEmissiveRadiance += vec3(1., .075, .006) * uDisco * mix(.25, 1., smoothstep(.09, .18, r)) * smoothstep(.215, .2, r) * (.5 + diffuseColor.g * 1.4) * 1.05; }`,
  });
  M.tornillo = prepara(est({ color: 0x9a8f86, roughness: .28, metalness: 1 }));
  M.logo = prepara(est({ color: 0xffffff, roughness: .5, map: o('rueda').map }));
  M.pinza = prepara(fis({ color: PINZAS.negro.c, roughness: .35, metalness: .1, clearcoat: .8 }));
  return M;
}

import * as THREE from 'three';
import { MODULOS, U } from './materiales.js';

// Abajo del faro, la tira larga de luz diurna; arriba, los módulos LED. Medidas en la malla, en metros y para el lado +x.
const TIRA = [[.625, .474, 1.985], [.845, .506, 1.755]], CENTRO = [.785, .600, 1.665];

// Resplandor: cada luz es un segmento de cara a la cámara. radio: hasta dónde llega; tipo: 0 foco, 1 tira, 2 halo de todo el faro
export function creaFaros() {
  const pos = [], fin = [], esq = [], dato = [], idx = [];
  const luz = (lado, a, b, radio, tipo) => {
    const n = pos.length / 3; for (const [x, y] of [[0, -1], [1, -1], [0, 1], [1, 1]]) { pos.push(a[0] * lado, a[1], a[2]); fin.push(b[0] * lado, b[1], b[2]); esq.push(x, y); dato.push(radio, tipo, lado); }
    idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  };
  for (const s of [1, -1]) { for (const m of MODULOS) luz(s, m, m, .06, 0); luz(s, ...TIRA, .06, 1); luz(s, CENTRO, CENTRO, .75, 2); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [k, v, n] of [['position', pos, 3], ['fin', fin, 3], ['esq', esq, 2], ['dato', dato, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  const malla = new THREE.Mesh(g, new THREE.ShaderMaterial({
    defines: { ADELANTE: '.03' }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uFaros: U.uFaros },
    vertexShader: `attribute vec3 fin, dato; attribute vec2 esq; varying vec2 p; varying float largo, ve, tipo, defrente;
      void main() {
        vec3 a = (modelViewMatrix * vec4(position, 1.)).xyz, b = (modelViewMatrix * vec4(fin, 1.)).xyz; vec2 d = b.xy - a.xy; largo = length(d); vec2 eje = largo > .001 ? d / largo : vec2(1., 0.); float r = dato.x; tipo = dato.y;
        p = vec2(mix(-r, largo + r, esq.x), esq.y * r); vec3 c = mix(a, b, clamp(p.x / max(largo, .001), 0., 1.)); c.xy = a.xy + eje * p.x + vec2(-eje.y, eje.x) * p.y;
        // el faro alumbra hacia delante y hacia afuera: visto desde atrás o tapado por el morro no deslumbra
        vec3 haz = normalize(vec3(.35 * dato.z, .1, .93)), aCam = normalize(cameraPosition - (modelMatrix * vec4(position, 1.)).xyz); float mira = dot(haz, aCam); ve = smoothstep(.6, .85, mira); defrente = smoothstep(.88, .98, mira);
        // focos y tira: la carrocería que quede delante los tapa; se adelantan un poco para no chocar con el interior del faro. El halo es de la lente y va siempre encima
        gl_Position = projectionMatrix * vec4(c * (1. - ADELANTE / length(c)), 1.); if (tipo > 1.5) gl_Position.z = -gl_Position.w * .999;
      }`,
    fragmentShader: `uniform float uFaros; varying vec2 p; varying float largo, ve, tipo, defrente;
      void main() {
        float d = length(vec2(p.x - clamp(p.x, 0., largo), p.y)), a;
        if (tipo < .5) a = (exp(-d * d / .00012) * 1.6 + exp(-d / .018) * .22) * smoothstep(.06, .025, d);
        else if (tipo < 1.5) a = (exp(-d * d / .00005) * .7 + exp(-d / .014) * .16) * smoothstep(.06, .025, d);
        else a = (exp(-d / .11) * .085 + exp(-abs(p.y) / .005) * exp(-abs(p.x) / .16) * .10 * defrente) * smoothstep(.75, .3, d) * smoothstep(.6, 2.5, uFaros); // de día no hay halo
        gl_FragColor = vec4(vec3(1., .965, .91) * a * ve * uFaros, 1.);
      }`,
  }));
  malla.frustumCulled = false; malla.renderOrder = 7; return malla;
}

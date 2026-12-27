// Prepara el 765LT para la web: pasa a metros, separa puertas, alerón y ruedas por
// las piezas que ya trae la malla, une el resto por material y comprime.
// Uso: node tools/carro.mjs   (necesita modelos/originales/765lt.glb, que no va en el repositorio)
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync, writeFileSync } from 'node:fs';
import { oclusion } from './oclusion.mjs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const src = await io.read('modelos/originales/765lt.glb');
const LARGO = 4.6; // metros

// Nombre corto de cada material original
const MATERIALES = [
  ['Paint_', 'pintura'], ['Carbon1M', 'carbonoMate'], ['Carbon1', 'carbono'], ['Coloured', 'negro'],
  ...[1, 2, 3, 4, 5, 6].map(i => [`Grille${i}`, `rejilla${i}`]), ['Interior', 'interior'], ['Light', 'faros'], ['ManufacturerPlate', 'placa'],
  ['SeatBelt', 'cinturon'], ['SpecularTint', 'tinte'], ['WindowInside', 'vidrioDentro'], ['Window', 'vidrio'],
  ['BadgeA', 'insignia'], ['Base_', 'base'], ['Wheel1A', 'rueda'], ['Calliper', 'pinza'],
];
const corto = n => (MATERIALES.find(([k]) => n.includes(k)) ?? [, n])[1];

// ---------- lectura en coordenadas del mundo ----------
const piezas = [];
let min = [9, 9, 9], max = [-9, -9, -9];
for (const nodo of src.getRoot().listNodes()) {
  const malla = nodo.getMesh();
  if (!malla) continue;
  const M = nodo.getWorldMatrix(), padres = [];
  for (let q = nodo; q; q = q.getParentNode()) padres.push(q.getName());
  for (const p of malla.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0');
    const n = pos.getCount(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), v = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      pos.getElement(i, v);
      for (let r = 0; r < 3; r++) P[i * 3 + r] = M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + M[12 + r];
      nor.getElement(i, v);
      const m = [0, 1, 2].map(r => M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2]), l = Math.hypot(...m) || 1;
      for (let r = 0; r < 3; r++) N[i * 3 + r] = m[r] / l;
      if (uv) { uv.getElement(i, v); U[i * 2] = v[0]; U[i * 2 + 1] = v[1]; }
    }
    for (let i = 0; i < P.length; i++) { const r = i % 3; min[r] = Math.min(min[r], P[i]); max[r] = Math.max(max[r], P[i]); }
    piezas.push({ P, N, U, I: Uint32Array.from(p.getIndices().getArray()), mat: p.getMaterial(), nombre: corto(p.getMaterial().getName()), padres: padres.join('/') });
  }
}
const K = LARGO / (max[2] - min[2]), CZ = (max[2] + min[2]) / 2, Y0 = min[1];
for (const s of piezas) for (let i = 0; i < s.P.length; i += 3) { s.P[i] *= K; s.P[i + 1] = (s.P[i + 1] - Y0) * K; s.P[i + 2] = (s.P[i + 2] - CZ) * K; }

// ---------- islas: triángulos que comparten índice ----------
function islas(s) {
  const n = s.P.length / 3, u = Int32Array.from({ length: n }, (_, i) => i);
  const f = x => { while (u[x] !== x) x = u[x] = u[u[x]]; return x; };
  for (let i = 0; i < s.I.length; i += 3) { const r = f(s.I[i]); u[f(s.I[i + 1])] = r; u[f(s.I[i + 2])] = f(r); }
  const g = new Map();
  for (let i = 0; i < s.I.length; i += 3) {
    const r = f(s.I[i]); let c = g.get(r);
    if (!c) g.set(r, c = { tri: [], a: [9, 9, 9], b: [-9, -9, -9] });
    for (let q = 0; q < 3; q++) { const j = s.I[i + q]; c.tri.push(j); for (let d = 0; d < 3; d++) { const x = s.P[j * 3 + d]; if (x < c.a[d]) c.a[d] = x; if (x > c.b[d]) c.b[d] = x; } }
  }
  return [...g.values()];
}

// ---------- a qué parte va cada isla ----------
// Lado +x = izquierda del carro. La puerta real del 765LT se lleva costado, ventanilla, espejo y medio techo.
const { esPuerta, esAleron } = await import('./partes.mjs');
const partes = new Map(); // "parte|material" -> { P, N, U, I, mat }
function agrega(parte, nombre, s, tri) {
  const k = `${parte}|${nombre}`;
  let d = partes.get(k);
  if (!d) partes.set(k, d = { P: [], N: [], U: [], I: [], mat: s.mat, parte, nombre });
  const mapa = new Map();
  for (const j of tri) {
    let q = mapa.get(j);
    if (q === undefined) { q = d.P.length / 3; mapa.set(j, q); for (let r = 0; r < 3; r++) { d.P.push(s.P[j * 3 + r]); d.N.push(s.N[j * 3 + r]); } d.U.push(s.U[j * 2], s.U[j * 2 + 1]); }
    d.I.push(q);
  }
}

// Zonas del cuerpo, para poder desarmarlo: F frente, T zaga, C centro
function zona({ a, b, n, mat }) {
  const z = (a[2] + b[2]) / 2, x = (a[0] + b[0]) / 2;
  if (mat === 'negro' && Math.abs(x) < .16 && a[1] > .62 && b[1] < .82 && a[2] < -2.05 && (n === 320 || n === 64)) return 'escape';
  if (/interior|cinturon|insignia/.test(mat)) return mat;
  const corte = mat === 'pintura' ? -.5 : -1.15;
  return `${mat}_${z > .95 ? 'F' : z < corte ? 'T' : 'C'}`;
}

const RUEDA = /3DWheel_(Front|Rear)_(L|R)|Combined3DWheel/;
const ruedas = {};
const lado = (x, z) => `rueda${z > 0 ? 'D' : 'T'}${x > 0 ? 'I' : 'D'}`; // D/T delantera o trasera, I/D izquierda o derecha
for (const s of piezas) if (RUEDA.test(s.padres)) {
  let a = [9, 9, 9], b = [-9, -9, -9];
  for (let i = 0; i < s.P.length; i++) { const r = i % 3; a[r] = Math.min(a[r], s.P[i]); b[r] = Math.max(b[r], s.P[i]); }
  s.a = a; s.b = b; s.rueda = lado((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
  const w = ruedas[s.rueda] ??= { a: [9, 9, 9], b: [-9, -9, -9] };
  for (let r = 0; r < 3; r++) { w.a[r] = Math.min(w.a[r], a[r]); w.b[r] = Math.max(w.b[r], b[r]); }
}
for (const w of Object.values(ruedas)) { w.c = [0, 1, 2].map(r => (w.a[r] + w.b[r]) / 2); w.R = (w.b[1] - w.a[1]) / 2; }

for (const s of piezas) {
  if (s.rueda) {
    const w = ruedas[s.rueda], sg = Math.sign(w.c[0]);
    let r = 0, r0 = 9, fuera = -9;
    for (let i = 0; i < s.P.length; i += 3) { const d = Math.hypot(s.P[i + 1] - w.c[1], s.P[i + 2] - w.c[2]); r = Math.max(r, d); r0 = Math.min(r0, d); fuera = Math.max(fuera, (s.P[i] * sg)); }
    const hondo = (sg > 0 ? w.b[0] : -w.a[0]) - fuera; // distancia desde la cara exterior
    let nombre = 'rin';
    const tris = s.I.length / 3;
    if (r / w.R > .9) nombre = 'llanta';
    else if (hondo > .115 && r < .25 && !(r0 > .2)) nombre = 'disco';
    else if (r < .078 && hondo > .045 && hondo < .075 && tris <= 20) nombre = 'tornillo';
    else if (r < .04 || (r > .22 && tris <= 8 && hondo < .02 && s.calco)) nombre = 'logo';
    agrega(s.rueda, nombre, s, s.I);
    continue;
  }
  if (s.nombre === 'pinza') { agrega('cuerpo', 'pinza', s, s.I); continue; }
  for (const c of islas(s)) {
    const sg = c.a[0] + c.b[0] >= 0 ? 1 : -1;
    const caja = sg > 0 ? { a: c.a, b: c.b } : { a: [-c.b[0], c.a[1], c.a[2]], b: [-c.a[0], c.b[1], c.b[2]] };
    const info = { ...caja, n: c.tri.length / 3, mat: s.nombre, izq: sg > 0 };
    const parasol = info.a[0] > .07 && info.b[0] < .28 && info.a[1] > 1.13 && info.a[2] > .03 && info.b[2] < .31; // va fijo al marco del parabrisas
    const parte = !parasol && esPuerta(info) ? (sg > 0 ? 'puertaI' : 'puertaD') : esAleron(info) ? 'aleron' : 'cuerpo';
    agrega(parte, parte === 'cuerpo' ? zona(info) : s.nombre, s, c.tri);
  }
}

// ---------- perfil del carro para las líneas de aire: altura por (x, z) y ancho por (y, z) ----------
const NX = 24, NY = 16, NZ = 120, alto = new Float32Array(NX * NZ), ancho = new Float32Array(NY * NZ);
const cx = x => Math.min(NX - 1, Math.max(0, Math.floor((x + 1.1) / 2.2 * NX))), cy = y => Math.min(NY - 1, Math.max(0, Math.floor(y / 1.25 * NY))), cz = z => Math.min(NZ - 1, Math.max(0, Math.floor((z + 2.4) / 4.8 * NZ)));
for (const d of partes.values()) if (!/^rueda/.test(d.parte)) for (let t = 0; t < d.I.length; t += 3) {
  const v = [0, 1, 2].map(q => d.I[t + q] * 3).map(j => [d.P[j], d.P[j + 1], d.P[j + 2]]);
  for (let a = 0; a <= 8; a++) for (let b = 0; a + b <= 8; b++) {
    const w = [a / 8, b / 8, (8 - a - b) / 8], q = [0, 1, 2].map(r => v[0][r] * w[0] + v[1][r] * w[1] + v[2][r] * w[2]);
    const h = cx(q[0]) * NZ + cz(q[2]), l = cy(q[1]) * NZ + cz(q[2]);
    alto[h] = Math.max(alto[h], q[1]); ancho[l] = Math.max(ancho[l], Math.abs(q[0]));
  }
}
writeFileSync('src/perfil.json', JSON.stringify({ NX, NY, NZ, alto: Array.from(alto, x => Math.round(x * 1000)), ancho: Array.from(ancho, x => Math.round(x * 1000)) }));

// ---------- sombra de contacto ----------
const t0 = Date.now(); await oclusion([...partes.values()]); console.log('sombra de contacto en', ((Date.now() - t0) / 1000).toFixed(1), 's');

// ---------- documento nuevo ----------
const doc = new Document(), buf = doc.createBuffer(), escena = doc.createScene('765LT');
doc.getRoot().getAsset().extras = { autor: 'Ddiaz Design', licencia: 'CC BY-NC-SA 4.0', fuente: 'https://sketchfab.com/3d-models/2022-mclaren-765lt-7c1940823fe94e05b7ced7de8ff9fe48' };
const mats = new Map(), tex = new Map(), nodos = new Map();
const copiaTex = t => { if (!t) return null; if (!tex.has(t)) tex.set(t, doc.createTexture(`t${tex.size}`).setImage(t.getImage()).setMimeType(t.getMimeType())); return tex.get(t); };
const material = (nombre, m) => {
  const k = nombre + '|' + m.getName();
  if (!mats.has(k)) mats.set(k, doc.createMaterial(nombre).setBaseColorFactor(m.getBaseColorFactor()).setBaseColorTexture(copiaTex(m.getBaseColorTexture())).setNormalTexture(copiaTex(m.getNormalTexture()))
    .setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor()).setDoubleSided(true).setAlphaMode(m.getAlphaMode()));
  return mats.get(k);
};
const PIVOTE = { puertaI: [.80, .86, .93], puertaD: [-.80, .86, .93], aleron: [0, .86, -1.95] };
for (const d of partes.values()) {
  const c = PIVOTE[d.parte] ?? ruedas[d.parte]?.c ?? [0, 0, 0];
  if (!nodos.has(d.parte)) { const n = doc.createNode(d.parte).setTranslation(c); escena.addChild(n); nodos.set(d.parte, n); }
  const P = Float32Array.from(d.P, (x, i) => x - c[i % 3]);
  const prim = doc.createPrimitive().setMaterial(material(d.nombre, d.mat))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(d.N)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(d.I)).setBuffer(buf));
  prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(Float32Array.from(d.U)).setBuffer(buf));
  prim.setAttribute('_SOMBRA', doc.createAccessor().setType('VEC2').setArray(d.S).setNormalized(true).setBuffer(buf));
  nodos.get(d.parte).addChild(doc.createNode(`${d.parte}_${d.nombre}`).setMesh(doc.createMesh(d.nombre).addPrimitive(prim)));
}
doc.createExtension(EXTMeshoptCompression).setRequired(true);
await doc.transform(dedup(), weld(), prune({ keepLeaves: false }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 90 }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 13 }));
await io.write('public/765lt.glb', doc);
const cuenta = {}; for (const d of partes.values()) (cuenta[d.parte] ??= []).push(`${d.nombre}:${d.I.length / 3}`);
for (const [k, v] of Object.entries(cuenta)) console.log(k, v.join(' '));
console.log('public/765lt.glb', (statSync('public/765lt.glb').size / 1e6).toFixed(2), 'MB', 'ruedas', Object.entries(ruedas).map(([k, w]) => `${k} ${w.c.map(x => x.toFixed(2))} R${w.R.toFixed(3)}`).join(' | '));

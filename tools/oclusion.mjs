// Sombra de contacto por vértice: cuánta luz del entorno llega a cada punto del carro.
// Lanza rayos contra toda la malla con un árbol de cajas; el resultado (0 a 1) viaja en el modelo.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const RAYOS = 96, HOJA = 4, LEJOS = 1.6;

function arbol(T) { // T: Float32Array, 9 números por triángulo
  const n = T.length / 9, orden = Uint32Array.from({ length: n }, (_, i) => i), cen = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) cen[i * 3 + r] = (T[i * 9 + r] + T[i * 9 + 3 + r] + T[i * 9 + 6 + r]) / 3;
  const caja = [], hijo = [], cuenta = [];
  const nodo = (a, b) => {
    const k = cuenta.length, c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = a; i < b; i++) for (let r = 0; r < 3; r++) {
      const t = orden[i], q = cen[t * 3 + r]; if (q < m[r]) m[r] = q; if (q > m[r + 3]) m[r + 3] = q;
      for (let v = 0; v < 3; v++) { const x = T[t * 9 + v * 3 + r]; if (x < c[r]) c[r] = x; if (x > c[r + 3]) c[r + 3] = x; }
    }
    caja.push(...c); hijo.push(a); cuenta.push(b - a);
    if (b - a <= HOJA) return k;
    const e = [0, 1, 2].sort((x, y) => (m[y + 3] - m[y]) - (m[x + 3] - m[x]))[0];
    const parte = orden.subarray(a, b); parte.sort((x, y) => cen[x * 3 + e] - cen[y * 3 + e]);
    const mitad = (a + b) >> 1; cuenta[k] = 0; nodo(a, mitad); hijo[k] = nodo(mitad, b); return k;
  };
  if (n) nodo(0, n);
  return { T, orden, caja: Float32Array.from(caja), hijo: Uint32Array.from(hijo), cuenta: Uint32Array.from(cuenta) };
}

const pila = new Uint32Array(128);
function choca(A, ox, oy, oz, dx, dy, dz, max) { // distancia al primer choque, o max
  const { T, orden, caja, hijo, cuenta } = A; if (!cuenta.length) return max;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let s = 0, cerca = max; pila[s++] = 0;
  while (s) {
    const k = pila[--s], c = k * 6;
    let a = (caja[c] - ox) * ix, b = (caja[c + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
    a = (caja[c + 1] - oy) * iy; b = (caja[c + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    a = (caja[c + 2] - oz) * iz; b = (caja[c + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t1 < Math.max(t0, 0) || t0 > cerca) continue;
    if (!cuenta[k]) { pila[s++] = hijo[k]; pila[s++] = k + 1; continue; }
    for (let i = hijo[k], f = i + cuenta[k]; i < f; i++) {
      const q = orden[i] * 9, ax = T[q], ay = T[q + 1], az = T[q + 2], ux = T[q + 3] - ax, uy = T[q + 4] - ay, uz = T[q + 5] - az, vx = T[q + 6] - ax, vy = T[q + 7] - ay, vz = T[q + 8] - az;
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-14) continue;
      const inv = 1 / det, wx = ox - ax, wy = oy - ay, wz = oz - az, u = (wx * px + wy * py + wz * pz) * inv; if (u < 0 || u > 1) continue;
      const rx = wy * uz - wz * uy, ry = wz * ux - wx * uz, rz = wx * uy - wy * ux, v = (dx * rx + dy * ry + dz * rz) * inv; if (v < 0 || u + v > 1) continue;
      const t = (vx * rx + vy * ry + vz * rz) * inv; if (t > 1e-4 && t < cerca) cerca = t;
    }
  }
  return cerca;
}

// direcciones repartidas en la semiesfera, más densas hacia la normal
const DIR = Array.from({ length: RAYOS }, (_, i) => { const u = (i + .5) / RAYOS, f = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(f), r * Math.sin(f), Math.sqrt(1 - u)]; });

// luz que llega a un punto, de 0 a 255
function luzEn(A, P, N, i, piso) {
  const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], s = z < 0 ? -1 : 1, a = -1 / (s + z), b = x * y * a; // base ortonormal de Duff
  const ax = 1 + s * x * x * a, ay = s * b, az = -s * x, bx = b, by = s + y * y * a, bz = -y;
  const ox = P[i * 3] + x * .002, oy = P[i * 3 + 1] + y * .002, oz = P[i * 3 + 2] + z * .002; let luz = 0;
  for (const [p, q, r] of DIR) {
    const dx = ax * p + bx * q + x * r, dy = ay * p + by * q + y * r, dz = az * p + bz * q + z * r;
    const t = choca(A, ox, oy, oz, dx, dy, dz, LEJOS);
    if (t < LEJOS) luz += .5 * (1 - Math.exp(-t / .45)); // algo de luz rebota en lo que está lejos
    else if (piso && dy < -.02) { const h = oy / -dy, gx = ox + dx * h, gz = oz + dz * h; luz += Math.abs(gx) < 1 && Math.abs(gz) < 2.25 ? .12 : 1; }
    else luz += 1;
  }
  return Math.round(255 * luz / RAYOS);
}

const comparte = v => { const c = new v.constructor(new SharedArrayBuffer(v.byteLength)); c.set(v); return c; };

if (!isMainThread && workerData?.oclusion) parentPort.on('message', ({ A, P, N, S, k, piso, de, a }) => { for (let i = de; i < a; i++) S[i * 2 + k] = luzEn(A, P, N, i, piso); parentPort.postMessage(0); });

// En la chapa hay puntos tapados por otra pieza (la aleta de carbono) y su negro se estiraría por todo el triángulo:
// toman la luz de sus vecinos a la vista, y el resto de la sombra queda suave.
function alisa({ P, I, S }) {
  const sitio = new Map(), id = Array.from({ length: P.length / 3 }, (_, i) => { const k = [0, 1, 2].map(r => Math.round(P[i * 3 + r] * 2e4)).join(); return sitio.get(k) ?? sitio.set(k, sitio.size).get(k); });
  const n = sitio.size, v = new Float64Array(n), c = new Float64Array(n), junto = Array.from({ length: n }, () => new Set());
  id.forEach((q, i) => { v[q] += S[i * 2 + 1] / 255; c[q]++; }); for (let q = 0; q < n; q++) v[q] /= c[q];
  for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const x = id[I[t + a]], y = id[I[t + b]]; junto[x].add(y); junto[y].add(x); }
  let falta = new Set([...v.keys()].filter(q => v[q] < .45));
  for (let vuelta = 0; falta.size && vuelta < 12; vuelta++) { const listo = []; for (const q of falta) { const L = [...junto[q]].filter(o => !falta.has(o)); if (L.length) listo.push([q, L.reduce((s, o) => s + v[o], 0) / L.length]); } for (const [q, x] of listo) { v[q] = x; falta.delete(q); } }
  id.forEach((q, i) => { S[i * 2 + 1] = Math.round(255 * (.5 + .5 * Math.max(v[q], .45))); });
}

// Cada punto guarda dos valores: con las puertas cerradas y con las puertas abiertas. La página mezcla uno con otro mientras se mueven.
export async function oclusion(partes, { fuera = /vidrio|insignia|logo/ } = {}) {
  const arbolDe = f => { const L = []; for (const d of partes) if (!fuera.test(d.nombre) && f(d)) for (const j of d.I) L.push(d.P[j * 3], d.P[j * 3 + 1], d.P[j * 3 + 2]); return Object.fromEntries(Object.entries(arbol(Float32Array.from(L))).map(([k, v]) => [k, comparte(v)])); };
  const guardado = new Map(), junta = (k, f) => guardado.get(k) ?? guardado.set(k, arbolDe(f)).get(k), tareas = [];
  for (const d of partes) {
    const n = d.P.length / 3, P = comparte(Float32Array.from(d.P)), N = comparte(Float32Array.from(d.N)), S = d.S = comparte(new Uint8Array(n * 2)), rueda = /^rueda/.test(d.parte), puerta = /^puerta/.test(d.parte);
    // la rueda gira y la puerta se va lejos: ahí solo se hacen sombra a sí mismas
    const sola = () => junta(d.parte, q => q.parte === d.parte), casos = rueda ? [sola()] : [junta('todo', () => true), puerta ? sola() : junta('abierto', q => !/^puerta/.test(q.parte))];
    d.fija = rueda; casos.forEach((A, k) => { for (let de = 0; de < n; de += 1500) tareas.push({ A, P, N, S, k, piso: !rueda && !(puerta && k), de, a: Math.min(n, de + 1500) }); });
  }
  const obreros = Math.max(1, Math.min(12, availableParallelism() >> 1));
  await Promise.all(Array.from({ length: obreros }, () => new Promise((bien, mal) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { oclusion: true } }), sigue = () => { const t = tareas.pop(); if (t) w.postMessage(t); else { w.terminate(); bien(); } };
    w.on('message', sigue); w.on('error', mal); sigue();
  })));
  for (const d of partes) if (/^puerta/.test(d.parte) && /pintura/.test(d.nombre)) alisa(d); // con la puerta abierta
  for (const d of partes) { d.S = Uint8Array.from(d.S); if (d.fija) for (let i = 0; i < d.S.length; i += 2) d.S[i + 1] = d.S[i]; }
}

// Llamarada del escape: simula en 3D una bocanada de combustible que sale por un tubo y se quema al mezclarse con el aire.
// Guarda la temperatura de cada instante en public/fuego.webp y el avance del frente en src/fuego.json.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { writeFileSync, statSync } from 'node:fs';

const NX = 144, NY = 48, H = .9 / NX, RADIO = .025, DT = .0016, CUADROS = 20, CADA = 8, SEMILLAS = [7, 23];
const TX = 96, TY = 32, COL = 20; // tamaño de cada rebanada guardada y rebanadas por fila de la imagen

function simula(semilla) {
  const N = NX * NY * NY, sy = NX, sz = NX * NY, F = () => new Float32Array(N); let sem = semilla; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  let u = F(), v = F(), w = F(), T = F(), Y = F(), a = F(), b = F(), c = F(); const p = F(), p2 = F(), div = F(), ox = F(), oy = F(), oz = F(), om = F(), mu = F(), mv = F(), mw = F(), lo = F(), hi = F();
  const lee = (q, x, y, z) => { x = x < 0 ? 0 : x > NX - 1.001 ? NX - 1.001 : x; y = y < 0 ? 0 : y > NY - 1.001 ? NY - 1.001 : y; z = z < 0 ? 0 : z > NY - 1.001 ? NY - 1.001 : z; const i = x | 0, j = y | 0, k = z | 0, fx = x - i, fy = y - j, fz = z - k, o = i + j * sy + k * sz;
    const A = q[o] + (q[o + 1] - q[o]) * fx, B = q[o + sy] + (q[o + sy + 1] - q[o + sy]) * fx, C = q[o + sz] + (q[o + sz + 1] - q[o + sz]) * fx, D = q[o + sz + sy] + (q[o + sz + sy + 1] - q[o + sz + sy]) * fx; const E = A + (B - A) * fy, G = C + (D - C) * fy; return E + (G - E) * fz; };
  const lleva = (de, a_, k = DT / H) => { for (let z = 0, o = 0; z < NY; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, o++) a_[o] = lee(de, x - u[o] * k, y - v[o] * k, z - w[o] * k); };
  // MacCormack: conserva los bordes afilados de la llama
  const fino = (de, sale) => { lleva(de, lo); lleva(lo, hi, -DT / H); const k = DT / H; for (let z = 0, o = 0; z < NY; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, o++) { let r = lo[o] + .5 * (de[o] - hi[o]); const X = Math.min(NX - 2, Math.max(0, Math.floor(x - u[o] * k))), Y_ = Math.min(NY - 2, Math.max(0, Math.floor(y - v[o] * k))), Z = Math.min(NY - 2, Math.max(0, Math.floor(z - w[o] * k))), q = X + Y_ * sy + Z * sz; let m = 1e9, M = -1e9; for (const d of [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1]) { const t = de[q + d]; if (t < m) m = t; if (t > M) M = t; } sale[o] = r < m || r > M ? lo[o] : r; } };
  // la boca del tubo, con irregularidades que giran: de ahí nace la turbulencia
  const boca = []; for (let z = 0; z < NY; z++) for (let y = 0; y < NY; y++) { const dy = y - (NY - 1) / 2, dz = z - (NY - 1) / 2, r = Math.hypot(dy, dz) * H; if (r < RADIO) boca.push([y * sy + z * sz, dy / (RADIO / H), dz / (RADIO / H), r / RADIO]); }
  const fase = Array.from({ length: 12 }, () => [azar() * 6.28, 60 + azar() * 260, (azar() * 5 | 0) - 2, azar() * .8 + .3]);
  // aire revuelto alrededor: suma de ondas sin fuentes, para que la bocanada se desgarre en vez de salir redonda
  for (let m = 0; m < 26; m++) { const k = [0, 0, 0].map(() => azar() * 2 - 1), l = Math.hypot(...k) || 1, n = (.16 + azar() * .5), K = k.map(q => q / l * n), d = [azar() - .5, azar() - .5, azar() - .5], e = [K[1] * d[2] - K[2] * d[1], K[2] * d[0] - K[0] * d[2], K[0] * d[1] - K[1] * d[0]], q = .95 / (Math.hypot(...e) || 1) * (.2 / n) ** .5, f = azar() * 6.28; for (let z = 0, o = 0; z < NY; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, o++) { const g = Math.sin(K[0] * x + K[1] * y + K[2] * z + f) * q; u[o] += e[0] * g; v[o] += e[1] * g; w[o] += e[2] * g; } }
  const golpes = [[.005, 1], [.021 + azar() * .006, .62 + azar() * .25], [.040 + azar() * .008, .45 + azar() * .3], [.066 + azar() * .01, .22 + azar() * .2]].map(g => [...g, (azar() - .5) * 7, (azar() - .5) * 7]);
  const salida = [], frente = [];
  for (let paso = 0; paso < CUADROS * CADA; paso++) {
    const t = paso * DT, gas = t < .088; let pulso = 0, ly = 0, lz = 0; for (const [c, k, a1, a2] of golpes) { const g = k * Math.exp(-(((t - c) / (t < c ? .0035 : .0075)) ** 2)); pulso += g; ly += a1 * g; lz += a2 * g; }
    for (const [o, y, z, r] of boca) { const an = Math.atan2(z, y); let n = 0, m = 0; for (const [f, g, k, q] of fase) { n += Math.sin(an * k + g * t + f + r * 4 * q) * q; m += Math.cos(an * k - g * t * .8 + f) * q; } n /= 5; m /= 5; const perfil = 1 - r ** 6; for (let x = 0; x < 3; x++) { const i = o + x; if (gas) { u[i] = (25 * pulso + 1.5) * perfil * (1 + .5 * n); v[i] = 2.9 * pulso * m + ly * .34; w[i] = 2.9 * pulso * n + lz * .34; Y[i] = Math.min(1, pulso * 1.4) * (.85 + .15 * n); T[i] = Math.max(T[i], .42 * Math.min(1, pulso * 2)); } else { u[i] *= .9; } } }
    // remolinos: se refuerzan los pequeños, que la rejilla borra
    for (let z = 1; z < NY - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, o = 1 + y * sy + z * sz; x < NX - 1; x++, o++) { ox[o] = w[o + sy] - w[o - sy] - v[o + sz] + v[o - sz]; oy[o] = u[o + sz] - u[o - sz] - w[o + 1] + w[o - 1]; oz[o] = v[o + 1] - v[o - 1] - u[o + sy] + u[o - sy]; om[o] = Math.hypot(ox[o], oy[o], oz[o]); }
    for (let z = 2; z < NY - 2; z++) for (let y = 2; y < NY - 2; y++) for (let x = 2, o = 2 + y * sy + z * sz; x < NX - 2; x++, o++) { if (om[o] < .02) continue; let gx = om[o + 1] - om[o - 1], gy = om[o + sy] - om[o - sy], gz = om[o + sz] - om[o - sz]; const l = 1 / (Math.hypot(gx, gy, gz) + 1e-5); gx *= l; gy *= l; gz *= l; const e = .13; a[o] = u[o] + e * (gy * oz[o] - gz * oy[o]); b[o] = v[o] + e * (gz * ox[o] - gx * oz[o]); c[o] = w[o] + e * (gx * oy[o] - gy * ox[o]); mu[o] = 1; }
    for (let o = 0; o < N; o++) if (mu[o]) { u[o] = a[o]; v[o] = b[o]; w[o] = c[o]; mu[o] = 0; }
    lleva(u, a); lleva(v, b); lleva(w, c); fino(T, mv); fino(Y, mw); [u, a] = [a, u]; [v, b] = [b, v]; [w, c] = [c, w]; T.set(mv); Y.set(mw);
    // combustión: arde donde el combustible caliente toca el aire; el gas quemado se dilata y luego se enfría
    for (let o = 0; o < N; o++) { const y = Y[o]; let q = 0; if (y > .002 && T[o] > .10) { q = Math.min(y, 85 * DT * Math.min(y, (1 - y) * .75 + .05)); Y[o] = y - q; T[o] += q * 1.75; } const k = T[o]; T[o] = Math.max(0, k - DT * (7.5 * k + 14 * k * k * k)); div[o] = q / DT * .42 * H; }
    // presión: el gas no se comprime
    for (let z = 1; z < NY - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, o = 1 + y * sy + z * sz; x < NX - 1; x++, o++) div[o] = .5 * (u[o + 1] - u[o - 1] + v[o + sy] - v[o - sy] + w[o + sz] - w[o - sz]) - div[o];
    for (let r = 0; r < 26; r++) { const de = r % 2 ? p2 : p, a_ = r % 2 ? p : p2; for (let z = 1; z < NY - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, o = 1 + y * sy + z * sz; x < NX - 1; x++, o++) a_[o] = (de[o - 1] + de[o + 1] + de[o - sy] + de[o + sy] + de[o - sz] + de[o + sz] - div[o]) / 6; }
    for (let z = 1; z < NY - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, o = 1 + y * sy + z * sz; x < NX - 1; x++, o++) { u[o] -= .5 * (p[o + 1] - p[o - 1]); v[o] -= .5 * (p[o + sy] - p[o - sy]); w[o] -= .5 * (p[o + sz] - p[o - sz]); }
    if (paso % CADA === CADA - 1) { // guarda la temperatura, promediada a la rejilla de la página
      const s = new Uint8Array(TX * TY * TY), ex = NX / TX, ey = NY / TY; let f = 0; for (let k = 0; k < TY; k++) for (let j = 0; j < TY; j++) for (let i = 0; i < TX; i++) { let m = 0; for (const dz of [.25, .75]) for (const dy of [.25, .75]) for (const dx of [.25, .75]) m += lee(T, (i + dx) * ex - .5, (j + dy) * ey - .5, (k + dz) * ey - .5); m /= 8; const borde = Math.min(1, Math.min(j, k, TY - 1 - j, TY - 1 - k) / 2, (TX - 1 - i) / 4); s[i + j * TX + k * TX * TY] = Math.min(255, Math.max(0, (m - .05) * borde * 225)); if (m > .12) f = Math.max(f, (i + 1) / TX); } salida.push(s); frente.push(+f.toFixed(3)); }
  }
  return { salida, frente };
}

if (!isMainThread) parentPort.postMessage(simula(workerData));
else {
  const sharp = (await import('sharp')).default, t0 = Date.now(), R = await Promise.all(SEMILLAS.map(s => new Promise((ok, mal) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: s }); w.on('message', ok); w.on('error', mal); })));
  const total = R.length * CUADROS * TY, filas = Math.ceil(total / COL), A = new Uint8Array(COL * TX * filas * TY);
  R.forEach((r, n) => r.salida.forEach((s, c) => { for (let k = 0; k < TY; k++) { const q = (n * CUADROS + c) * TY + k, x0 = q % COL * TX, y0 = Math.floor(q / COL) * TY; for (let j = 0; j < TY; j++) A.set(s.subarray((k * TY + j) * TX, (k * TY + j + 1) * TX), x0 + (y0 + j) * COL * TX); } }));
  await sharp(A, { raw: { width: COL * TX, height: filas * TY, channels: 1 } }).webp({ quality: 62, effort: 6 }).toFile('public/fuego.webp');
  writeFileSync('src/fuego.json', JSON.stringify({ x: TX, y: TY, col: COL, cuadros: CUADROS, casos: R.length, segundos: +(CUADROS * CADA * DT).toFixed(4) }));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s, ${COL * TX}x${filas * TY}, ${(statSync('public/fuego.webp').size / 1024).toFixed(0)} KB, frente ${R.map(r => r.frente.join(' ')).join(' | ')}, máximo ${A.reduce((m, v) => Math.max(m, v), 0)}`);
}

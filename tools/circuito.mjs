// Convierte el HDRI del circuito (Poly Haven, CC0) en un WebP que guarda luz de 0 a 6
// como raíz cúbica (más detalle en el asfalto); la página lo decodifica para el fondo y para los reflejos.
// Uso: node tools/circuito.mjs   (necesita modelos/entorno/circuito_4k.hdr)
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FloatType } from 'three';

const MAX = 6, b = readFileSync('modelos/entorno/circuito_4k.hdr');
const { data, width, height } = new HDRLoader().setDataType(FloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const out = Buffer.alloc(width * height * 3);
let sol = 0, sx = 0, sy = 0, suelo = [0, 0, 0], ns = 0;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const i = (y * width + x) * 4, o = (y * width + x) * 3, l = data[i] + data[i + 1] + data[i + 2];
  if (l > sol) { sol = l; sx = x; sy = y; }
  if (y > height * .7) { for (let c = 0; c < 3; c++) suelo[c] += data[i + c]; ns++; }
  for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(255 * Math.cbrt(Math.min(1, Math.max(0, data[i + c]) / MAX)) + (Math.random() - .5) * .9));
}
console.log({ width, height, sol: sol / 3, u: sx / width, v: sy / height, suelo: suelo.map(s => s / ns) });
const raw = { raw: { width, height, channels: 3 } };
await sharp(out, raw).webp({ quality: 88, smartSubsample: true }).toFile('public/circuito.webp');
await sharp(out, raw).resize(2048).webp({ quality: 84, smartSubsample: true }).toFile('public/circuito-m.webp');
for (const f of ['public/circuito.webp', 'public/circuito-m.webp']) console.log(f, (statSync(f).size / 1e3).toFixed(0), 'KB');

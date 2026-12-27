// Prepara las dos piezas de la animación de carga:
//   public/carga.webp   el carro de noche, recortado, visto desde la cámara de la portada
//   src/carga.json      dónde va ese recorte y los números del rótulo como trazos (letra Anybody, OFL)
// Necesita la página en http://localhost:5199 (npm run dev -- --port 5199).
import { chromium } from 'playwright-core';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';

// ---------- números ----------
const base = fontkit.openSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2');
function rotulo(wdth) {
  const f = base.getVariation({ wght: 900, wdth }), trazo = c => f.glyphForCodePoint(c.codePointAt(0)), r = v => Math.round(v * 10) / 10;
  const linea = f.layout('765LT'), cajas = []; let x = 0;
  linea.glyphs.forEach((g, i) => { const b = g.bbox; cajas.push([x + b.minX, x + b.maxX]); x += linea.positions[i].xAdvance; });
  const todos = [...'0123456789LT'].map(trazo), alto = Math.max(...[...'765LT'].map(c => trazo(c).bbox.maxY)), bajo = Math.min(...[...'765LT'].map(c => trazo(c).bbox.minY));
  const ini = cajas[0][0], fin = cajas[4][1];
  const letras = Object.fromEntries([...'0123456789LT'].map((c, i) => [c, { d: todos[i].path.commands.map(({ command, args }) => ({ moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' })[command] + args.map((v, k) => k % 2 ? r(alto - v) : r(v)).join(' ')).join(''), x: [r(todos[i].bbox.minX), r(todos[i].bbox.maxX)] }]));
  return { ancho: r(fin - ini), alto: r(alto - bajo), cajas: cajas.map(c => c.map(v => r(v - ini))), letras };
}

// La página ya usa este archivo para cargar: primero van las letras y, al final, la posición nueva del carro
const letras = rotulo(100), guarda = coche => writeFileSync('src/carga.json', JSON.stringify({ coche, ...letras }));
guarda(existsSync('src/carga.json') ? JSON.parse(readFileSync('src/carga.json')).coche : { x: 0, y: 0, w: 1, h: 1 });

// ---------- carro ----------
const b = await chromium.launch({ headless: true, executablePath: process.env.CHROME || `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1255/chrome-win64/chrome.exe`, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const W = 1600, H = 900, p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto('http://localhost:5199/?prueba'); await p.waitForFunction('window.app&&document.body.classList.contains("listo")', null, { timeout: 20000 }); await p.waitForTimeout(800);
const fotos = await p.evaluate(() => {
  const { E } = app, c = E.renderer.domElement; E.calidad(2);
  for (const o of E.escena.children) if (o !== E.carro && !o.isLight) o.visible = false;
  const luces = E.escena.children.filter(o => o.type === 'Group' && o !== E.carro); luces.forEach(o => { o.visible = false; });
  for (const q of E.comp.passes) for (const f of q.effects ?? []) if (/Vignette|Noise|Bloom/.test(f.name)) f.blendMode.opacity.value = 0;
  const pon = () => Object.assign(E.estado, { noche: 1, puertas: 0, faros: 0, traseras: 0, grande: 0, aleron: 0, explota: 0, vel: 0, aire: 0, carriles: 0, fuego: 0, tiembla: 0 });
  pon(); E.dibuja(1 / 60, 3, 0); const color = c.toDataURL('image/png');
  const blanco = E.carro.children[0].children[0].material.clone().constructor, M = new blanco(); M.color.set(0); M.emissive.set(0xffffff); M.side = 2;
  E.escena.overrideMaterial = M; E.renderer.setRenderTarget(null); E.renderer.render(E.escena, E.camara); const mascara = c.toDataURL('image/png'); E.escena.overrideMaterial = null;
  return { color, mascara, e: { fov: E.estado.fov, sx: E.estado.sx, sy: E.estado.sy } };
});
await b.close();
const lee = async u => (await sharp(Buffer.from(u.split(',')[1], 'base64')).removeAlpha().resize(W, H, { kernel: 'lanczos3' }).raw().toBuffer());
const [c, m] = await Promise.all([lee(fotos.color), lee(fotos.mascara)]), out = Buffer.alloc(W * H * 4), max = m.reduce((a, v) => Math.max(a, v), 1); let x0 = W, y0 = H, x1 = 0, y1 = 0;
for (let i = 0; i < W * H; i++) {
  const a = Math.min(1, m[i * 3 + 1] / max); out[i * 4 + 3] = Math.round(a * 255); if (a < .02) continue;
  for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.min(255, c[i * 3 + k] / Math.max(a, .3));
  const x = i % W, y = i / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
const caja = { left: x0 - 2, top: y0 - 2, width: x1 - x0 + 5, height: y1 - y0 + 5 };
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract(caja).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile('public/carga.webp');
// posición respecto al punto de fuga, en unidades de la distancia focal: vale para cualquier pantalla
const f = H / 2 / Math.tan(fotos.e.fov * Math.PI / 360), cx = W / 2 - fotos.e.sx * W, cy = H / 2 - fotos.e.sy * H, n = v => +(v / f).toFixed(5);
guarda({ x: n(caja.left - cx), y: n(caja.top - cy), w: n(caja.width), h: n(caja.height) });
console.log('carga.webp', caja, Math.round(statSync('public/carga.webp').size / 1024), 'KB | carga.json', Math.round(statSync('src/carga.json').size / 1024), 'KB');

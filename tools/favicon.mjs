// Favicon: faro de un 765LT real, recortado de public/fotos/franja-carbono.webp (foto de MrWalkr, CC BY-SA 4.0).
import sharp from 'sharp';

const recorte = n => sharp('public/fotos/franja-carbono.webp').extract({ left: 540, top: 400, width: 360, height: 360 }).resize(n, n, { kernel: 'lanczos3' });
const redondo = n => Buffer.from(`<svg width="${n}" height="${n}"><rect width="${n}" height="${n}" rx="${n * .19}"/></svg>`);
for (const n of [32, 96, 192]) await recorte(n).composite([{ input: redondo(n), blend: 'dest-in' }]).png({ compressionLevel: 9 }).toFile(`public/favicon-${n}.png`);
await recorte(180).png({ compressionLevel: 9 }).toFile('public/apple-touch-icon.png'); // iOS redondea las esquinas por su cuenta

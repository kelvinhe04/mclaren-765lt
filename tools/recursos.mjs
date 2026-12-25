// Asfalto (Poly Haven, CC0) y fotos de Wikimedia Commons en WebP.
// Uso: node tools/recursos.mjs   (necesita modelos/asfalto y modelos/fotos)
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';

mkdirSync('public/fotos', { recursive: true });
await Promise.all([
  sharp('modelos/asfalto/asphalt_track_diff.jpg').resize(1024).webp({ quality: 72 }).toFile('public/asfalto.webp'),
  sharp('modelos/asfalto/asphalt_track_nor.jpg').resize(1024).webp({ quality: 80 }).toFile('public/asfalto-n.webp'),
  ...(existsSync('modelos/fotos') ? readdirSync('modelos/fotos') : []).map(f => sharp(`modelos/fotos/${f}`).rotate().resize(1280, 1280, { fit: 'inside' }).webp({ quality: 78 }).toFile(`public/fotos/${f.replace(/\.\w+$/, '')}.webp`)),
]);
for (const f of ['public/asfalto.webp', 'public/asfalto-n.webp', ...readdirSync('public/fotos').map(f => `public/fotos/${f}`)]) console.log(f, Math.round(statSync(f).size / 1024), 'KB');

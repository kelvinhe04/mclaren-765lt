import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// La pantalla de carga va dentro del HTML: se ve antes de que bajen los módulos
const carga = {
  name: 'carga-en-linea',
  transformIndexHtml: { order: 'pre', handler: html => html.replace('<!--carga-->', () => `<script>${readFileSync('src/carga.js', 'utf8').replace('__DATOS__', () => readFileSync('src/carga.json', 'utf8'))}</script>`) },
};

// Rutas relativas: funciona igual en local y en kelvinhe04.github.io/mclaren-765lt/
export default defineConfig({
  base: './',
  plugins: [carga],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});

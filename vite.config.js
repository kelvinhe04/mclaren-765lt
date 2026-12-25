import { defineConfig } from 'vite';

// Rutas relativas: funciona igual en local y en kelvinhe04.github.io/mclaren-765lt/
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});

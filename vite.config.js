import { defineConfig } from 'vite';
import { modelPack } from './tools/model-pack.mjs';

export default defineConfig({
  base: './',
  plugins: [modelPack(new URL('./src/assets/kenney', import.meta.url).pathname)],
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 3000 },
});

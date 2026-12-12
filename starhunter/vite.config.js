import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.glb'],
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 3000 },
});

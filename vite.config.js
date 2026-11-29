import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: '/',
  build: { outDir: 'dist-desktop', emptyOutDir: true, target: 'chrome120' },
  plugins: [preact()],
});

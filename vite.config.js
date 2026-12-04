import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
import { stampWorker } from './scripts/stamp-worker.mjs';

const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  appType: 'mpa',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [{
    name: 'stamp-service-worker',
    apply: 'build',
    closeBundle() {
      return stampWorker(new URL('./dist/', import.meta.url), pkg.dependencies['hanzi-writer-data']);
    },
  }],
});

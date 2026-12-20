import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const pages = ['index', 'map', 'report', 'providers', 'dashboard', 'records', 'profile', 'heroes'];

export default defineConfig({
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map(p => [p, resolve(root, p + '.html')]))
    }
  }
});

import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base:'./',
  publicDir:'.build-public',
  build:{rollupOptions:{input:{game:resolve('index.html'),studio:resolve('ui-mockup.html')}}}
});

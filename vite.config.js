import { defineConfig } from 'vite';

// The site lives at https://pierre-charlesworth.github.io/staunchcards/
export default defineConfig({
  base: '/staunchcards/',
  build: { target: 'es2020', sourcemap: false },
});

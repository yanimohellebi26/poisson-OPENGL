import { defineConfig } from 'vite';

export default defineConfig({
  // La texture et la capture sont celles du programme C++, à la racine du dépôt
  server: { fs: { allow: ['..'] } },
});

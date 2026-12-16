import { defineConfig } from 'vite';

// Built output goes straight into the static site (games/falcon) because the
// repository is deployed to GitHub Pages as-is (no build step in CI).
export default defineConfig({
  base: './',
  build: {
    outDir: '../../games/falcon',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] },
      },
    },
  },
  worker: { format: 'es' },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as never);

import { defineConfig } from 'vite';

// Built output goes straight into the BABA. static site (games/touchline): the
// repository is deployed to GitHub Pages as-is, without a build step in CI.
export default defineConfig({
  base: './',
  build: {
    outDir: '../../games/touchline',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1800,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});

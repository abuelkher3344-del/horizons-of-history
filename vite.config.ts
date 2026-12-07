import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/horizons-of-history/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'data-ch1': ['./src/data/chapter1.ts'],
          'data-ch2-umayyad': ['./src/data/chapter2Umayyad.ts'],
          'data-ch2-abbasid': ['./src/data/chapter2Abbasid.ts'],
          'data-ch2-ayyubid': ['./src/data/chapter2Ayyubid.ts'],
          'data-ch3': ['./src/data/chapter3.ts'],
          'data-ch4': ['./src/data/chapter4.ts'],
        },
      },
    },
  },
});

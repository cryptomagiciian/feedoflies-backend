import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@/common': resolve(__dirname, './src/common'),
      '@/modules': resolve(__dirname, './src/modules'),
      '@/config': resolve(__dirname, './src/config'),
    },
  },
});

import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/awv/',
  build: {
    // Phaser は大きいので、警告の目安を上げておく
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});

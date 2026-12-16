import { defineConfig } from '@playwright/test';

// スマホ（縦画面・タッチ）の大きさで、本番と同じ形に組み立てたゲームを動かして確かめる
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/awv/',
    browserName: 'chromium',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    screenshot: 'only-on-failure',
    // Mac のグラフィック用の部品で描く（ないとスマホよりずっと遅く動いてしまう）
    launchOptions: { args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/awv/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

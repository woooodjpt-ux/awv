// ブラウザのテスト（Playwright）から、いまの画面や状態を読めるようにする。読むだけで、ゲームは変えない。

export interface DebugInfo {
  scene: string;
  [key: string]: unknown;
}

declare global {
  interface Window {
    __awv?: DebugInfo;
  }
}

export function setDebug(info: DebugInfo): void {
  window.__awv = info;
}

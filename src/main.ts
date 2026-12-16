// 起動。

import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.ts';
import { PlayScene } from './scenes/PlayScene.ts';
import { ResultScene } from './scenes/ResultScene.ts';
import { TitleScene } from './scenes/TitleScene.ts';
import { initView, VIEW } from './scenes/view.ts';

// スマホで画面を引っぱったときのスクロールや拡大を止める
const prevent = (e: Event): void => e.preventDefault();
document.addEventListener('touchmove', prevent, { passive: false });
document.addEventListener('gesturestart', prevent);
document.addEventListener('dblclick', prevent);
document.addEventListener('contextmenu', prevent);

// 思わぬエラーで止まったとき、何が起きたかを画面の下に出す（写真を送ってもらえば原因が分かる）
function showError(message: string): void {
  if (document.getElementById('awv-error')) return;
  const box = document.createElement('div');
  box.id = 'awv-error';
  box.textContent = `エラーが起きました。この画面を写真に撮って送ってください。\n${message}`;
  Object.assign(box.style, {
    position: 'fixed',
    left: '8px',
    right: '8px',
    bottom: '8px',
    padding: '10px 12px',
    background: 'rgba(29, 43, 58, 0.92)',
    color: '#ffffff',
    font: '13px/1.5 system-ui, sans-serif',
    borderRadius: '10px',
    whiteSpace: 'pre-wrap',
    pointerEvents: 'none',
    zIndex: '10',
  });
  document.body.appendChild(box);
}
window.addEventListener('error', (e) => showError(e.message || String(e.error)));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason)));

initView();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(VIEW.width * VIEW.zoom),
  height: Math.round(VIEW.height * VIEW.zoom),
  backgroundColor: '#dce7f2',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  banner: false,
  scene: [BootScene, TitleScene, PlayScene, ResultScene],
});

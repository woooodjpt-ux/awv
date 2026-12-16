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

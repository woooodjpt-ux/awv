// 起動。いまは読み込むものがないので、すぐタイトルへ。

import Phaser from 'phaser';
import { setDebug } from './debug.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    setDebug({ scene: 'Boot' });
    this.scene.start('Title');
  }
}

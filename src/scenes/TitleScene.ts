// タイトル画面。どこをタップしても滑り始める。

import Phaser from 'phaser';
import { CONFIG } from '../game/config.ts';
import { loadBest } from '../game/storage.ts';
import { setDebug } from './debug.ts';
import { drawPlayer, drawRock, drawTree, PALETTE } from './draw.ts';
import { nextSeed, PARAMS } from './params.ts';
import type { PlayData } from './PlayScene.ts';
import { addText, COLORS, setupCamera, VIEW } from './view.ts';

/** プレイヤー名。名前と色を変える画面は次の段階で作る */
export const DEFAULT_NAME = 'YUUDAI';

export class TitleScene extends Phaser.Scene {
  private started = false;

  constructor() {
    super('Title');
  }

  create(): void {
    setupCamera(this);
    this.started = false;
    const W = VIEW.width;
    const H = VIEW.height;
    const s = W / CONFIG.view.viewWidthMeters;

    // 雪の斜面と、まわりの木
    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.snow, 1);
    bg.fillRect(0, 0, W, H);
    const deco = this.add.graphics();
    const trees: Array<[number, number, number]> = [
      [40, H * 0.12, 1.0],
      [360, H * 0.18, 0.9],
      [70, H * 0.66, 0.8],
      [340, H * 0.72, 1.0],
      [30, H * 0.9, 0.9],
      [375, H * 0.95, 0.8],
    ];
    for (const [x, y, r] of trees) drawTree(deco, x, y, s * 1.3, r);
    drawRock(deco, 300, H * 0.42, s * 1.3, 0.7);
    drawRock(deco, 95, H * 0.36, s * 1.1, 0.6);

    addText(this, W / 2, H * 0.12, 'AWV', 22, { color: COLORS.sub, bold: true });
    addText(this, W / 2, H * 0.2, 'Alliance\nWinter Vacation', 38, { bold: true });

    // YUUDAI（大きめ）
    const shadow = this.add.graphics();
    shadow.fillStyle(PALETTE.shadow, 0.3);
    shadow.fillEllipse(W / 2 + 8, H * 0.47 + 26, 90, 26);
    const player = this.add.graphics();
    drawPlayer(player, s * 2.6);
    player.setPosition(W / 2, H * 0.47);
    this.tweens.add({ targets: player, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const best = loadBest();
    addText(this, W / 2, H * 0.6, `プレイヤー：${DEFAULT_NAME}`, 20);
    addText(this, W / 2, H * 0.6 + 32, best > 0 ? `自己ベスト：${best} 点` : '自己ベスト：まだなし', 20, { bold: true });

    const tap = addText(this, W / 2, H * 0.76, 'タップでスタート', 30, { color: COLORS.accent, bold: true });
    this.tweens.add({ targets: tap, alpha: { from: 1, to: 0.35 }, duration: 700, yoyo: true, repeat: -1 });

    addText(this, W / 2, H * 0.86, '指を左右にスライド：曲がる\nタップ：ジャンプ', 16, { color: COLORS.sub });

    this.input.once('pointerup', () => this.start());
    this.input.keyboard?.once('keydown-SPACE', () => this.start());
    this.input.keyboard?.once('keydown-ENTER', () => this.start());

    setDebug({ scene: 'Title', best });
  }

  private start(): void {
    if (this.started) return;
    this.started = true;
    const data: PlayData = { seed: nextSeed(), startDistance: PARAMS.start, auto: PARAMS.auto };
    this.scene.start('Play', data);
  }
}

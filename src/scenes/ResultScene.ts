// リザルト画面。「もう一回」を1回タップすれば、すぐ次が始まる。

import Phaser from 'phaser';
import { recordScore } from '../game/storage.ts';
import { setDebug } from './debug.ts';
import { PALETTE } from './draw.ts';
import { nextSeed } from './params.ts';
import type { PlayData } from './PlayScene.ts';
import { DEFAULT_NAME } from './TitleScene.ts';
import { addButton, addText, COLORS, setupCamera, VIEW } from './view.ts';

export interface ResultData {
  score: number;
  distance: number;
  crashes: number;
  seed: number;
  /** 確かめ用の走り（自動操縦・途中から）。記録しない */
  practice: boolean;
  play: PlayData;
}

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create(data: ResultData): void {
    setupCamera(this);
    const W = VIEW.width;
    const H = VIEW.height;

    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.snow, 1);
    bg.fillRect(0, 0, W, H);

    addText(this, W / 2, H * 0.1, 'ゴール！', 48, { bold: true, color: COLORS.accent });
    addText(this, W / 2, H * 0.18, DEFAULT_NAME, 24, { bold: true });

    const rows: Array<[string, string]> = [
      ['距離', `${data.distance} m`],
      ['ぶつかった回数', `${data.crashes} 回`],
    ];
    rows.forEach(([label, value], i) => {
      const y = H * 0.27 + i * 40;
      addText(this, 60, y, label, 20, { color: COLORS.sub, originX: 0 });
      addText(this, W - 60, y, value, 22, { bold: true, originX: 1 });
    });
    addText(this, W / 2, H * 0.27 + 92, 'スコア', 20, { color: COLORS.sub });
    addText(this, W / 2, H * 0.27 + 136, `${data.score}`, 56, { bold: true });

    let best = 0;
    let isNewBest = false;
    const bestY = H * 0.27 + 200;
    if (data.practice) {
      addText(this, W / 2, bestY, '確かめ用の走りなので、記録しません', 16, { color: COLORS.sub });
    } else {
      ({ best, isNewBest } = recordScore(data.score));
      if (isNewBest) {
        const t = addText(this, W / 2, bestY, '自己ベスト更新！', 30, { bold: true, color: COLORS.gold });
        this.tweens.add({ targets: t, scale: { from: 1, to: 1.12 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else {
        addText(this, W / 2, bestY, `自己ベスト：${best} 点`, 22, { color: COLORS.sub, bold: true });
      }
    }

    const again = (): void => {
      const next: PlayData = { seed: nextSeed(), startDistance: data.play.startDistance, auto: data.play.auto };
      this.scene.start('Play', next);
    };
    addButton(this, W / 2, H * 0.74, 260, 68, 'もう一回', again, { fill: 0xf28c28, text: '#ffffff', size: 28 });
    addButton(this, W / 2, H * 0.84, 200, 52, 'タイトルへ', () => this.scene.start('Title'), {
      fill: 0xffffff,
      text: COLORS.ink,
      stroke: 0x1d2b3a,
      size: 20,
    });
    addText(this, W / 2, H * 0.94, `コース番号 ${data.seed}`, 14, { color: COLORS.sub });

    // 滑っている最中の指で、うっかり押さないように少し待つ
    this.input.enabled = false;
    this.time.delayedCall(500, () => {
      this.input.enabled = true;
    });
    this.input.keyboard?.once('keydown-SPACE', again);
    this.input.keyboard?.once('keydown-ENTER', again);

    setDebug({ scene: 'Result', score: data.score, crashes: data.crashes, practice: data.practice, best, isNewBest });
  }
}

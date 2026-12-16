// 図形で描く絵（試作用）。絵は遊びが固まってから作る。
// s は 1m あたりの画素数。

import Phaser from 'phaser';

export const PALETTE = {
  snow: 0xf4f8fc,
  snowOutside: 0xdce7f2,
  speckle: 0xdfe8f2,
  shadow: 0x8fa6bd,
  trail: 0xd2dfec,
  fencePost: 0xe0603a,
  fenceRope: 0x9aa9b8,
  player: 0xf28c28,
};

/** 木。根元（当たり判定の中心）が (x, y) */
export function drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, r: number): void {
  const w = r * 2.4 * s;
  const h = 2.8 * s;
  g.fillStyle(PALETTE.shadow, 0.3);
  g.fillEllipse(x + 0.3 * s, y + 0.25 * s, w * 1.05, r * 1.1 * s);
  g.fillStyle(0x6b4a2b, 1);
  g.fillRect(x - 0.15 * s, y - 0.2 * s, 0.3 * s, 0.55 * s);
  g.fillStyle(0x2c6e47, 1);
  g.fillTriangle(x - w / 2, y + 0.05 * s, x + w / 2, y + 0.05 * s, x, y - h * 0.62);
  g.fillStyle(0x358457, 1);
  g.fillTriangle(x - w * 0.4, y - h * 0.3, x + w * 0.4, y - h * 0.3, x, y - h * 0.85);
  g.fillStyle(0x3f9a63, 1);
  g.fillTriangle(x - w * 0.28, y - h * 0.58, x + w * 0.28, y - h * 0.58, x, y - h);
  g.fillStyle(0xffffff, 0.95);
  g.fillTriangle(x - w * 0.1, y - h * 0.87, x + w * 0.1, y - h * 0.87, x, y - h);
}

/** 岩。中心が (x, y) */
export function drawRock(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, r: number): void {
  const w = r * 2.3 * s;
  const h = r * 1.6 * s;
  g.fillStyle(PALETTE.shadow, 0.3);
  g.fillEllipse(x + 0.2 * s, y + 0.3 * s, w * 1.05, h * 0.8);
  g.fillStyle(0x6f7a87, 1);
  g.fillEllipse(x, y, w, h);
  g.fillStyle(0x8c96a2, 1);
  g.fillEllipse(x - w * 0.12, y - h * 0.12, w * 0.62, h * 0.5);
  g.fillStyle(0xffffff, 0.95);
  g.fillEllipse(x - w * 0.04, y - h * 0.3, w * 0.55, h * 0.28);
}

/** YUUDAI。足もとの真ん中が (0, 0)。下（滑る向き）に板の先がある */
export function drawPlayer(g: Phaser.GameObjects.Graphics, s: number, color: number = PALETTE.player): void {
  const dark = Phaser.Display.Color.IntegerToColor(color).darken(18).color;
  // 板
  g.fillStyle(0x24344a, 1);
  g.fillRoundedRect(-0.25 * s, -0.5 * s, 0.5 * s, 1.55 * s, 0.24 * s);
  // ズボン
  g.fillStyle(0x34465c, 1);
  g.fillEllipse(0, 0.2 * s, 0.72 * s, 0.62 * s);
  // ダボっとしたウェア
  g.fillStyle(color, 1);
  g.fillEllipse(0, -0.3 * s, 1.0 * s, 0.9 * s);
  g.fillCircle(-0.52 * s, -0.18 * s, 0.2 * s);
  g.fillCircle(0.52 * s, -0.18 * s, 0.2 * s);
  // 頭（2頭身くらい）
  g.fillStyle(0xf3c9a1, 1);
  g.fillCircle(0, -0.95 * s, 0.42 * s);
  // ニット帽
  g.fillStyle(dark, 1);
  g.fillEllipse(0, -1.12 * s, 0.86 * s, 0.56 * s);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(0, -1.42 * s, 0.12 * s);
  // ゴーグル
  g.fillStyle(0x2b3a4a, 1);
  g.fillRoundedRect(-0.36 * s, -0.94 * s, 0.72 * s, 0.2 * s, 0.08 * s);
  g.fillStyle(0x7fd0f0, 1);
  g.fillRoundedRect(-0.26 * s, -0.91 * s, 0.52 * s, 0.13 * s, 0.05 * s);
}

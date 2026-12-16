// 画面の大きさと、画面づくりで共通に使う小物。
// 画面の横幅はいつも 400 として描き、スマホの細かい画素に合わせてカメラで拡大する（文字や図形がぼやけないように）。

import Phaser from 'phaser';

export const VIEW = {
  width: 400,
  height: 800,
  /** 400 の横幅を、実際の画素へ拡大する倍率 */
  zoom: 1,
};

export function initView(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  let aspect = h / w;
  // パソコンの横長の画面では、スマホに近い縦長で表示する
  aspect = aspect < 1.3 ? 16 / 9 : Math.min(Math.max(aspect, 1.4), 2.3);
  VIEW.height = Math.round(VIEW.width * aspect);
  const cssWidth = Math.min(w, h / aspect);
  const dpr = window.devicePixelRatio || 1;
  VIEW.zoom = Math.min(Math.max((cssWidth * dpr) / VIEW.width, 1), 3);
}

export function setupCamera(scene: Phaser.Scene): void {
  const cam = scene.cameras.main;
  cam.setZoom(VIEW.zoom);
  cam.centerOn(VIEW.width / 2, VIEW.height / 2);
}

/** 指の位置を、横幅 400 の座標に直す */
export function worldPoint(scene: Phaser.Scene, pointer: Phaser.Input.Pointer): { x: number; y: number } {
  const p = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
  return { x: p.x, y: p.y };
}

export const FONT =
  '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", "Meiryo", system-ui, sans-serif';

export const COLORS = {
  ink: '#1d2b3a',
  sub: '#5b6b7c',
  accent: '#f28c28',
  danger: '#e0483a',
  gold: '#d99a00',
};

export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  opts: { color?: string; bold?: boolean; originX?: number; originY?: number; align?: 'left' | 'center' | 'right' } = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color: opts.color ?? COLORS.ink,
    fontStyle: opts.bold ? 'bold' : 'normal',
    align: opts.align ?? 'center',
    resolution: VIEW.zoom,
  });
  t.setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5);
  return t;
}

/** 角の丸いボタン。押して離したら onTap */
export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onTap: () => void,
  style: { fill: number; text: string; stroke?: number; size?: number },
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.12);
  g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
  g.fillStyle(style.fill, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  if (style.stroke !== undefined) {
    g.lineStyle(3, style.stroke, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  }
  const t = addText(scene, 0, 0, label, style.size ?? 24, { color: style.text, bold: true });
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.96));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    onTap();
  });
  return c;
}

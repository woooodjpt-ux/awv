// プレイ画面。描くことと入力だけ。ゲームの計算は src/game/sim.ts。
// 操作：指を置いたところから左右にずらすと、その向きに曲がる（離すとまっすぐ）。すばやくタップでジャンプ。
// パソコン：← → で曲がる、スペースでジャンプ。

import Phaser from 'phaser';
import { autopilot } from '../game/autopilot.ts';
import { CONFIG } from '../game/config.ts';
import { generateCourse, type Course, type Obstacle } from '../game/course.ts';
import { createSim, stepSim, type SimEvent, type SimState } from '../game/sim.ts';
import { setDebug } from './debug.ts';
import { drawPlayer, drawRock, drawTree, PALETTE } from './draw.ts';
import type { ResultData } from './ResultScene.ts';
import { addText, COLORS, setupCamera, VIEW, worldPoint } from './view.ts';

export interface PlayData {
  seed: number;
  startDistance: number;
  auto: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
  ground: boolean;
}

export class PlayScene extends Phaser.Scene {
  private playData!: PlayData;
  private course!: Course;
  private sim!: SimState;
  private acc = 0;
  private prevX = 0;
  private prevY = 0;
  /** 1m あたりの画素数 */
  private ppm = 20;
  /** YUUDAI を置く画面の高さ */
  private playerY = 0;
  private bg!: Phaser.GameObjects.Graphics;
  private back!: Phaser.GameObjects.Graphics;
  private front!: Phaser.GameObjects.Graphics;
  private shadowG!: Phaser.GameObjects.Graphics;
  private playerG!: Phaser.GameObjects.Graphics;
  private distText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private goalText!: Phaser.GameObjects.Text;
  private trail: TrailPoint[] = [];
  private finishing = false;

  // 入力
  private pointerId: number | null = null;
  private anchorX = 0;
  private curX = 0;
  private downX = 0;
  private downY = 0;
  private downAt = 0;
  private maxMove = 0;
  private jumpQueued = false;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('Play');
  }

  init(data: PlayData): void {
    this.playData = data;
    this.acc = 0;
    this.trail = [];
    this.finishing = false;
    this.pointerId = null;
    this.jumpQueued = false;
  }

  create(): void {
    setupCamera(this);
    this.ppm = VIEW.width / CONFIG.view.viewWidthMeters;
    this.playerY = VIEW.height * CONFIG.view.playerScreenY;
    this.course = generateCourse(this.playData.seed);
    this.sim = createSim(this.course, { startDistance: this.playData.startDistance });
    this.prevX = this.sim.x;
    this.prevY = this.sim.y;

    this.bg = this.add.graphics().setDepth(0);
    this.back = this.add.graphics().setDepth(1);
    this.shadowG = this.add.graphics().setDepth(2);
    this.playerG = this.add.graphics().setDepth(3);
    drawPlayer(this.playerG, this.ppm);
    this.front = this.add.graphics().setDepth(4);
    this.goalText = addText(this, VIEW.width / 2, -100, 'GOAL', 34, { bold: true, color: COLORS.danger }).setDepth(1);

    const hud = this.add.graphics().setDepth(10);
    hud.fillStyle(0xffffff, 0.8);
    hud.fillRect(0, 0, VIEW.width, 48);
    this.distText = addText(this, 16, 24, '', 24, { bold: true, originX: 0 }).setDepth(11);
    this.scoreText = addText(this, VIEW.width - 16, 24, '', 24, { bold: true, originX: 1 }).setDepth(11);
    if (this.playData.auto) addText(this, VIEW.width / 2, 68, '自動操縦', 16, { color: COLORS.sub }).setDepth(11);

    this.setupInput();
    this.updateHud();
    this.renderWorld(this.sim.x, this.sim.y);

    const self = this;
    setDebug({
      scene: 'Play',
      seed: this.playData.seed,
      auto: this.playData.auto,
      get sim() {
        return { ...self.sim };
      },
      get fps() {
        return self.game.loop.actualFps;
      },
    });
  }

  update(_time: number, delta: number): void {
    const s = this.sim;
    const dt = CONFIG.sim.dt;
    if (!s.finished) {
      // 計算はいつも同じ刻みで進める（同じ操作なら同じ結果になるように）
      this.acc += Math.min(delta, 100) / 1000;
      const steer = this.readSteer();
      while (this.acc >= dt && !s.finished) {
        this.prevX = s.x;
        this.prevY = s.y;
        const input = this.playData.auto ? autopilot(s, this.course) : { steer, jump: this.jumpQueued };
        this.jumpQueued = false;
        for (const e of stepSim(s, this.course, input)) this.onEvent(e);
        this.acc -= dt;
        this.recordTrail();
      }
    }
    // 計算のコマのあいだを、なめらかにつないで描く
    const a = s.finished ? 1 : this.acc / dt;
    this.renderWorld(this.prevX + (s.x - this.prevX) * a, this.prevY + (s.y - this.prevY) * a);
    this.updateHud();
  }

  private setupInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.pointerId !== null) return; // 指1本だけ
      const w = worldPoint(this, p);
      this.pointerId = p.id;
      this.anchorX = w.x;
      this.curX = w.x;
      this.downX = w.x;
      this.downY = w.y;
      this.downAt = performance.now();
      this.maxMove = 0;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointerId) return;
      const w = worldPoint(this, p);
      this.curX = w.x;
      this.maxMove = Math.max(this.maxMove, Math.hypot(w.x - this.downX, w.y - this.downY));
    });
    const release = (p: Phaser.Input.Pointer): void => {
      if (p.id !== this.pointerId) return;
      const held = performance.now() - this.downAt;
      if (held <= CONFIG.input.tapMaxTime && this.maxMove <= CONFIG.input.tapMaxMove) this.jumpQueued = true;
      this.pointerId = null;
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      kb.on('keydown-SPACE', () => {
        this.jumpQueued = true;
      });
    }
  }

  /** -1〜1。指を置いた位置からのずれで決める。ずらしすぎたら基準も一緒に動かす（逆へすぐ切り返せるように） */
  private readSteer(): number {
    if (this.pointerId !== null) {
      const R = CONFIG.input.dragRange;
      let dx = this.curX - this.anchorX;
      if (dx > R) {
        this.anchorX = this.curX - R;
        dx = R;
      } else if (dx < -R) {
        this.anchorX = this.curX + R;
        dx = -R;
      }
      return dx / R;
    }
    let k = 0;
    if (this.cursors?.left.isDown) k -= 1;
    if (this.cursors?.right.isDown) k += 1;
    return k;
  }

  private onEvent(e: SimEvent): void {
    if (e.type === 'crash') {
      this.showCrash(e.penalty);
    } else if (e.type === 'goal') {
      this.finish();
    }
  }

  private showCrash(penalty: number): void {
    const px = VIEW.width / 2 + this.sim.x * this.ppm;
    const py = this.playerY;
    const t = addText(this, px, py - 44, penalty > 0 ? `-${penalty}` : 'ドン！', 30, { bold: true, color: COLORS.danger });
    t.setDepth(12);
    this.tweens.add({ targets: t, y: py - 100, alpha: 0, duration: 900, ease: 'Cubic.out', onComplete: () => t.destroy() });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const c = this.add.circle(px, py, 4 + (i % 3), 0xffffff).setStrokeStyle(1, 0xc3d2e1).setDepth(5);
      this.tweens.add({
        targets: c,
        x: px + Math.cos(ang) * 36,
        y: py + Math.sin(ang) * 24,
        alpha: 0,
        scale: 0.4,
        duration: 500,
        ease: 'Quad.out',
        onComplete: () => c.destroy(),
      });
    }
    this.cameras.main.shake(120, 0.005);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(50);
  }

  private finish(): void {
    if (this.finishing) return;
    this.finishing = true;
    const msg = addText(this, VIEW.width / 2, VIEW.height * 0.55, 'ゴール！', 56, { bold: true, color: COLORS.accent });
    msg.setDepth(12).setScale(0.5);
    this.tweens.add({ targets: msg, scale: 1, duration: 300, ease: 'Back.out' });
    const s = this.sim;
    const result: ResultData = {
      score: s.score,
      distance: s.meters,
      crashes: s.crashes,
      seed: this.playData.seed,
      practice: this.playData.auto || this.playData.startDistance > 0,
      play: this.playData,
    };
    this.time.delayedCall(1300, () => this.scene.start('Result', result));
  }

  private recordTrail(): void {
    const s = this.sim;
    const last = this.trail[this.trail.length - 1];
    if (!last || s.y - last.y >= 0.35) this.trail.push({ x: s.x, y: s.y, ground: s.air <= 0 && s.stun <= 0 });
    while (this.trail.length > 0 && s.y - this.trail[0].y > 16) this.trail.shift();
  }

  private updateHud(): void {
    this.distText.setText(`${this.sim.meters} m`);
    this.scoreText.setText(`スコア ${this.sim.score}`);
  }

  /** (px, py) は YUUDAI の位置（m） */
  private renderWorld(px: number, py: number): void {
    const W = VIEW.width;
    const H = VIEW.height;
    const s = this.ppm;
    const cx = W / 2;
    const hw = this.course.halfWidth;
    const toY = (wy: number): number => this.playerY + (wy - py) * s;
    // 画面に入る範囲（木は上へ伸びるので、画面の下の少し先まで描く）
    const yTop = py - this.playerY / s - 2;
    const yBottom = py + (H - this.playerY) / s + 4;

    const g = this.bg;
    g.clear();
    g.fillStyle(PALETTE.snowOutside, 1);
    g.fillRect(0, 0, W, H);
    g.fillStyle(PALETTE.snow, 1);
    g.fillRect(cx - hw * s, 0, hw * 2 * s, H);

    // 雪のつぶ（流れていくので速さが分かる）
    g.fillStyle(PALETTE.speckle, 1);
    const rowGap = 1.6;
    for (let k = Math.floor(yTop / rowGap); k * rowGap < yBottom; k++) {
      g.fillEllipse(cx + (hash(k) * 2 - 1) * (hw + 1) * s, toY(k * rowGap), 7, 2.5);
      g.fillEllipse(cx + (hash(k + 7919) * 2 - 1) * (hw + 1) * s, toY(k * rowGap + 0.8), 4, 2);
    }

    // すべったあと
    g.lineStyle(0.3 * s, PALETTE.trail, 1);
    const trail = this.trail;
    for (let k = 1; k < trail.length; k++) {
      const p0 = trail[k - 1];
      const p1 = trail[k];
      if (p0.ground && p1.ground) g.lineBetween(cx + p0.x * s, toY(p0.y), cx + p1.x * s, toY(p1.y));
    }
    const lastT = trail[trail.length - 1];
    if (lastT && lastT.ground && this.sim.air <= 0) g.lineBetween(cx + lastT.x * s, toY(lastT.y), cx + px * s, toY(py));

    // コースの端の柵
    g.lineStyle(2, PALETTE.fenceRope, 1);
    g.lineBetween(cx - hw * s, 0, cx - hw * s, H);
    g.lineBetween(cx + hw * s, 0, cx + hw * s, H);
    g.fillStyle(PALETTE.fencePost, 1);
    const postGap = 4;
    for (let k = Math.floor(yTop / postGap); k * postGap < yBottom; k++) {
      const sy = toY(k * postGap);
      g.fillRect(cx - hw * s - 2.5, sy - 12, 5, 14);
      g.fillRect(cx + hw * s - 2.5, sy - 12, 5, 14);
    }

    // ゴール
    const gy = toY(this.course.goalDistance);
    if (gy > -80 && gy < H + 80) {
      const sq = 0.5 * s;
      const left = cx - hw * s;
      const right = cx + hw * s;
      for (let i = 0; left + i * sq < right; i++) {
        for (let j = 0; j < 2; j++) {
          g.fillStyle((i + j) % 2 === 0 ? 0x1d2b3a : 0xffffff, 1);
          g.fillRect(left + i * sq, gy - sq + j * sq, Math.min(sq, right - (left + i * sq)), sq);
        }
      }
      this.goalText.setPosition(cx, gy - 44).setVisible(true);
    } else {
      this.goalText.setVisible(false);
    }

    // 障害物：YUUDAI より上（奥）にあるものは後ろ、下（手前）にあるものは前に描く
    this.back.clear();
    this.front.clear();
    const obs = this.course.obstacles;
    for (let i = lowerBound(obs, yTop); i < obs.length && obs[i].y <= yBottom; i++) {
      const o = obs[i];
      const layer = o.y < py ? this.back : this.front;
      if (o.kind === 'tree') drawTree(layer, cx + o.x * s, toY(o.y), s, o.r);
      else drawRock(layer, cx + o.x * s, toY(o.y), s, o.r);
    }

    // YUUDAI
    const sim = this.sim;
    const sx = cx + px * s;
    const jumpP = sim.air > 0 ? 1 - sim.air / CONFIG.player.jumpDuration : 0;
    const arc = Math.sin(Math.PI * jumpP);
    const lift = arc * CONFIG.player.jumpHeight * s;
    this.shadowG.clear();
    this.shadowG.fillStyle(PALETTE.shadow, 0.35 - arc * 0.15);
    this.shadowG.fillEllipse(sx + 3 + lift * 0.4, this.playerY + 8, 26 - arc * 6, 10 - arc * 2);
    this.playerG.setPosition(sx, this.playerY - lift);
    this.playerG.setScale(1 + 0.25 * arc);
    if (sim.stun > 0) {
      // 転んだ：くるっと回る
      this.playerG.setRotation((1 - sim.stun / CONFIG.player.crashStun) * Math.PI * 2);
    } else {
      // 曲がる向きに体を傾ける
      const lean = Math.atan2(sim.vx, Math.max(sim.speed, 1));
      this.playerG.setRotation(-Phaser.Math.Clamp(lean * 1.1, -0.75, 0.75));
    }
    const blinking = sim.invuln > 0 && sim.stun <= 0 && Math.floor(sim.t * 12) % 2 === 1;
    this.playerG.setAlpha(blinking ? 0.35 : 1);
  }
}

/** y がこの値以上になる最初の障害物の番号 */
function lowerBound(obs: readonly Obstacle[], y: number): number {
  let lo = 0;
  let hi = obs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (obs[mid].y < y) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** 飾り用の、決まった番号から 0〜1 の数を作る */
function hash(k: number): number {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

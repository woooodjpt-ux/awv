// 1コマずつ進めるゲームの状態。Phaser を使わないので、画面なしでも動く。
// 入力（どれだけ曲がるか・跳ぶか）を渡すと、状態を1コマ分進めて、起きたこと（ジャンプ・ぶつかった・ゴール）を返す。

import { CONFIG } from './config.ts';
import { clamp, pathXAt, type Course } from './course.ts';
import { distancePoints, scoreAfterCrash, type ScoreConfig } from './scoring.ts';

export interface SimInput {
  /** -1（左いっぱい）〜 1（右いっぱい）。0 でまっすぐ */
  readonly steer: number;
  /** このコマでジャンプしたいか */
  readonly jump: boolean;
}

export type SimEvent =
  | { readonly type: 'jump' }
  | { readonly type: 'land' }
  | { readonly type: 'crash'; readonly obstacleIndex: number; readonly penalty: number }
  | { readonly type: 'goal' };

export interface SimOptions {
  /** この距離から始める（確かめ用。URL の ?start=） */
  readonly startDistance?: number;
  /** 速さをずっとこの値にする（確かめ用） */
  readonly speedOverride?: number;
}

export interface SimState {
  /** 始まってからの時間（秒） */
  t: number;
  x: number;
  y: number;
  vx: number;
  /** 下る速さ（m/秒） */
  speed: number;
  /** 着地までの残り時間。0 より大きければ空中 */
  air: number;
  /** 転んで操作できない残り時間 */
  stun: number;
  /** もう一度ぶつからない残り時間 */
  invuln: number;
  score: number;
  crashes: number;
  jumps: number;
  /** 点にした距離（m、整数） */
  meters: number;
  finished: boolean;
  readonly startDistance: number;
  readonly speedOverride: number | null;
  /** 当たりを調べ始める障害物の番号（速くするため） */
  cursor: number;
}

export type PlayerConfig = { readonly [K in keyof typeof CONFIG.player]: number };

/** 距離 y での速さの目標 */
export function targetSpeedAt(y: number, goalDistance: number, cfg: PlayerConfig = CONFIG.player): number {
  const t = clamp(y / goalDistance, 0, 1);
  return cfg.speedStart + (cfg.speedEnd - cfg.speedStart) * Math.pow(t, cfg.speedCurve);
}

/** 横へ動ける最大の速さ */
export function maxLateralSpeed(speed: number, cfg: PlayerConfig = CONFIG.player): number {
  return Math.max(cfg.lateralMin, speed * cfg.lateralRatio);
}

export function createSim(course: Course, opts: SimOptions = {}, cfg: PlayerConfig = CONFIG.player): SimState {
  const start = clamp(Math.floor(opts.startDistance ?? 0), 0, course.goalDistance - 1);
  const speedOverride = opts.speedOverride ?? null;
  let cursor = 0;
  while (cursor < course.obstacles.length && course.obstacles[cursor].y < start - 5) cursor++;
  return {
    t: 0,
    x: pathXAt(course.path, start),
    y: start,
    vx: 0,
    speed: speedOverride ?? targetSpeedAt(start, course.goalDistance, cfg),
    air: 0,
    stun: 0,
    invuln: 0,
    score: 0,
    crashes: 0,
    jumps: 0,
    meters: start,
    finished: false,
    startDistance: start,
    speedOverride,
    cursor,
  };
}

const NO_EVENTS: readonly SimEvent[] = Object.freeze([]);

export function stepSim(
  s: SimState,
  course: Course,
  input: SimInput,
  cfg: PlayerConfig = CONFIG.player,
  scoreCfg: ScoreConfig = CONFIG.score,
  dt: number = CONFIG.sim.dt,
): readonly SimEvent[] {
  if (s.finished) return NO_EVENTS;
  let events: SimEvent[] | null = null;
  const emit = (e: SimEvent): void => {
    (events ??= []).push(e);
  };
  s.t += dt;

  // 速さ：転んでいる間は加速しない。そのあとは目標の速さまで戻る
  const target = s.speedOverride ?? targetSpeedAt(s.y, course.goalDistance, cfg);
  if (s.stun <= 0) {
    s.speed = s.speed < target ? Math.min(target, s.speed + cfg.accel * dt) : target;
  }

  // ジャンプ：地面にいて、転んでいないときだけ
  if (input.jump && s.air <= 0 && s.stun <= 0) {
    s.air = cfg.jumpDuration;
    s.jumps++;
    emit({ type: 'jump' });
  }

  // 横の動き：空中では向きを変えられない（あとで技を入れるため）
  if (s.stun > 0) {
    s.vx = approach(s.vx, 0, dt, cfg.steerResponse);
  } else if (s.air <= 0) {
    const steer = clamp(input.steer, -1, 1);
    s.vx = approach(s.vx, steer * maxLateralSpeed(s.speed, cfg), dt, cfg.steerResponse);
  }
  s.x += s.vx * dt;

  // 柵：それ以上外へは出られない
  const limit = course.halfWidth - cfg.radius;
  if (s.x > limit) {
    s.x = limit;
    if (s.vx > 0) s.vx = 0;
  } else if (s.x < -limit) {
    s.x = -limit;
    if (s.vx < 0) s.vx = 0;
  }

  s.y += s.speed * dt;

  if (s.air > 0) {
    s.air -= dt;
    if (s.air <= 0) {
      s.air = 0;
      emit({ type: 'land' });
    }
  }
  if (s.stun > 0) s.stun = Math.max(0, s.stun - dt);
  if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

  // 距離の点
  const m = Math.floor(Math.min(s.y, course.goalDistance));
  if (m > s.meters) {
    s.score += distancePoints(s.meters, m, scoreCfg);
    s.meters = m;
  }

  // ぶつかった：減点して、少し遅くなって、すぐ滑りに戻る
  if (s.invuln <= 0) {
    const hit = findHit(s, course, cfg);
    if (hit >= 0) {
      const before = s.score;
      s.score = scoreAfterCrash(s.score, scoreCfg);
      s.crashes++;
      s.stun = cfg.crashStun;
      s.invuln = cfg.crashInvuln;
      s.speed *= cfg.crashSpeedKeep;
      s.air = 0;
      s.vx = 0;
      emit({ type: 'crash', obstacleIndex: hit, penalty: before - s.score });
    }
  }

  if (s.y >= course.goalDistance) {
    s.y = course.goalDistance;
    s.finished = true;
    emit({ type: 'goal' });
  }
  return events ?? NO_EVENTS;
}

/** いま重なっている障害物の番号。なければ -1。空中なら岩は飛び越える */
function findHit(s: SimState, course: Course, cfg: PlayerConfig): number {
  const obs = course.obstacles;
  const window = 3;
  while (s.cursor < obs.length && obs[s.cursor].y < s.y - window) s.cursor++;
  for (let i = s.cursor; i < obs.length; i++) {
    const o = obs[i];
    if (o.y > s.y + window) break;
    if (o.kind === 'rock' && s.air > 0) continue;
    const rr = o.r + cfg.radius;
    const dx = o.x - s.x;
    const dy = o.y - s.y;
    if (dx * dx + dy * dy < rr * rr) return i;
  }
  return -1;
}

function approach(v: number, target: number, dt: number, tau: number): number {
  return v + (target - v) * Math.min(1, dt / tau);
}

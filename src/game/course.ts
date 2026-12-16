// コースと障害物を作る。
// まず「必ず通れる道」を1本引き、その道の幅の中には障害物を置かない。
// 道の曲がり具合は、いちばん速いときでも曲がりきれる量に抑えてある（config の pathMaxSlope）。

import { CONFIG } from './config.ts';
import { createRng, type Rng } from './rng.ts';

export type ObstacleKind = 'tree' | 'rock';

export interface Obstacle {
  readonly kind: ObstacleKind;
  readonly x: number;
  readonly y: number;
  /** 当たり判定の半径 */
  readonly r: number;
}

export interface PathPoint {
  readonly x: number;
  readonly y: number;
}

export interface Course {
  readonly seed: number;
  readonly goalDistance: number;
  readonly halfWidth: number;
  /** y の小さい順 */
  readonly obstacles: readonly Obstacle[];
  /** 必ず通れる道の折れ目。y の小さい順で、ゴールの先まで続く */
  readonly path: readonly PathPoint[];
  readonly corridorWidth: number;
}

export type CourseConfig = { readonly [K in keyof typeof CONFIG.course]: number };

export function generateCourse(seed: number, cfg: CourseConfig = CONFIG.course): Course {
  const rng = createRng(seed);
  const path = buildPath(rng, cfg);
  const obstacles = placeObstacles(rng, cfg, path);
  return {
    seed,
    goalDistance: cfg.goalDistance,
    halfWidth: cfg.halfWidth,
    obstacles,
    path,
    corridorWidth: cfg.corridorWidth,
  };
}

/** 距離 y のあたりの障害物の数（100mあたり） */
export function densityAt(y: number, cfg: CourseConfig = CONFIG.course): number {
  if (y < cfg.easyUntil) return cfg.densityEasy;
  const t = clamp((y - cfg.easyUntil) / (cfg.goalDistance - cfg.easyUntil), 0, 1);
  return cfg.densityStart + (cfg.densityEnd - cfg.densityStart) * t;
}

/** 必ず通れる道の、距離 y での横の位置 */
export function pathXAt(path: readonly PathPoint[], y: number): number {
  const first = path[0];
  const last = path[path.length - 1];
  if (y <= first.y) return first.x;
  if (y >= last.y) return last.x;
  // y をはさむ2点を探す
  let lo = 0;
  let hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].y <= y) lo = mid;
    else hi = mid;
  }
  const a = path[lo];
  const b = path[hi];
  const t = (y - a.y) / (b.y - a.y);
  return a.x + (b.x - a.x) * t;
}

function buildPath(rng: Rng, cfg: CourseConfig): PathPoint[] {
  const limit = cfg.halfWidth - cfg.corridorWidth / 2 - cfg.corridorEdgeMargin;
  const points: PathPoint[] = [{ x: 0, y: 0 }];
  let x = 0;
  // スタートしてしばらくは、まっすぐ
  let y = cfg.startClear / 2;
  points.push({ x, y });
  const endY = cfg.goalDistance + 100;
  while (y < endY) {
    const len = rng.range(cfg.pathSegmentMin, cfg.pathSegmentMax);
    const maxDx = len * cfg.pathMaxSlope;
    x = clamp(x + rng.range(-maxDx, maxDx), -limit, limit);
    y += len;
    points.push({ x, y });
  }
  return points;
}

function placeObstacles(rng: Rng, cfg: CourseConfig, path: readonly PathPoint[]): Obstacle[] {
  const obstacles: Obstacle[] = [];
  const end = cfg.goalDistance - cfg.goalClear;
  let y = cfg.startClear;
  for (;;) {
    y += (100 / densityAt(y, cfg)) * rng.range(0.5, 1.5);
    if (y > end) break;
    for (let attempt = 0; attempt < 8; attempt++) {
      const kind: ObstacleKind = rng.next() < cfg.treeRatio ? 'tree' : 'rock';
      const r = kind === 'tree' ? cfg.treeRadius : cfg.rockRadius;
      const x = rng.range(-cfg.halfWidth + r, cfg.halfWidth - r);
      if (blocksCorridor(path, cfg, x, y, r)) continue;
      if (overlapsOthers(obstacles, cfg, x, y, r)) continue;
      obstacles.push({ kind, x, y, r });
      break;
    }
  }
  return obstacles;
}

/** 必ず通れる道の幅に、少しでもかかるか */
export function blocksCorridor(
  path: readonly PathPoint[],
  cfg: Pick<CourseConfig, 'corridorWidth'>,
  x: number,
  y: number,
  r: number,
): boolean {
  const half = cfg.corridorWidth / 2 + r;
  for (const dy of [-r, -r / 2, 0, r / 2, r]) {
    if (Math.abs(x - pathXAt(path, y + dy)) < half) return true;
  }
  return false;
}

function overlapsOthers(obstacles: readonly Obstacle[], cfg: CourseConfig, x: number, y: number, r: number): boolean {
  const reach = r + Math.max(cfg.treeRadius, cfg.rockRadius) + cfg.obstacleSpacing;
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (o.y < y - reach) break;
    if (Math.hypot(o.x - x, o.y - y) < r + o.r + cfg.obstacleSpacing) return true;
  }
  return false;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

// 自動操縦。コースの「必ず通れる道」を、プレイヤーと同じ動きの決まりで追いかける。
// これでぶつからずにゴールできれば、その道が本当に通れる（障害物が道に入っていない・曲がりきれる）ことの確かめになる。

import { CONFIG } from './config.ts';
import { clamp, pathXAt, type Course } from './course.ts';
import { maxLateralSpeed, type PlayerConfig, type SimInput, type SimState } from './sim.ts';

export type AutopilotConfig = { readonly [K in keyof typeof CONFIG.autopilot]: number };

export function autopilot(
  s: SimState,
  course: Course,
  cfg: AutopilotConfig = CONFIG.autopilot,
  pcfg: PlayerConfig = CONFIG.player,
): SimInput {
  // 少し先の道の位置へ、そこに着くころちょうど重なるように横へ動く
  const look = Math.max(cfg.lookaheadMin, s.speed * cfg.lookaheadTime);
  const targetX = pathXAt(course.path, s.y + look);
  const desiredVx = ((targetX - s.x) * s.speed) / look;
  return { steer: clamp(desiredVx / maxLateralSpeed(s.speed, pcfg), -1, 1), jump: false };
}

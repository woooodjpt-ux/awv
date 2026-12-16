// 点の計算。ルールの形は CLAUDE.md の「変えてはいけないこと」のとおり。
// 数字は config.ts の score で調整する。

import { CONFIG } from './config.ts';

export type ScoreConfig = { readonly [K in keyof typeof CONFIG.score]: number };

/** prevMeters から newMeters まで進んだ分の距離の点 */
export function distancePoints(prevMeters: number, newMeters: number, cfg: ScoreConfig = CONFIG.score): number {
  return Math.max(0, newMeters - prevMeters) * cfg.pointsPerMeter;
}

/** ぶつかったあとの点。0 より下にはならない */
export function scoreAfterCrash(score: number, cfg: ScoreConfig = CONFIG.score): number {
  return Math.max(0, score - cfg.crashPenalty);
}

// URL で状態を指定する（確かめ用）。
//   ?seed=12      … コースの番号を決める
//   ?start=1500   … 1500m 地点から始める（記録はしない）
//   ?auto=1       … 自動操縦で滑る（記録はしない）

export interface UrlParams {
  readonly seed: number | null;
  readonly start: number;
  readonly auto: boolean;
}

export function readParams(search: string): UrlParams {
  const q = new URLSearchParams(search);
  const seedRaw = q.get('seed');
  const seed = seedRaw !== null && /^\d{1,9}$/.test(seedRaw) ? Number(seedRaw) : null;
  const startRaw = Number(q.get('start') ?? '0');
  const start = Number.isFinite(startRaw) ? Math.min(Math.max(Math.floor(startRaw), 0), 1990) : 0;
  return { seed, start, auto: q.get('auto') === '1' };
}

export const PARAMS: UrlParams = readParams(typeof window === 'undefined' ? '' : window.location.search);

/** 次に滑るコースの番号。URL で決めていなければ毎回ちがう番号 */
export function nextSeed(): number {
  return PARAMS.seed ?? 1 + Math.floor(Math.random() * 999_999);
}

/** 確かめ用の走り（記録しない）かどうか */
export function isPracticeRun(): boolean {
  return PARAMS.auto || PARAMS.start > 0;
}

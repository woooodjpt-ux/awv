// シード付きの乱数。同じシードなら、いつ・どこで動かしても同じ並びになる。
// mulberry32 という小さな計算方法を使う。

export interface Rng {
  /** 0 以上 1 未満 */
  next(): number;
  /** min 以上 max 未満 */
  range(min: number, max: number): number;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
  };
}

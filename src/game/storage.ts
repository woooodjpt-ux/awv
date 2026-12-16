// 保存（ブラウザの中）。キーの名前は変えない。変えると、保存したデータが消える。

export const STORAGE_KEYS = {
  best: 'awv_best',
  name: 'awv_name',
  color: 'awv_color',
} as const;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStore(): KeyValueStore | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    // 保存が禁止されているブラウザ（プライベートモードなど）
    return null;
  }
}

/** 自己ベスト。まだなければ 0 */
export function loadBest(store: KeyValueStore | null = browserStore()): number {
  if (!store) return 0;
  try {
    const v = Number.parseInt(store.getItem(STORAGE_KEYS.best) ?? '', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

/** 今回の点を記録する。自己ベストを超えたときだけ保存する */
export function recordScore(
  score: number,
  store: KeyValueStore | null = browserStore(),
): { best: number; isNewBest: boolean } {
  const prev = loadBest(store);
  const s = Math.max(0, Math.floor(score));
  if (s > prev) {
    try {
      store?.setItem(STORAGE_KEYS.best, String(s));
    } catch {
      // 保存できなくても遊びは続ける
    }
    return { best: s, isNewBest: true };
  }
  return { best: prev, isNewBest: false };
}

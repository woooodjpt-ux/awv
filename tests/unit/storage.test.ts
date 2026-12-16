import { describe, expect, it } from 'vitest';
import { loadBest, recordScore, STORAGE_KEYS, type KeyValueStore } from '../../src/game/storage.ts';

function memoryStore(init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('storage', () => {
  it('保存キーの名前は変えない', () => {
    expect(STORAGE_KEYS).toEqual({ best: 'awv_best', name: 'awv_name', color: 'awv_color' });
  });

  it('まだ記録がなければ 0、おかしな値も 0', () => {
    expect(loadBest(memoryStore())).toBe(0);
    expect(loadBest(memoryStore({ awv_best: 'abc' }))).toBe(0);
    expect(loadBest(memoryStore({ awv_best: '-5' }))).toBe(0);
    expect(loadBest(null)).toBe(0);
  });

  it('自己ベストを超えたときだけ保存する', () => {
    const store = memoryStore({ awv_best: '1500' });
    expect(recordScore(1200, store)).toEqual({ best: 1500, isNewBest: false });
    expect(store.data.awv_best).toBe('1500');
    expect(recordScore(1500, store)).toEqual({ best: 1500, isNewBest: false });
    expect(recordScore(1800, store)).toEqual({ best: 1800, isNewBest: true });
    expect(store.data.awv_best).toBe('1800');
    expect(loadBest(store)).toBe(1800);
  });

  it('保存できないブラウザでも止まらない', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadBest(broken)).toBe(0);
    expect(recordScore(500, broken)).toEqual({ best: 500, isNewBest: true });
  });
});

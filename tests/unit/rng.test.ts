import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/game/rng.ts';

describe('rng', () => {
  it('同じシードなら同じ並び', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('違うシードなら違う並び', () => {
    const a = createRng(1);
    const b = createRng(2);
    const sa = Array.from({ length: 10 }, () => a.next());
    const sb = Array.from({ length: 10 }, () => b.next());
    expect(sa).not.toEqual(sb);
  });

  it('0 以上 1 未満、range は min 以上 max 未満', () => {
    const r = createRng(7);
    for (let i = 0; i < 10000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const w = r.range(-3, 5);
      expect(w).toBeGreaterThanOrEqual(-3);
      expect(w).toBeLessThan(5);
    }
  });
});

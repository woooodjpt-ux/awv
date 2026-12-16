import { describe, expect, it } from 'vitest';
import { distancePoints, scoreAfterCrash } from '../../src/game/scoring.ts';

describe('scoring', () => {
  it('距離は 1m で 1点', () => {
    expect(distancePoints(0, 1)).toBe(1);
    expect(distancePoints(10, 25)).toBe(15);
    expect(distancePoints(25, 10)).toBe(0);
  });

  it('ぶつかると 100点減点、0 より下にはならない', () => {
    expect(scoreAfterCrash(350)).toBe(250);
    expect(scoreAfterCrash(100)).toBe(0);
    expect(scoreAfterCrash(40)).toBe(0);
    expect(scoreAfterCrash(0)).toBe(0);
  });
});

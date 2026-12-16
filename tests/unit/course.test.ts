import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/game/config.ts';
import { blocksCorridor, generateCourse, pathXAt } from '../../src/game/course.ts';

const cfg = CONFIG.course;

describe('course', () => {
  it('同じシードなら同じコース', () => {
    expect(generateCourse(123)).toEqual(generateCourse(123));
  });

  it('違うシードなら違うコース', () => {
    expect(generateCourse(1).obstacles).not.toEqual(generateCourse(2).obstacles);
  });

  it('障害物は木と岩だけで、柵の内側にあり、y の小さい順に並ぶ', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const c = generateCourse(seed);
      let prevY = -Infinity;
      for (const o of c.obstacles) {
        expect(['tree', 'rock']).toContain(o.kind);
        expect(Math.abs(o.x) + o.r).toBeLessThanOrEqual(cfg.halfWidth + 1e-9);
        expect(o.y).toBeGreaterThanOrEqual(prevY);
        prevY = o.y;
      }
    }
  });

  it('スタート直後とゴール直前には障害物がない', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const o of generateCourse(seed).obstacles) {
        expect(o.y).toBeGreaterThan(cfg.startClear);
        expect(o.y).toBeLessThan(cfg.goalDistance - cfg.goalClear);
      }
    }
  });

  it('どの障害物も、必ず通れる道の幅にかからない', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const c = generateCourse(seed);
      for (const o of c.obstacles) {
        expect(blocksCorridor(c.path, cfg, o.x, o.y, o.r)).toBe(false);
      }
    }
  });

  it('必ず通れる道は、曲がりすぎず、柵の内側にあり、ゴールの先まで続く', () => {
    const limit = cfg.halfWidth - cfg.corridorWidth / 2;
    for (let seed = 1; seed <= 50; seed++) {
      const { path } = generateCourse(seed);
      expect(path[0].y).toBe(0);
      expect(path[path.length - 1].y).toBeGreaterThan(cfg.goalDistance);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        expect(b.y).toBeGreaterThan(a.y);
        expect(Math.abs(b.x - a.x) / (b.y - a.y)).toBeLessThanOrEqual(cfg.pathMaxSlope + 1e-9);
        expect(Math.abs(b.x)).toBeLessThanOrEqual(limit);
      }
    }
  });

  it('最初の易しい区間は、あとの区間より障害物が少ない', () => {
    let easy = 0;
    let late = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const o of generateCourse(seed).obstacles) {
        if (o.y < cfg.easyUntil) easy++;
        else if (o.y > cfg.goalDistance - 400) late++;
      }
    }
    const easyPer100 = easy / 20 / ((cfg.easyUntil - cfg.startClear) / 100);
    const latePer100 = late / 20 / ((400 - cfg.goalClear) / 100);
    expect(easyPer100).toBeLessThan(latePer100 / 2);
  });

  it('pathXAt は折れ目のあいだをまっすぐつなぐ', () => {
    const path = [
      { x: 0, y: 0 },
      { x: 2, y: 10 },
      { x: -2, y: 30 },
    ];
    expect(pathXAt(path, -5)).toBe(0);
    expect(pathXAt(path, 5)).toBeCloseTo(1);
    expect(pathXAt(path, 20)).toBeCloseTo(0);
    expect(pathXAt(path, 99)).toBe(-2);
  });
});

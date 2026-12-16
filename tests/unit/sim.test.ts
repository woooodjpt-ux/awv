import { describe, expect, it } from 'vitest';
import { autopilot } from '../../src/game/autopilot.ts';
import { CONFIG } from '../../src/game/config.ts';
import { generateCourse, type Course, type Obstacle } from '../../src/game/course.ts';
import { createSim, stepSim, targetSpeedAt, type SimEvent, type SimInput, type SimState } from '../../src/game/sim.ts';

const STRAIGHT: SimInput = { steer: 0, jump: false };

function testCourse(obstacles: Obstacle[] = []): Course {
  return {
    seed: 0,
    goalDistance: CONFIG.course.goalDistance,
    halfWidth: CONFIG.course.halfWidth,
    obstacles,
    path: [
      { x: 0, y: 0 },
      { x: 0, y: 3000 },
    ],
    corridorWidth: CONFIG.course.corridorWidth,
  };
}

/** 条件を満たすまで進める。起きたことをすべて返す */
function runUntil(s: SimState, c: Course, done: (s: SimState) => boolean, input: SimInput = STRAIGHT): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < 200000 && !done(s) && !s.finished; i++) all.push(...stepSim(s, c, input));
  return all;
}

describe('sim', () => {
  it('まっすぐ滑ると 1m ごとに 1点', () => {
    const c = testCourse();
    const s = createSim(c);
    runUntil(s, c, (st) => st.y >= 123.5);
    expect(s.score).toBe(Math.floor(s.y));
  });

  it('障害物がなければ 2000m でゴールして 2000点、約2分', () => {
    const c = testCourse();
    const s = createSim(c);
    const events = runUntil(s, c, () => false);
    expect(s.finished).toBe(true);
    expect(s.y).toBe(2000);
    expect(s.score).toBe(2000);
    expect(events.filter((e) => e.type === 'goal')).toHaveLength(1);
    expect(s.t).toBeGreaterThan(100);
    expect(s.t).toBeLessThan(140);
    // ゴールのあとは進まない
    expect(stepSim(s, c, STRAIGHT)).toHaveLength(0);
  });

  it('だんだん速くなる', () => {
    const g = CONFIG.course.goalDistance;
    expect(targetSpeedAt(0, g)).toBe(CONFIG.player.speedStart);
    expect(targetSpeedAt(g, g)).toBe(CONFIG.player.speedEnd);
    let prev = 0;
    for (let y = 0; y <= g; y += 100) {
      const v = targetSpeedAt(y, g);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it('ぶつかると 100点減点して、そのまま続く', () => {
    const c = testCourse([{ kind: 'tree', x: 0, y: 300, r: CONFIG.course.treeRadius }]);
    const s = createSim(c);
    const events = runUntil(s, c, (st) => st.crashes > 0);
    const crash = events.find((e) => e.type === 'crash');
    expect(crash).toEqual({ type: 'crash', obstacleIndex: 0, penalty: 100 });
    expect(s.score).toBe(s.meters - 100);
    // 同じ木で何度もぶつからず、ゴールまで行ける
    runUntil(s, c, () => false);
    expect(s.crashes).toBe(1);
    expect(s.finished).toBe(true);
    expect(s.score).toBe(1900);
  });

  it('点は 0 より下にならない', () => {
    const c = testCourse([{ kind: 'rock', x: 0, y: 30, r: CONFIG.course.rockRadius }]);
    const s = createSim(c);
    const events = runUntil(s, c, (st) => st.crashes > 0);
    expect(s.score).toBe(0);
    const crash = events.find((e) => e.type === 'crash');
    expect(crash && crash.type === 'crash' && crash.penalty).toBeLessThan(100);
  });

  it('ぶつかっても 1秒以内に操作できるようになる', () => {
    const c = testCourse([{ kind: 'tree', x: 0, y: 100, r: CONFIG.course.treeRadius }]);
    const s = createSim(c);
    runUntil(s, c, (st) => st.crashes > 0);
    const crashedAt = s.t;
    const speedAfterCrash = s.speed;
    runUntil(s, c, (st) => st.stun <= 0);
    expect(s.t - crashedAt).toBeLessThanOrEqual(1);
    // 曲がる操作がすぐ効く
    const x0 = s.x;
    for (let i = 0; i < 30; i++) stepSim(s, c, { steer: 1, jump: false });
    expect(s.x).toBeGreaterThan(x0 + 0.5);
    // 遅くなったあと、また速くなる
    expect(speedAfterCrash).toBeLessThan(targetSpeedAt(100, 2000));
    runUntil(s, c, (st) => st.t > crashedAt + 3);
    // 速さの目標は1コマ前の位置で決まるので、ごくわずかにずれる
    expect(s.speed).toBeCloseTo(targetSpeedAt(s.y, 2000), 2);
  });

  it('ジャンプすると岩は飛び越えられる', () => {
    const c = testCourse([{ kind: 'rock', x: 0, y: 40, r: CONFIG.course.rockRadius }]);
    const s = createSim(c);
    runUntil(s, c, (st) => st.y >= 37);
    const events = [...stepSim(s, c, { steer: 0, jump: true })];
    expect(events).toContainEqual({ type: 'jump' });
    events.push(...runUntil(s, c, (st) => st.y > 45));
    expect(events).toContainEqual({ type: 'land' });
    expect(s.crashes).toBe(0);
  });

  it('木はジャンプしても越えられない', () => {
    const c = testCourse([{ kind: 'tree', x: 0, y: 40, r: CONFIG.course.treeRadius }]);
    const s = createSim(c);
    runUntil(s, c, (st) => st.y >= 37);
    stepSim(s, c, { steer: 0, jump: true });
    runUntil(s, c, (st) => st.y > 45);
    expect(s.crashes).toBe(1);
  });

  it('空中では向きを変えられず、着地するまで次のジャンプはできない', () => {
    const c = testCourse();
    const s = createSim(c);
    for (let i = 0; i < 60; i++) stepSim(s, c, { steer: 1, jump: false });
    stepSim(s, c, { steer: 1, jump: true });
    const vx = s.vx;
    expect(s.air).toBeGreaterThan(0);
    const events: SimEvent[] = [];
    for (let i = 0; i < 20; i++) events.push(...stepSim(s, c, { steer: -1, jump: true }));
    expect(s.vx).toBe(vx);
    expect(events.filter((e) => e.type === 'jump')).toHaveLength(0);
    expect(s.jumps).toBe(1);
  });

  it('柵より外へは出られない', () => {
    const c = testCourse();
    const s = createSim(c);
    for (let i = 0; i < 1000; i++) stepSim(s, c, { steer: 1, jump: false });
    expect(s.x).toBeCloseTo(c.halfWidth - CONFIG.player.radius, 9);
    for (let i = 0; i < 2000; i++) stepSim(s, c, { steer: -1, jump: false });
    expect(s.x).toBeCloseTo(-(c.halfWidth - CONFIG.player.radius), 9);
  });

  it('指を離すとまっすぐに戻る', () => {
    const c = testCourse();
    const s = createSim(c);
    for (let i = 0; i < 60; i++) stepSim(s, c, { steer: 1, jump: false });
    expect(s.vx).toBeGreaterThan(1);
    for (let i = 0; i < 60; i++) stepSim(s, c, STRAIGHT);
    expect(Math.abs(s.vx)).toBeLessThan(0.01);
  });

  it('同じコースと同じ操作なら、同じ結果', () => {
    const c = generateCourse(9);
    const play = (): SimState => {
      const s = createSim(c);
      for (let i = 0; i < 5000; i++) stepSim(s, c, { steer: Math.sin(i / 50), jump: i % 97 === 0 });
      return s;
    };
    expect(play()).toEqual(play());
  });

  it('?start= のように途中から始められる（点は 0 から）', () => {
    const c = generateCourse(3);
    const s = createSim(c, { startDistance: 1900 });
    expect(s.y).toBe(1900);
    expect(s.score).toBe(0);
    for (let i = 0; i < 100000 && !s.finished; i++) stepSim(s, c, autopilot(s, c));
    expect(s.finished).toBe(true);
    expect(s.score).toBe(100);
  });
});

describe('autopilot', () => {
  it('シード 1〜10 でぶつからずにゴールする', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const c = generateCourse(seed);
      const s = createSim(c);
      for (let i = 0; i < 100000 && !s.finished; i++) stepSim(s, c, autopilot(s, c));
      expect({ seed, finished: s.finished, crashes: s.crashes }).toEqual({ seed, finished: true, crashes: 0 });
    }
  });

  it('道の上に障害物があれば、ちゃんとぶつかる（確かめが甘くないこと）', () => {
    const c = generateCourse(5);
    const blocked: Course = {
      ...c,
      obstacles: [...c.obstacles, { kind: 'tree' as const, x: 0, y: 20, r: CONFIG.course.treeRadius }].sort((a, b) => a.y - b.y),
    };
    const s = createSim(blocked);
    for (let i = 0; i < 100000 && !s.finished; i++) stepSim(s, blocked, autopilot(s, blocked));
    expect(s.crashes).toBeGreaterThan(0);
  });
});

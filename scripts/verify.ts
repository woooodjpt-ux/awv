// 画面なしで何十回も滑って確かめる。
//   npm run verify                 … シード 1〜50
//   npm run verify -- --seeds 1-200
// 自動操縦で、ふつうの速さの変わり方と、速さを固定したとき（いちばん遅い・ふつう・いちばん速い）の両方を試す。
// 1回でもぶつかるか、ゴールできなければ失敗（終わりのコードが 1）。

import { autopilot } from '../src/game/autopilot.ts';
import { CONFIG } from '../src/game/config.ts';
import { generateCourse, pathXAt } from '../src/game/course.ts';
import { createSim, stepSim } from '../src/game/sim.ts';

interface RunResult {
  seed: number;
  goal: boolean;
  crashes: number;
  time: number;
  score: number;
  obstacles: number;
  /** 必ず通れる道からの、いちばん大きなずれ（m） */
  maxDeviation: number;
  /** 障害物の当たり判定まで、いちばん近づいたときの残りの距離（m） */
  minClearance: number;
}

interface Mode {
  label: string;
  speedOverride?: number;
}

function parseSeeds(argv: string[]): number[] {
  const i = argv.indexOf('--seeds');
  const spec = i >= 0 ? argv[i + 1] : '1-50';
  const m = /^(\d+)-(\d+)$/.exec(spec ?? '');
  if (!m) throw new Error(`--seeds は 1-50 のように書く（受け取った値: ${spec}）`);
  const out: number[] = [];
  for (let s = Number(m[1]); s <= Number(m[2]); s++) out.push(s);
  return out;
}

function run(seed: number, mode: Mode): RunResult {
  const course = generateCourse(seed);
  const s = createSim(course, { speedOverride: mode.speedOverride });
  const maxSteps = Math.ceil(course.goalDistance / 2 / CONFIG.sim.dt); // 2 m/秒 より遅いことはない
  let maxDeviation = 0;
  let minClearance = Infinity;
  for (let i = 0; i < maxSteps && !s.finished; i++) {
    stepSim(s, course, autopilot(s, course));
    maxDeviation = Math.max(maxDeviation, Math.abs(s.x - pathXAt(course.path, s.y)));
    for (let j = Math.max(0, s.cursor - 2); j < course.obstacles.length; j++) {
      const o = course.obstacles[j];
      if (o.y > s.y + 3) break;
      if (o.y < s.y - 3) continue;
      const gap = Math.hypot(o.x - s.x, o.y - s.y) - (o.r + CONFIG.player.radius);
      minClearance = Math.min(minClearance, gap);
    }
  }
  return {
    seed,
    goal: s.finished,
    crashes: s.crashes,
    time: s.t,
    score: s.score,
    obstacles: course.obstacles.length,
    maxDeviation,
    minClearance,
  };
}

const seeds = parseSeeds(process.argv.slice(2));
const p = CONFIG.player;
const modes: Mode[] = [
  { label: 'ふつう（だんだん速くなる）' },
  { label: `速さ固定 ${(p.speedStart * p.crashSpeedKeep).toFixed(0)} m/秒（転んだ直後の遅さ）`, speedOverride: p.speedStart * p.crashSpeedKeep },
  { label: `速さ固定 ${p.speedStart} m/秒（スタートの速さ）`, speedOverride: p.speedStart },
  { label: `速さ固定 ${p.speedEnd} m/秒（いちばん速い）`, speedOverride: p.speedEnd },
];

const corridorSlack = CONFIG.course.corridorWidth / 2 - p.radius;
let failed = false;
const started = Date.now();

console.log(`シード ${seeds[0]}〜${seeds[seeds.length - 1]}（${seeds.length}本）を自動操縦で滑ります\n`);
for (const mode of modes) {
  const results = seeds.map((seed) => run(seed, mode));
  const goals = results.filter((r) => r.goal).length;
  const crashes = results.reduce((a, r) => a + r.crashes, 0);
  const bad = results.filter((r) => !r.goal || r.crashes > 0);
  const times = results.map((r) => r.time);
  const maxDev = Math.max(...results.map((r) => r.maxDeviation));
  const minClr = Math.min(...results.map((r) => r.minClearance));
  const avgObs = results.reduce((a, r) => a + r.obstacles, 0) / results.length;
  const ok = bad.length === 0;
  if (!ok) failed = true;

  console.log(`${ok ? '✅' : '❌'} ${mode.label}`);
  console.log(`   ゴール ${goals}/${results.length}本、ぶつかった回数 合計 ${crashes}`);
  if (!mode.speedOverride) {
    const avg = times.reduce((a, t) => a + t, 0) / times.length;
    console.log(`   ゴールまでの時間 平均 ${avg.toFixed(1)}秒（${Math.min(...times).toFixed(1)}〜${Math.max(...times).toFixed(1)}秒）、障害物 平均 ${avgObs.toFixed(0)}個`);
  }
  console.log(`   道からのずれ 最大 ${maxDev.toFixed(2)} m（${corridorSlack.toFixed(2)} m までなら当たらない）、障害物にいちばん近づいたとき あと ${minClr.toFixed(2)} m`);
  for (const r of bad.slice(0, 10)) {
    console.log(`   ・シード ${r.seed}: ${r.goal ? 'ゴール' : 'ゴールできず'}、ぶつかった ${r.crashes}回`);
  }
  console.log('');
}

console.log(`かかった時間 ${((Date.now() - started) / 1000).toFixed(1)}秒`);
console.log(failed ? '結果：失敗あり' : '結果：すべてぶつからずにゴール');
process.exit(failed ? 1 : 0);

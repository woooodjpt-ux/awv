import { expect, test, type CDPSession, type Page } from '@playwright/test';

/** スクリーンショットの保存先。android と iphone で分ける */
function shot(name: string): string {
  return `test-results/screens/${test.info().project.name}-${name}.png`;
}

// どのテストでも、ページの中でエラーが起きたら失敗にする（エラーが起きるとゲームが止まるため）
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], 'ページの中でエラーが起きた').toEqual([]);
});

type Sim = { x: number; y: number; vx: number; air: number; jumps: number; crashes: number; score: number; finished: boolean };

async function waitScene(page: Page, name: string, timeout = 15_000): Promise<void> {
  await page.waitForFunction((n) => window.__awv?.scene === n, name, { timeout });
}

async function sim(page: Page): Promise<Sim> {
  return page.evaluate(() => window.__awv?.sim as Sim);
}

/** ゲームの座標（横幅 400）を、ページの座標に直す */
async function toPage(page: Page, lx: number, lyRatio: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([x, r]) => {
      const rect = document.querySelector('canvas')!.getBoundingClientRect();
      return { x: rect.left + (x / 400) * rect.width, y: rect.top + r * rect.height };
    },
    [lx, lyRatio] as const,
  );
}

/** 本物の指と同じ、タッチの出来事を送る */
async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
}

async function startFromTitle(page: Page, query = ''): Promise<void> {
  await page.goto(`./${query}`);
  await waitScene(page, 'Title');
  await page.touchscreen.tap(195, 500);
  await waitScene(page, 'Play');
}

test('タイトルが出て、タップで滑り始め、だんだん進む', async ({ page }) => {
  await page.goto('./');
  await waitScene(page, 'Title');
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot('1-title') });
  await page.touchscreen.tap(195, 500);
  await waitScene(page, 'Play');
  await page.waitForTimeout(1500);
  const s = await sim(page);
  expect(s.y).toBeGreaterThan(8);
  expect(s.score).toBeGreaterThan(8);
});

test('指を左右にスライドすると曲がり、スライドではジャンプしない', async ({ page, browserName }) => {
  // 指をすべらせる操作を送る方法（CDP）が Chromium にしかないため、iPhone の仕組みでは飛ばす。入力の処理は同じ
  test.skip(browserName !== 'chromium', '指をすべらせる操作は Chromium でだけ送れる');
  await startFromTitle(page, '?seed=7');
  const cdp = await page.context().newCDPSession(page);
  await page.waitForTimeout(200);
  const x0 = (await sim(page)).x;
  const p = await toPage(page, 200, 0.8);
  await touch(cdp, 'touchStart', p.x, p.y);
  for (let i = 1; i <= 6; i++) {
    await touch(cdp, 'touchMove', p.x + i * 10, p.y);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(400);
  const x1 = (await sim(page)).x;
  expect(x1).toBeGreaterThan(x0 + 1);
  for (let i = 1; i <= 12; i++) {
    await touch(cdp, 'touchMove', p.x + 60 - i * 10, p.y);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot('2-play') });
  const x2 = (await sim(page)).x;
  expect(x2).toBeLessThan(x1 - 1);
  await touch(cdp, 'touchEnd');
  await page.waitForTimeout(200);
  expect((await sim(page)).jumps).toBe(0);
  // ページがスクロールしたり拡大したりしていない
  const scroll = await page.evaluate(() => ({ y: window.scrollY, scale: window.visualViewport?.scale ?? 1 }));
  expect(scroll).toEqual({ y: 0, scale: 1 });
});

test('すばやくタップするとジャンプする', async ({ page }) => {
  await startFromTitle(page, '?seed=7');
  await page.waitForTimeout(300);
  // 画面の下のほう（iPhone の大きさだと画面の高さが 659 しかないので、割合で決める）
  const p = await toPage(page, 200, 0.8);
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(150);
  const s = await sim(page);
  expect(s.jumps).toBe(1);
  expect(s.air).toBeGreaterThan(0);
  await page.screenshot({ path: shot('3-jump') });
});

test('障害物にぶつかっても、止まらずに滑り続ける', async ({ page }) => {
  // コース3番は、スタートからまっすぐ滑ると 81m あたり（約8秒）で障害物にぶつかる
  await startFromTitle(page, '?seed=3');
  await page.waitForFunction(() => ((window.__awv?.sim as { crashes: number } | undefined)?.crashes ?? 0) > 0, null, {
    timeout: 20_000,
  });
  const atCrash = await sim(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot('7-crash') });
  await page.waitForTimeout(1600);
  const later = await sim(page);
  expect(later.y).toBeGreaterThan(atCrash.y + 5);
  expect(later.score).toBeGreaterThan(atCrash.score);
});

test('自動操縦でぶつからずにゴールしてリザルトへ、「もう一回」で次が始まる', async ({ page }) => {
  await startFromTitle(page, '?seed=1&auto=1&start=1850');
  await waitScene(page, 'Result', 30_000);
  const r = await page.evaluate(() => window.__awv as unknown as { score: number; crashes: number; practice: boolean });
  expect(r.crashes).toBe(0);
  expect(r.score).toBe(150);
  expect(r.practice).toBe(true);
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot('4-result') });
  const btn = await toPage(page, 200, 0.74);
  await page.touchscreen.tap(btn.x, btn.y);
  await waitScene(page, 'Play');
});

test('障害物が多い後半の画面', async ({ page }) => {
  await startFromTitle(page, '?seed=3&auto=1&start=1400');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot('6-midcourse') });
  expect((await sim(page)).crashes).toBe(0);
});

test('ゴールの直前の画面', async ({ page }) => {
  await startFromTitle(page, '?seed=1&auto=1&start=1975');
  await page.waitForFunction(() => ((window.__awv?.sim as { y: number } | undefined)?.y ?? 0) > 1987);
  await page.screenshot({ path: shot('5-goal') });
});

test('保存した自己ベストがタイトルに出る', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('awv_best', '1234'));
  await page.goto('./');
  await waitScene(page, 'Title');
  expect(await page.evaluate(() => window.__awv?.best)).toBe(1234);
});

test('ふつうに滑り切ると、自己ベストが保存される', async ({ page }) => {
  // 時計を早送りして、2分の滑りを短い時間で確かめる
  await page.clock.install();
  await page.goto('./?seed=11');
  await page.clock.runFor(500);
  await waitScene(page, 'Title');
  await page.touchscreen.tap(195, 500);
  await page.clock.runFor(500);
  await waitScene(page, 'Play');
  for (let i = 0; i < 80 && (await page.evaluate(() => window.__awv?.scene)) === 'Play'; i++) {
    await page.clock.runFor(2_000);
  }
  await waitScene(page, 'Result');
  const r = await page.evaluate(() => window.__awv as unknown as { score: number; practice: boolean; isNewBest: boolean });
  const saved = await page.evaluate(() => window.localStorage.getItem('awv_best'));
  expect(r.practice).toBe(false);
  // 何もしないで滑るとたくさんぶつかるが、このコース（11番）なら点は残る
  expect(r.score).toBeGreaterThan(0);
  expect(r.isNewBest).toBe(true);
  expect(saved).toBe(String(r.score));
});

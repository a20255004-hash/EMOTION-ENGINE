import { expect, test } from '@playwright/test';
import { canvasStats, getParams, openStudio } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */
test.describe('Tao y escenarios orientales', () => {
  test('el panel Tao muestra el verso del día, los Cinco Elementos y el oráculo', async ({ page }) => {
    await openStudio(page);
    await page.getByTestId('mode-tao').click();
    await expect(page.getByTestId('panel-tao')).toBeVisible();
    await expect(page.getByTestId('verse-of-day')).toContainText(/Laozi|Zhuangzi|Confucio|Proverbio/);
    await page.getByTestId('element-water').click();
    await expect(page.getByTestId('element-detail')).toContainText('Agua');
    await expect(page.getByTestId('element-detail')).toContainText('Sabiduría');
    // La madera se equilibra con el metal: el botón lleva a un paisaje de metal.
    await page.getByTestId('element-wood').click();
    await page.getByTestId('element-balance-go').click();
    await expect.poll(() => page.evaluate(() => (window as any).__store.getState().project.scene.world)).toBe('inkmountains');

    await page.getByTestId('oracle-cast').click();
    await expect(page.getByTestId('oracle-result')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('oracle-result')).toContainText(/\d+ ·/);
    await page.getByTestId('oracle-world').click();
    const world = await page.evaluate(() => (window as any).__store.getState().project.scene.world);
    expect(['cosmos', 'lotus', 'lanterns', 'vortex', 'bamboo', 'ocean', 'inkmountains', 'zen']).toContain(world);
  });

  test('el yin y el yang equilibran la escena y se puede volver al centro', async ({ page }) => {
    await openStudio(page);
    await page.getByTestId('world-zen').click();
    await page.getByTestId('mode-tao').click();
    const base = await getParams(page);
    await page.getByTestId('yin-yang').fill('-1');
    await expect.poll(async () => (await getParams(page)).speed).toBeLessThan(base.speed);
    const yin = await getParams(page);
    expect(yin.fogDensity).toBeGreaterThan(base.fogDensity);
    await page.getByTestId('yin-yang').fill('1');
    await expect.poll(async () => (await getParams(page)).speed).toBeGreaterThan(base.speed);
    await page.getByRole('button', { name: 'Volver al centro' }).click();
    await expect.poll(async () => (await getParams(page)).speed).toBeCloseTo(base.speed, 2);
  });

  test('tocar la escena interactúa: linternas, ondas en la arena y latido del escenario', async ({ page }) => {
    await openStudio(page);
    await page.getByTestId('world-lanterns').click();
    await expect.poll(() => page.evaluate(() => (window as any).__engine.worldId)).toBe('lanterns');
    await expect.poll(async () => (await canvasStats(page)).std, { timeout: 30_000 }).toBeGreaterThan(4);
    const box = (await page.getByTestId('stage-canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.8);
    await expect.poll(() => page.evaluate(() => (window as any).__engine.worlds.get('lanterns').wishes.length)).toBe(1);
    expect(await page.evaluate(() => (window as any).__engine.pulse)).toBeGreaterThan(0);
    // Arrastrar no cuenta como toque: sigue moviendo la cámara.
    await page.mouse.move(box.x + 200, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 240, { steps: 6 });
    await page.mouse.up();
    expect(await page.evaluate(() => (window as any).__engine.worlds.get('lanterns').wishes.length)).toBe(1);

    await page.getByTestId('world-zen').click();
    await expect.poll(() => page.evaluate(() => (window as any).__engine.worldId)).toBe('zen');
    await page.evaluate(() => (window as any).__engine.tapAt(...(() => {
      const r = (window as any).__engine.canvas.getBoundingClientRect();
      return [r.left + r.width * 0.5, r.top + r.height * 0.75];
    })()));
    const rippled = await page.evaluate(() => (window as any).__engine.worlds.get('zen').ripples.uniform.value.some((v: any) => v.z > -1000));
    expect(rippled).toBe(true);
  });

  test('«Sentir» ofrece una mirada oriental de la emoción y un paisaje que equilibra', async ({ page }) => {
    await page.goto('/?debug');
    await page.waitForFunction(() => !!(window as any).__store?.getState().project);
    await page.getByTestId('mode-feel').click();
    await page.getByTestId('feel-enojo').click();
    await expect(page.getByTestId('eastern-lens')).toContainText('Madera');
    await page.getByTestId('lens-balance').click();
    await expect.poll(() => page.evaluate(() => (window as any).__store.getState().project.scene.world)).toBe('inkmountains');
  });

  test('la orden «abre el tao» abre el panel', async ({ page }) => {
    await openStudio(page);
    await page.getByTestId('prompt-input').fill('abre el tao');
    await page.getByTestId('prompt-input').press('Enter');
    await expect(page.getByTestId('panel-tao')).toBeVisible();
  });
});

test('los seis escenarios orientales suenan con su propio paisaje sonoro', async ({ page }) => {
  test.setTimeout(150_000);
  await openStudio(page);
  await page.getByTestId('btn-ambience').click();
  for (const w of ['zen', 'bamboo', 'lotus', 'inkmountains', 'lanterns', 'sakura']) {
    await page.getByTestId(`world-${w}`).click();
    const level = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 2500));
      let m = 0;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 60));
        const r = (window as any).__audio.lastRaw;
        m = Math.max(m, r.bass + r.lowMid + r.mid + r.high);
      }
      return m;
    });
    expect(level, `sonido de ${w}`).toBeGreaterThan(0.03);
  }
});

test('los escenarios de naturaleza y espacio responden al toque y suenan', async ({ page }) => {
  test.setTimeout(200_000);
  await openStudio(page);
  await page.getByTestId('btn-ambience').click();
  const tap = () =>
    page.evaluate(() => {
      const r = (window as any).__engine.canvas.getBoundingClientRect();
      (window as any).__engine.tapAt(r.left + r.width * 0.5, r.top + r.height * 0.7);
    });
  const checks: [string, string][] = [
    ['storm', 'w.bolts.length > 0'],
    ['volcano', 'w.bombData.length > 0'],
    ['waterfall', 'w.glow > 0.5'],
    ['meadow', 'w.gust.z > 0'],
    ['winter', 'w.gust.z > 0'],
    ['planet', 'w.comets.length > 0'],
  ];
  for (const [w, cond] of checks) {
    await page.getByTestId(`world-${w}`).click();
    await expect.poll(() => page.evaluate(() => (window as any).__engine.worldId)).toBe(w);
    await tap();
    const ok = await page.evaluate(([id, c]) => new Function('w', `return ${c}`)((window as any).__engine.worlds.get(id)), [w, cond] as const);
    expect(ok, `toque en ${w}`).toBe(true);
    const level = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 2500));
      let m = 0;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 60));
        const r = (window as any).__audio.lastRaw;
        m = Math.max(m, r.bass + r.lowMid + r.mid + r.high);
      }
      return m;
    });
    expect(level, `sonido de ${w}`).toBeGreaterThan(0.03);
  }
});

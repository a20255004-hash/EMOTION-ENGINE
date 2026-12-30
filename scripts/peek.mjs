// Captura rápida de la vista actual (uso: node scripts/peek.mjs <salida.png> [modo] [mundo] [ancho] [alto])
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [out = 'peek.png', mode = 'feel', world = '', w = '1440', h = '900'] = process.argv.slice(2);
const exe = process.env.CHROMIUM_PATH ?? fs.readdirSync('/opt/pw-browsers').flatMap((d) => [`/opt/pw-browsers/${d}/chrome-linux64/chrome`, `/opt/pw-browsers/${d}/chrome-linux/chrome`]).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
page.on('console', (m) => m.type() === 'error' && console.log('console error:', m.text()));
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`${process.env.URL ?? 'http://localhost:5173/'}?debug`);
await page.waitForFunction(() => window.__engine, null, { timeout: 30000 });
if (mode) await page.getByTestId(`mode-${mode}`).click();
if (world) await page.evaluate((w) => (window.__store.getState().setWorld(w), window.__store.getState().resetParams()), world);
await page.waitForTimeout(Number(process.env.WAIT ?? 4000));
await page.screenshot({ path: out });
await browser.close();

/* Headless probe used by every agent and by e2e.
   node tools/shot.mjs --out=/path/x.png [--w=1280 --h=720] [--q="tier=low&autostart=walk"]
        [--eval="JS run in page after boot; may be async; return value printed"] [--wait=1500]
        [--file=dist/PSO_Future_Forecourt_V2.html]
   Prints JSON: { errors, warnings, stats, result }. Exit code 1 on console errors. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const A = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const ROOT = new URL('..', import.meta.url).pathname;
const file = A.file ? (A.file.startsWith('/') ? A.file : ROOT + A.file) : ROOT + 'dist/PSO_Future_Forecourt_V2.html';
const w = +(A.w || 1280), h = +(A.h || 720);
const q = A.q ?? 'tier=low&autostart=walk';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +(A.dpr || 1) });
const errors = [], warnings = [];
page.on('console', m => { const t = m.text(); if (m.type() === 'error') errors.push(t); else if (m.type() === 'warning') warnings.push(t); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const t0 = Date.now();
await page.goto('file://' + file + (q ? '?' + q : ''));
await page.waitForFunction(() => window.PSO && window.PSO.ready, null, { timeout: +(A.timeout || 180000) });
const bootMs = Date.now() - t0;
await page.waitForTimeout(+(A.wait || 1500));
let result = null;
if (A.eval) { try { result = await page.evaluate(`(async () => { ${A.eval} })()`); } catch (e) { errors.push('eval: ' + e.message); } }
if (A.wait2) await page.waitForTimeout(+A.wait2);
const stats = await page.evaluate(() => window.PSO.stats());
if (A.out) await page.screenshot({ path: A.out });
console.log(JSON.stringify({ bootMs, errors, warnings: warnings.slice(0, 15), stats: { ...stats, failures: stats.failures }, result, buildTimes: await page.evaluate(() => window.PSO.buildTimes) }, null, 1));
await browser.close();
process.exitCode = errors.length ? 1 : 0;

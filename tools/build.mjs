/* Build: bundles src/main.js with esbuild and inlines JS + CSS into ONE
   offline HTML file per variant:
     dist/PSO_Future_Forecourt_V2.html       (full)
     dist/PSO_Future_Forecourt_V2_Lite.html  (Lite: low tier default, procedural only)
   Official logo files in assets/brand/ (pso_roundel.*, shop_stop.*, vibe.*) are
   embedded as data URLs when present. Usage: node tools/build.mjs [--dev] [--only=full|lite] */
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const dev = args.includes('--dev');
const only = (args.find(a => a.startsWith('--only=')) || '').split('=')[1];
const outDir = (args.find(a => a.startsWith('--outdir=')) || '').split('=')[1] || join(ROOT, 'dist');
function writeIfChanged(f, c) { try { if (readFileSync(f, 'utf8') === c) return; } catch { /* new */ } writeFileSync(f, c); }

function brandAssets(lite) {
  const dir = join(ROOT, 'assets/brand'); const out = { pso: null, shopStop: null, vibe: null };
  if (lite || !existsSync(dir)) return out;
  const map = { pso: /^pso_roundel\./i, shopStop: /^shop_stop\./i, vibe: /^vibe\./i };
  const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
  for (const f of readdirSync(dir)) for (const [k, re] of Object.entries(map)) if (re.test(f) && mime[extname(f).toLowerCase()]) out[k] = `data:${mime[extname(f).toLowerCase()]};base64,` + readFileSync(join(dir, f)).toString('base64');
  return out;
}

async function buildVariant(lite) {
  const res = await esbuild.build({
    entryPoints: [join(ROOT, 'src/main.js')], bundle: true, format: 'esm', write: false, outdir: 'out',
    minify: !dev, sourcemap: false, target: ['es2022'], legalComments: 'none', logLevel: 'warning',
    define: { __LITE__: lite ? 'true' : 'false' }, loader: { '.json': 'json' },
    plugins: [{ name: 'brand', setup(b) { b.onResolve({ filter: /brand_assets\.js$/ }, a => ({ path: a.path, namespace: 'brand' })); b.onLoad({ filter: /.*/, namespace: 'brand' }, () => ({ contents: 'export default ' + JSON.stringify(brandAssets(lite)) + ';', loader: 'js' })); } }],
  });
  let js = '', css = '';
  for (const f of res.outputFiles) { if (f.path.endsWith('.js')) js += f.text; else if (f.path.endsWith('.css')) css += f.text; }
  js = js.replace(/<\/script/gi, '<\\/script');
  const banner = `/* PSO Future Forecourt V2 — Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product. three.js (MIT) © 2010-2025 three.js authors. */\n`;
  const tpl = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const html = tpl.replace('<!--STYLE-->', () => `<style>${css}</style>`).replace('<!--SCRIPT-->', () => `<script type="module">${banner}${js}</script>`);
  mkdirSync(outDir, { recursive: true });
  const name = lite ? 'PSO_Future_Forecourt_V2_Lite.html' : 'PSO_Future_Forecourt_V2.html';
  writeFileSync(join(outDir, name), html);
  const mb = statSync(join(outDir, name)).size / 1048576;
  console.log(`${name}: ${mb.toFixed(2)} MB`);
  if ((!lite && mb > 60) || (lite && mb > 15)) { console.error('SIZE LIMIT EXCEEDED'); process.exitCode = 1; }
}
if (only !== 'lite') await buildVariant(false);
if (only !== 'full') await buildVariant(true);

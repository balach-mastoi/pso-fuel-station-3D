/* Dev: rebuilds the full variant on change and serves dist/ on :5173. */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, watch, existsSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname;
const build = () => spawnSync(process.execPath, [join(ROOT, 'tools/build.mjs'), '--dev', '--only=full'], { stdio: 'inherit' });
build(); let t = 0;
watch(join(ROOT, 'src'), { recursive: true }, (e, f) => { if (f && f.includes('brand_assets')) return; clearTimeout(t); t = setTimeout(build, 200); });
createServer((req, res) => { const f = join(ROOT, 'dist', 'PSO_Future_Forecourt_V2.html'); if (!existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'text/html' }); res.end(readFileSync(f)); })
  .listen(5173, () => console.log('dev server: http://localhost:5173/?autostart=walk'));

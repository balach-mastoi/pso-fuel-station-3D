/* Buildings & interiors (C5): main building shell + Shop Stop, VIBE Café,
   washrooms, musalla & wudu, office & staff room, AutoWash, AutoCare and the
   rainwater-harvesting corner. Public services: washrooms, autowash, autocare,
   water. Owner C5+C6 (see docs/ARCHITECTURE.md). */
import * as THREE from 'three';
import { atlas, addCull } from './kit.js';
import { bmats } from './bmats.js';
import { buildShell } from './shell.js';
import { buildShopStop } from './shopstop.js';
import { buildVibe } from './vibe.js';
import { buildWashrooms } from './washrooms.js';
import { buildMusalla } from './musalla.js';
import { buildOffice } from './office.js';
import { buildAutoWash } from './autowash.js';
import { buildAutoCare } from './autocare.js';
import { buildRainwater } from './rainwater.js';

export default {
  id: 'buildings', label: 'Buildings & interiors', order: 24,
  async build(ctx) {
    const M = bmats(ctx);
    const root = new THREE.Group(); root.name = 'buildings'; ctx.scene.add(root);
    const A = { sign: atlas(ctx, 'b_signAtlas', 2048, 2048), lit: atlas(ctx, 'b_litAtlas', 2048, 2048, { lit: true, dayI: 0.32, nightI: 0.6 }) };
    const shell = buildShell(ctx, root, M, A);
    await ctx.slice();
    const interiors = new THREE.Group(); interiors.name = 'interiors'; root.add(interiors);
    const parts = []; const atlases = [];
    for (const [name, fn] of [['shopstop', buildShopStop], ['vibe', buildVibe], ['washrooms', buildWashrooms], ['musalla', buildMusalla], ['office', buildOffice]]) {
      const g = new THREE.Group(); g.name = 'int:' + name; interiors.add(g);
      const A2 = { sign: atlas(ctx, 'b_sign_' + name, 1024, 1024), lit: atlas(ctx, 'b_lit_' + name, 1024, 2048, { lit: true, dayI: 0.32, nightI: 0.6 }), get prod() { return A.prod; }, set prod(v) { A.prod = v; } };
      atlases.push(A2.sign, A2.lit);
      const r = await fn(ctx, g, M, A2);
      parts.push({ name, group: g, ...(r || {}) });
      await ctx.slice();
    }
    const wash = await buildAutoWash(ctx, root, M, A); await ctx.slice();
    const care = await buildAutoCare(ctx, root, M, A); await ctx.slice();
    const rain = await buildRainwater(ctx, root, M, A); await ctx.slice();

    A.sign.done(); A.lit.done(); A.prod?.done(); for (const a of atlases) a.done();
    for (const k of [shell.K, shell.KF, shell.KB]) k.flush();
    for (const o of shell.flag.children) void o;
    ctx.variant.add('flagship', shell.flag); ctx.variant.add('baseline', shell.base);

    /* interior lights: two real point lights (no shadows), warm café + neutral shop */
    const shopL = new THREE.PointLight(0xf2f6ff, 0, 22, 1.4); shopL.position.set(-21, 3.2, 9); shopL.castShadow = false;
    const cafeL = new THREE.PointLight(0xffd6a0, 0, 20, 1.4); cafeL.position.set(1.5, 3.1, 8); cafeL.castShadow = false;
    root.add(shopL, cafeL);
    ctx.addUpdate('bld:lights', () => { const n = ctx.U.uNight.value; shopL.intensity = 6 + 14 * n; cafeL.intensity = 5 + 12 * n; }, 4);

    /* distance culling for interiors and big set pieces */
    addCull(ctx, [
      ...parts.map(p => ({ name: p.name, group: p.group, x: p.cx ?? 0, z: p.cz ?? 10, r: p.r ?? 75, screens: p.screens })),
      { name: 'washInt', group: wash.detail, x: -75, z: -26, r: 90, screens: wash.screens },
      { name: 'careInt', group: care.detail, x: -57, z: 9, r: 80, screens: care.screens },
      { name: 'rainInt', group: rain.detail, x: -80, z: 5, r: 70, screens: rain.screens },
    ]);

    ctx.insight.add({ id: 'shopStop', x: -21, z: -2, y: 2.4 });
    ctx.insight.add({ id: 'vibe', x: 0.5, z: -2, y: 2.4 });
    ctx.insight.add({ id: 'washroom', x: 16, z: -2, y: 2.4 });
    ctx.insight.add({ id: 'solar', x: -21, z: 10, y: 7, radius: 14 });
    ctx.insight.add({ id: 'oilChange', x: -58, z: -3, y: 2.4 });
    ctx.insight.add({ id: 'rainwater', x: -80, z: 4, y: 2.6 });
  },
};

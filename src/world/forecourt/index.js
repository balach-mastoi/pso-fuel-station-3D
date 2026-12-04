/* FORECOURT & CANOPY (C4) — the hero build. See docs/ARCHITECTURE.md (services.forecourt). */
import * as THREE from 'three';
import { buildCanopy, buildBaselineCanopy } from './canopy.js';

export default {
  id: 'forecourt', label: 'Forecourt & canopy', order: 20,
  async build(ctx) {
    const root = new THREE.Group(); root.name = 'forecourt'; ctx.scene.add(root);
    const rng = ctx.rng('forecourt');
    const canopy = buildCanopy(ctx, root, rng);
    ctx.variant.add('flagship', canopy.group);
    await ctx.slice();
    const base = buildBaselineCanopy(ctx, root);
    ctx.variant.add('baseline', base);
    ctx.addUpdate('forecourt:lights', () => canopy.update(ctx.U.uNight.value), 4);
    ctx.services.forecourt = { canopy };
  },
};

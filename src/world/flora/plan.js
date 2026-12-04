/* PLANTING PLAN + DISTRICT LAYOUT — pure data (no THREE, no DOM) so
   test/planting.test.js can check every tree against §3.4.
   Owner C3. Consumers: flora/index.js (trees, shrubs), landscape.js (drains,
   ground), district.js (street grid, building plots).

   Hand-composed, not scattered: a double gulmohar avenue on the frontage,
   neem shade islands in the parking, framing palms at the gates and the park
   gate, groves in the park around one banyan landmark, a conocarpus screen on
   the boundary, and street trees on every district footpath. A seeded jitter
   (±0.6 m, ±12 % size) gives per-tree variation without breaking the rules. */
import { SITE, plantingViolations } from '../../data/site.js';
import { makeRng } from '../../core/rng.js';

/* ---------------- species (botany checked by C1; see docs/FLORA.md) ---------------- */
export const SPECIES = {
  gulmohar:     { name: 'Gulmohar', latin: 'Delonix regia', h: [9.5, 12], crown: [5.5, 6.8], shed: true, flowering: true },
  neem:         { name: 'Neem', latin: 'Azadirachta indica', h: [11, 15], crown: [4.8, 6.4], shed: true },
  cherry:       { name: 'Japanese flowering cherry', latin: 'Prunus serrulata', h: [6.5, 8.5], crown: [3.4, 4.4], shed: true, flowering: true },
  maple:        { name: 'Crimson Japanese maple', latin: "Acer palmatum 'Atropurpureum'", h: [4.5, 6.5], crown: [2.8, 3.8], shed: true },
  semal:        { name: 'Semal / red silk-cotton', latin: 'Bombax ceiba', h: [14, 18], crown: [5, 6.5], shed: true, flowering: true },
  kachnar:      { name: 'Kachnar', latin: 'Bauhinia variegata', h: [6, 8.5], crown: [3.2, 4.2], shed: true, flowering: true },
  millingtonia: { name: 'Indian cork tree', latin: 'Millingtonia hortensis', h: [12, 16], crown: [3.0, 4.0], shed: true, flowering: true },
  datePalm:     { name: 'Date palm', latin: 'Phoenix dactylifera', h: [7, 10.5], crown: [3.0, 3.8], shed: false },
  peepal:       { name: 'Peepal', latin: 'Ficus religiosa', h: [12, 15], crown: [6, 7.5], shed: true },
  banyan:       { name: 'Banyan', latin: 'Ficus benghalensis', h: [14, 15], crown: [11, 11], shed: true },
  ber:          { name: 'Ber', latin: 'Ziziphus mauritiana', h: [5, 7.5], crown: [3, 4], shed: true },
};
export const SHRUB_SPECIES = {
  conocarpus:   { name: 'Conocarpus', latin: 'Conocarpus erectus' },
  bamboo:       { name: 'Bamboo', latin: 'Bambusa vulgaris' },
  bougainvillea:{ name: 'Bougainvillea', latin: 'Bougainvillea glabra' },
  jasmine:      { name: 'Motia (Arabian jasmine)', latin: 'Jasminum sambac' },
  rose:         { name: 'Rose', latin: 'Rosa × hybrida' },
  marigold:     { name: 'Marigold (genda)', latin: 'Tagetes erecta' },
  hedge:        { name: 'Clipped hedge (Duranta)', latin: 'Duranta erecta' },
};

/* ---------------- forecourt drainage (§3.4: all to the interceptor) ---------------- */
/* slot drains frame the canopy; gullies at the lane exits; everything falls to the
   oil–water interceptor at SITE.interceptor. Landscape draws the grates from this. */
export const DRAINS = (() => {
  const d = [];
  const c = SITE.canopy;
  for (let x = c.x0 + 2; x <= c.x1 - 2; x += 4) { d.push({ x, z: c.z0 - 1.2, kind: 'slot', len: 3.6, rot: 0 }); d.push({ x, z: c.z1 + 0.8, kind: 'slot', len: 3.6, rot: 0 }); }
  for (let z = c.z0 + 2; z <= c.z1 - 2; z += 4) { d.push({ x: c.x0 - 1.0, z, kind: 'slot', len: 3.6, rot: Math.PI / 2 }); d.push({ x: c.x1 + 1.0, z, kind: 'slot', len: 3.6, rot: Math.PI / 2 }); }
  for (const x of [-42, 52]) for (const z of [-43.5, -18.5]) d.push({ x, z, kind: 'gully', len: 0.6, rot: 0 });
  d.push({ x: 35, z: -43, kind: 'gully', len: 0.6, rot: 0 }); d.push({ x: 35, z: -21.5, kind: 'gully', len: 0.6, rot: 0 });
  d.push({ x: SITE.interceptor.x, z: SITE.interceptor.z, kind: 'interceptor', len: 1.4, rot: 0 });
  return d;
})();

/* Prevailing hot-season wind in Hyderabad is from the south-west (the sea breeze
   the city's mang wind-catchers face). Downwind direction in site axes
   (+X east, −Z north) → toward the north-east. */
export const PREVAILING_TO = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
export const DRAIN_RULE = { reach: 35, cone: Math.cos(55 * Math.PI / 180) };
export function drainViolations(tree) {
  const sp = SPECIES[tree.species];
  if (!sp || !sp.shed) return [];
  for (const d of DRAINS) {
    const dx = d.x - tree.x, dz = d.z - tree.z, L = Math.hypot(dx, dz);
    if (L - (tree.crown || 3) > DRAIN_RULE.reach) continue;
    if (L < 1e-3 || (dx * PREVAILING_TO.x + dz * PREVAILING_TO.z) / L > DRAIN_RULE.cone) return [`upwind of forecourt drain at ${d.x.toFixed(1)},${d.z.toFixed(1)}`];
  }
  return [];
}
export function allViolations(tree) { return [...plantingViolations(tree), ...drainViolations(tree)]; }

/* ---------------- district layout (≈ 640 × 420 m around the site) ---------------- */
const R = SITE.road;
export const DISTRICT = {
  x0: -320, x1: 320, z0: -240, z1: 180,
  /* public roads beyond the main carriageway */
  serviceLaneN: { z0: -101, z1: -94 },            // service lane in front of the north shops
  arcadeN: { z0: -104, z1: -101 },                // raised shop footpath
  arcadeS: { z0: -65, z1: -62 },                  // south shop footpath (outside the site only)
  crossRoad: { x: R.crossRoadX, half: 9, foot: 4 },   // x 141..159 asphalt, footpaths 137..141, 159..163
  chowk: { x: R.chowkX, z: (R.median.z0 + R.median.z1) / 2, island: 9, ring: 20, street: { half: 7, foot: 3 } },
  backN: { z0: -150, z1: -138, foot: 2.5 },
  backS: { z0: 80, z1: 92, foot: 2.5 },
  sideLanes: [{ x0: -97, x1: -87 }, { x0: 87, x1: 97 }],   // lanes along the site's east/west boundaries (z -62..80)
  /* building rows: front = side facing the street (+1 = faces +z, -1 = faces -z) */
  rows: [
    { id: 'N1', z0: -126, z1: -104, face: 1, storeys: [3, 6] },
    { id: 'N1b', z0: -137, z1: -127, face: -1, storeys: [2, 4] },
    { id: 'N2', z0: -176, z1: -150, face: 1, storeys: [3, 5] },
    { id: 'N3', z0: -232, z1: -180, face: 1, storeys: [2, 4], far: true },
    { id: 'S1w', z0: -62, z1: -38, face: -1, storeys: [3, 6], x0: -320, x1: -98 },
    { id: 'S1e', z0: -62, z1: -38, face: -1, storeys: [3, 6], x0: 98, x1: 320 },
    { id: 'S2w', z0: -34, z1: 78, face: 2, storeys: [2, 4], x0: -320, x1: -98 },
    { id: 'S2e', z0: -34, z1: 78, face: -2, storeys: [2, 4], x0: 98, x1: 320 },
    { id: 'S3', z0: 92, z1: 118, face: -1, storeys: [3, 5] },
    { id: 'S4', z0: 122, z1: 176, face: -1, storeys: [2, 4], far: true },
  ],
};
/* returns true if (x,z) lies on a public street (cross road, chowk street, gullies are handled by district) */
export function onCrossStreet(x, pad = 0) {
  const c = DISTRICT.crossRoad, k = DISTRICT.chowk;
  return Math.abs(x - c.x) < c.half + c.foot + pad || Math.abs(x - k.x) < k.street.half + k.street.foot + pad;
}

/* ---------------- the planting plan ---------------- */
function mk(rng, species, x, z, o = {}) {
  const sp = SPECIES[species];
  const s = o.scale ?? (0.92 + rng() * 0.16);
  const j = o.jitter ?? 0.5;
  const t = {
    species, x: +(x + (rng() - 0.5) * 2 * j).toFixed(2), z: +(z + (rng() - 0.5) * 2 * j).toFixed(2),
    height: +((o.h ?? (sp.h[0] + rng() * (sp.h[1] - sp.h[0]))) * (o.h ? 1 : s)).toFixed(2),
    crown: +((o.crown ?? (sp.crown[0] + rng() * (sp.crown[1] - sp.crown[0]))) * (o.crown ? 1 : s)).toFixed(2),
    hero: o.hero ?? true, zone: o.zone || 'site', seed: Math.floor(rng() * 1e9), rot: rng() * Math.PI * 2,
  };
  if (o.bloom != null) t.bloom = o.bloom;
  return t;
}

export function buildPlan(seed = 'hyderabad') {
  const rng = makeRng(seed, 'planting');
  const trees = [];
  const add = (sp, x, z, o) => trees.push(mk(rng, sp, x, z, o));
  const gatesX = Object.values(SITE.gates).map(g => g.x);
  const clearOfGates = (x, extra = 0) => gatesX.every(gx => Math.abs(x - gx) >= 14.8 + extra);

  /* 1. Frontage gulmohar avenue: two staggered rows, one in the public footpath tree pits
        (z −66.6) and one in the setback (z −59.6), so the road sees a red tunnel in May–June. */
  for (let x = -40; x <= 56; x += 12) if (clearOfGates(x)) add('gulmohar', x, -66.6, { jitter: 0.3, zone: 'frontage' });
  for (let x = -34; x <= 50; x += 12) if (clearOfGates(x)) add('gulmohar', x, -59.8, { jitter: 0.3, zone: 'frontage' });
  /* framing date palms just outside each gate's 14 m sight triangle */
  for (const g of Object.values(SITE.gates)) for (const s of [-1, 1]) {
    const x = g.x + s * 15.2;
    if (x > -84.5 && x < 84.5) add('datePalm', x, -61.5, { jitter: 0.1, zone: 'frontage' });
  }
  add('kachnar', -80.5, -59.5, { zone: 'frontage', jitter: 0.2 });

  /* 2. Parking: neem shade island between the two bay rows */
  for (const x of [-29, -16, -3.5, 9.5, 22.5, 35.5, 48.5, 61.5]) add('neem', x, 30.1, { jitter: 0.25, crown: 5.2 + rng() * 0.8, zone: 'parking' });
  /* flowering trees on the parking edges (downwind of every drain) */
  for (const z of [26, 33]) add('kachnar', 76.5, z, { zone: 'parking' });
  add('gulmohar', 78, 38, { zone: 'parking', crown: 5.2 });
  add('neem', 81.5, 29.5, { zone: 'parking', crown: 4.6 }); add('ber', 72.2, 37.2, { zone: 'parking' });
  /* west green behind AutoCare: a small neem/ber/kachnar grove with the motorcycle racks */
  for (const [sp, x, z] of [['neem', -78, 25.5], ['neem', -64, 34], ['ber', -72, 33], ['kachnar', -54, 35.5], ['ber', -48.5, 29.5], ['neem', -58.5, 24.5], ['kachnar', -82, 35.5], ['peepal', -70, 26.5], ['millingtonia', -81, 29.5], ['gulmohar', -60, 30.5], ['kachnar', -42.5, 37.5], ['ber', -36.8, 33]]) add(sp, x, z, { zone: 'parking' });

  /* 3. Park gate framing palms + the PSO Bagh planting */
  const gx = SITE.parkWall.gateX;
  add('datePalm', gx - 4.2, 41.6, { jitter: 0.05, zone: 'park' }); add('datePalm', gx + 4.2, 41.6, { jitter: 0.05, zone: 'park' });
  add('banyan', -32, 53, { jitter: 0, zone: 'park', h: 14.5, crown: 10.5 });      // landmark, treehouse space on its east limb
  /* cherry grove on the east shore and along the south path */
  for (const [x, z] of [[38, 46], [44, 51], [39, 57.5], [49.5, 45], [50, 58.5], [56, 51.5], [32, 61], [44, 62], [24, 62.5], [-2, 62.5]]) add('cherry', x, z, { zone: 'park' });
  /* crimson maples on the north shore */
  for (const [x, z] of [[-6, 43.5], [17, 42.8], [27, 43.5], [-14, 45.5], [6, 42.5]]) add('maple', x, z, { zone: 'park' });
  /* semal, kachnar, millingtonia: the west lawn and the wall line */
  for (const [x, z] of [[-52, 45], [-60, 57], [64, 44]]) add('semal', x, z, { zone: 'park' });
  for (const [x, z] of [[-45, 60.5], [-12, 61], [-20, 43], [62, 60.5], [-63, 46]]) add('kachnar', x, z, { zone: 'park' });
  for (const [x, z] of [[-44, 43], [-26, 42.6], [30, 42.4], [56, 42.6]]) add('millingtonia', x, z, { zone: 'park' });
  for (const [x, z] of [[66, 52], [-67, 61]]) add('peepal', x, z, { zone: 'park', crown: 5.6 });
  for (const [x, z] of [[-48, 52], [58, 61.5], [14, 62.5]]) add('ber', x, z, { zone: 'park' });
  for (const [x, z] of [[-67, 52], [-56, 62], [-38, 62], [6, 62.5], [68, 43]]) add('neem', x, z, { zone: 'park', crown: 4.8 });
  add('datePalm', 34, 49.5, { zone: 'park' }); add('datePalm', -14, 53.5, { zone: 'park' }); add('datePalm', 33, 55, { zone: 'park' });
  /* east boundary strip */
  for (const z of [-40, -28, 4]) add('datePalm', 83.6, z, { zone: 'boundary', jitter: 0.05, crown: 2.6 });

  /* 4. District street trees (LOD'd, mostly impostors at distance) */
  const k = DISTRICT.chowk, cr = DISTRICT.crossRoad;
  const nearJunction = (x) => Math.abs(x - cr.x) < 20 || Math.abs(x - k.x) < 26;
  const dsp = ['neem', 'neem', 'peepal', 'gulmohar', 'neem', 'kachnar'];
  let n = 0;
  const street = (x, z, pool = dsp) => { if (nearJunction(x)) return; if (z < -52 && !clearOfGates(x, 1)) return; add(pool[n++ % pool.length], x, z, { hero: false, zone: 'district', jitter: 0.8, scale: 0.85 + rng() * 0.25 }); };
  for (let x = -306; x <= 306; x += 15) { if (Math.abs(x) > 92) street(x, -66.6); street(x + 7, -92.6); }
  for (let x = -300; x <= 300; x += 30) street(x, -79.5, ['datePalm']);                 // median palms between lamp posts
  for (let x = -304; x <= 304; x += 17) { street(x, DISTRICT.backS.z0 + 1.3); street(x + 8, DISTRICT.backS.z1 - 1.3); street(x + 4, DISTRICT.backN.z1 - 1.3); street(x + 12, DISTRICT.backN.z0 + 1.3); }
  for (let z = -228; z <= 170; z += 16) { if (z > -106 && z < -60) continue; for (const s of [-1, 1]) add(z % 32 ? 'neem' : 'peepal', cr.x + s * (cr.half + 2), z, { hero: false, zone: 'district', jitter: 0.5, scale: 0.9 }); }
  for (let z = -228; z <= 170; z += 18) { if (z > -108 && z < -52) continue; for (const s of [-1, 1]) add('neem', k.x + s * (k.street.half + 1.6), z, { hero: false, zone: 'district', jitter: 0.5, scale: 0.85 }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; add('datePalm', k.x + Math.cos(a) * 6.2, k.z + Math.sin(a) * 6.2, { hero: false, zone: 'district', jitter: 0, scale: 0.9 }); }
  /* side lanes along the site boundary */
  for (let z = -50; z <= 74; z += 14) for (const L of DISTRICT.sideLanes) add(z % 28 ? 'neem' : 'ber', (L.x0 + L.x1) / 2 + (L.x0 > 0 ? 6.5 : -6.5), z, { hero: false, zone: 'district', jitter: 0.4, scale: 0.85 });

  /* shrubs, hedges, beds, climbers (instanced, low; exempt from the sight triangle) */
  const shrubs = [];
  const sh = (species, x, z, o = {}) => shrubs.push({ species, kind: 'shrub', x, z, h: o.h ?? 1, r: o.r ?? 0.6, len: o.len || 0, rot: o.rot || 0, seed: Math.floor(rng() * 1e9) });
  /* conocarpus screen on the west and east boundary and behind the park */
  for (let z = -44; z <= 62; z += 1.7) sh('conocarpus', -84.4, z, { h: 4.2 + rng() * 1.2, r: 0.7 });
  for (let z = -46; z <= 20; z += 1.7) sh('conocarpus', 84.2, z, { h: 4.0 + rng() * 1.2, r: 0.7 });
  for (let x = -82; x <= 82; x += 1.8) sh('conocarpus', x, 64.3, { h: 4.4 + rng() * 1.0, r: 0.75 });
  for (let z = 41; z <= 62; z += 1.7) { sh('conocarpus', -69.3 - 0.4, z, { h: 3.6 + rng(), r: 0.6 }); }
  /* low clipped hedges along the frontage (0.8 m keeps the sight triangles clear) */
  for (const [x0, x1] of [[-84, -64.8], [-53.2, -44.6], [-39.4, 27.6], [32.4, 67.4], [80.6, 84]]) sh('hedge', (x0 + x1) / 2, -58.1, { h: 0.8, r: 0.45, len: x1 - x0 });
  for (const [x0, x1] of [[-84, -64.8], [-53.2, -44.6], [-39.4, 27.6], [32.4, 62], [80.6, 84]]) sh('hedge', (x0 + x1) / 2, -64.2, { h: 0.6, r: 0.4, len: x1 - x0 });
  /* marigold and rose beds in the setback between the gulmohars, jasmine at the walls */
  for (let x = -46; x <= 54; x += 12) if (clearOfGates(x, -3)) { sh('marigold', x + 6, -62.2, { r: 1.4, len: 3.4, h: 0.45 }); sh('rose', x, -62.2, { r: 1.0, len: 2.2, h: 0.7 }); }
  for (let x = -66; x <= 66; x += 6) if (Math.abs(x - gx) > 4) sh('bougainvillea', x, 39.5, { h: 2.7, r: 1.4, len: 4.2 });
  for (let x = -64; x <= 64; x += 6) if (Math.abs(x - gx) > 5) sh('jasmine', x + 3, 40.6, { h: 1.1, r: 0.7 });
  /* bamboo planters behind the LED façade, at both building end walls */
  for (let z = 1.5; z <= 18.5; z += 1.25) sh('bamboo', -40.6, z, { h: 7 + rng() * 2.5, r: 0.7 });
  for (let z = 1.5; z <= 7.5; z += 1.25) sh('bamboo', 38.8, z, { h: 6.5 + rng() * 2.5, r: 0.7 });
  for (let z = 13.5; z <= 18.5; z += 1.25) sh('bamboo', 38.8, z, { h: 6.5 + rng() * 2.5, r: 0.7 });
  /* marigold beds around the park gate and parking tree island */
  for (const s of [-1, 1]) sh('marigold', gx + s * 7.5, 38.6, { r: 1.2, len: 4.5, h: 0.4 });
  for (let x = -34; x <= 66; x += 13) sh('rose', x + 6.5, 30.1, { r: 0.8, len: 3, h: 0.6 });
  /* potted plants (café / Shop Stop entrances / EV lounge) */
  const pots = [];
  for (const x of [-31, -25, -11, -8.4, 3, 11.4, 13.2, 21.5, 23.5]) pots.push({ x, z: -0.75, h: 1.2 + rng() * 0.5, kind: rng() < 0.5 ? 'areca' : 'ficus', seed: Math.floor(rng() * 1e9) });
  for (const x of [43.2, 51]) pots.push({ x, z: 3.2, h: 1.3, kind: 'areca', seed: Math.floor(rng() * 1e9) });

  return { trees, shrubs, pots };
}

export const PLAN = buildPlan();
export function planStats(plan = PLAN) {
  const bySpecies = {};
  for (const t of plan.trees) bySpecies[t.species] = (bySpecies[t.species] || 0) + 1;
  return { trees: plan.trees.length, hero: plan.trees.filter(t => t.hero).length, district: plan.trees.filter(t => !t.hero).length, bySpecies, shrubs: plan.shrubs.length };
}

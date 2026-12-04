/* SITE MASTER PLAN — single source of truth for every metre in the build.
   Pure data + pure helpers (no THREE, no DOM) so tests can import it.

   Axes: +X east, +Z south, +Y up, origin at the site centre. Site 170 x 130 m.
   The main road runs along the NORTH edge (z < -65).

   LEFT-HAND TRAFFIC (Pakistan). For a driver heading -X (west) with +Y up, the
   left hand points to +Z (south). So the southern carriageway — the one next to
   the station — carries WESTBOUND traffic that keeps the station on its left.
   Upstream of the station is therefore the EAST end: the IN gate is at the east
   (x ≈ +74) and the OUT gate is at the west (x ≈ -60). V1 had them swapped.
   On site, circulation is one-way and counter-clockwise seen from above:
   IN (NE) → frontage drive westbound → southbound fuelling lanes →
   circulation drive westbound (between canopy and building) → exit lane
   northbound (x ≈ -59) → OUT (NW). Nothing crosses: wash traffic leaves the
   tunnel at its north end and MERGES into the exit lane. */

export const SITE = {
  bounds: { x0: -85, x1: 85, z0: -65, z1: 65 },
  latitude: 25.39, longitude: 68.37, utcOffset: 5,

  /* ---- the public road (dual carriageway, westbound nearest the site) ---- */
  road: {
    footpathS: { z0: -68, z1: -65 },            // footpath along the site frontage
    southCarriageway: { z0: -78, z1: -68, dir: -1, lanes: 3 },   // westbound (dir -1 = -X)
    median: { z0: -81, z1: -78 },
    northCarriageway: { z0: -91, z1: -81, dir: +1, lanes: 3 },   // eastbound
    footpathN: { z0: -94, z1: -91 },
    x0: -260, x1: 260,
    crossRoadX: 150,                             // signalised junction east of the site
    chowkX: -170,                                // small roundabout west of the site
  },

  /* ---- gates (in the frontage setback z -65..-55) ---- */
  gates: {
    /* screen: the large LED recognition screen (C7 draws it; C4 builds the gantry/pylon it sits on).
       face = direction its front points (unit xz). Drivers entering head south, leaving head north. */
    in:  { x: 74,  z: -60, width: 10, gantryZ: -58, heading: 'south', screen: { x: 80.6, y: 3.3, z: -55.5, w: 3.0, h: 1.7, face: [0, -1] } },
    out: { x: -59, z: -60, width: 8,  gantryZ: -58, heading: 'north', screen: { x: -64.4, y: 3.3, z: -62.5, w: 3.0, h: 1.7, face: [0, 1] } },
  },
  frontage: { z0: -65, z1: -56 },               // landscaped setback with low hedges
  pylon: { x: 64, z: -61, h: 14 },              // price sign next to the IN gate

  /* ---- on-site drives (one-way) ---- */
  drives: {
    frontage:    { z0: -55, z1: -47, x0: -50, x1: 80, dir: 'west' },
    eastDrive:   { x0: 74, x1: 82, z0: -55, z1: 18, dir: 'south' },  // to EV hub & parking
    circulation: { z0: -14, z1: -4, x0: -80, x1: 40, dir: 'west' },
    exitLane:    { x0: -63, x1: -55, z0: -60, z1: -4, dir: 'north' },
    parkingLoop: { z0: 20.5, z1: 24, x0: -38, x1: 82, dir: 'west' },
    parkingExit: { x0: -39, x1: -35.5, z0: -4, z1: 24, dir: 'north' },
  },

  /* ---- main canopy (image 4) and car islands, islands run N-S ---- */
  canopy: { x0: -30, x1: 30, z0: -45, z1: -15, soffit: 6.4, depth: 1.6 },
  islands: [
    { id: 1, x: -21, z0: -36, z1: -26, fastLane: true },
    { id: 2, x: -7,  z0: -36, z1: -26 },
    { id: 3, x: 7,   z0: -36, z1: -26 },
    { id: 4, x: 21,  z0: -36, z1: -26 },
  ],
  island: { width: 2.4, kerb: 0.15 },
  /* two multi-product dispensers per island, each serves a lane on both sides */
  dispensers: [], // filled below

  /* ---- motorcycle island with its own image-7-style canopy ---- */
  moto: { x0: -48, x1: -36, z0: -42, z1: -20, islandX: -42, z0i: -35, z1i: -27, soffit: 4.8 },

  /* ---- PSO Shaheen (women's island) ---- */
  shaheen: { x0: 40, x1: 64, z0: -42, z1: -18, islandX: 52, z0i: -34, z1i: -26, soffit: 5.4,
             lounge: { x0: 56, x1: 66, z0: -22, z1: -14 } },

  /* ---- EV hub with solar carport and lounge ---- */
  ev: { x0: 42, x1: 72, z0: -12, z1: 16, lounge: { x0: 42, x1: 52, z0: 4, z1: 16 } },

  /* ---- main building ---- */
  building: {
    x0: -35, x1: 32, z0: 0, z1: 20, height: 5.6, floor: 0.15,
    units: {
      shopStop:  { x0: -33, x1: -9 },
      vibe:      { x0: -9,  x1: 12 },
      washrooms: { x0: 12,  x1: 22 },
      musalla:   { x0: 22,  x1: 28 },
      office:    { x0: 28,  x1: 32 },
    },
    driveThru: { x: 32.5, z: 10 },  // pickup window on the east end
  },

  autocare: { x0: -72, x1: -42, z0: -2, z1: 20, bays: 3 },
  autowash: { x0: -84, x1: -66, z0: -44, z1: -8, entryZ: -8, exitZ: -44, laneX: -75 },
  rainwater: { x0: -84, x1: -76, z0: -2, z1: 12 },

  /* ---- tank farm and tanker bay (drive-through, never reversing) ---- */
  tankFarm: { x0: 32, x1: 38, z0: -44, z1: -20 },
  tankerBay: { x: 35, z0: -42, z1: -24, standZ: -32 },
  fillPoints: [ { x: 32.6, z: -30, grade: 'premier' }, { x: 32.6, z: -32, grade: 'hioctane' }, { x: 32.6, z: -34, grade: 'diesel' } ],
  vents: [ { x: 31.0, z: -20.5, h: 4.2 }, { x: 31.6, z: -20.5, h: 4.2 }, { x: 32.2, z: -20.5, h: 4.2 } ],
  tanks: [ { x: 35, z: -38, len: 8, r: 1.3 }, { x: 35, z: -30, len: 8, r: 1.3 }, { x: 35, z: -22.5, len: 5, r: 1.1 } ],
  interceptor: { x: -26, z: -12 },

  parking: { x0: -34, x1: 70, z0: 24, z1: 38, musterPoint: { x: 60, z: 31 } },
  parkWall: { z: 39.5, h: 2.4, gateX: 0 },
  park: { x0: -70, x1: 70, z0: 40, z1: 64, lake: { x: 10, z: 52, rx: 22.5, rz: 8 } },

  /* zones used by the HUD area name and by streaming */
  areas: [
    { id: 'frontage',  name: 'Frontage & Pylon',  x0: -85, x1: 85, z0: -65, z1: -47 },
    { id: 'canopy',    name: 'Main Canopy',       x0: -30, x1: 30, z0: -47, z1: -15 },
    { id: 'moto',      name: 'Motorcycle Island & Helmet Care', x0: -50, x1: -34, z0: -47, z1: -15 },
    { id: 'tanker',    name: 'Tanker Bay',        x0: 30, x1: 40, z0: -47, z1: -15 },
    { id: 'shaheen',   name: 'PSO Shaheen',       x0: 40, x1: 72, z0: -47, z1: -14 },
    { id: 'ev',        name: 'EV Hub',            x0: 40, x1: 85, z0: -14, z1: 20 },
    { id: 'shopstop',  name: 'Shop Stop',         x0: -35, x1: -9, z0: -4, z1: 20 },
    { id: 'vibe',      name: 'VIBE Café',         x0: -9, x1: 12, z0: -4, z1: 20 },
    { id: 'washrooms', name: 'Washrooms',         x0: 12, x1: 22, z0: -4, z1: 20 },
    { id: 'musalla',   name: 'Musalla & Office',  x0: 22, x1: 40, z0: -4, z1: 20 },
    { id: 'autocare',  name: 'PSO AutoCare',      x0: -72, x1: -35, z0: -4, z1: 20 },
    { id: 'autowash',  name: 'PSO AutoWash & Water Corner', x0: -85, x1: -64, z0: -47, z1: 20 },
    { id: 'circulation', name: 'Forecourt',       x0: -85, x1: 85, z0: -15, z1: -4 },
    { id: 'parking',   name: 'Parking',           x0: -85, x1: 85, z0: 20, z1: 39.5 },
    { id: 'park',      name: 'PSO Bagh (Family Park)', x0: -85, x1: 85, z0: 39.5, z1: 65 },
  ],
};

/* Dispensers: two per island at z = -33.5 and -28.5, plus moto and Shaheen. */
(function fillDispensers() {
  let n = 1;
  for (const isl of SITE.islands) {
    for (const z of [-33.5, -28.5]) SITE.dispensers.push({ id: n++, x: isl.x, z, island: isl.id, kind: 'car' });
  }
  SITE.dispensers.push({ id: n++, x: SITE.moto.islandX, z: -33, island: 'M', kind: 'moto' });
  SITE.dispensers.push({ id: n++, x: SITE.moto.islandX, z: -29, island: 'M', kind: 'moto' });
  SITE.dispensers.push({ id: n++, x: SITE.shaheen.islandX, z: -32, island: 'S', kind: 'shaheen' });
  SITE.dispensers.push({ id: n++, x: SITE.shaheen.islandX, z: -28, island: 'S', kind: 'shaheen' });
})();

/* Fuelling points: each dispenser serves the lane on its west and east side.
   Cars stop heading south, so the filler side faces the island. */
export function fuellingPoints() {
  const pts = [];
  for (const d of SITE.dispensers) {
    for (const side of [-1, 1]) {
      const off = d.kind === 'moto' ? 2.2 : 3.1;
      pts.push({ id: `${d.id}${side < 0 ? 'W' : 'E'}`, dispenser: d.id, kind: d.kind, side,
                 x: d.x + side * off, z: d.z + (d.kind === 'moto' ? 0 : 0.6), heading: 'south' });
    }
  }
  return pts;
}

/* HAZARDOUS AREAS (§3.4) — envelopes after NFPA 30A / EI model code / IEC
   60079-10-1, stricter value where sources differ. Pure data for the X-ray
   view and the planting-rule test. */
export function hazardZones() {
  const z = [];
  for (const d of SITE.dispensers) {
    z.push({ kind: 'dispenser-housing', shape: 'cylinder', x: d.x, z: d.z, r: 0.5 + 0.7, h: 1.2, zone: 1 });
    z.push({ kind: 'dispenser-ground', shape: 'cylinder', x: d.x, z: d.z, r: 6.0, h: 0.5, zone: 2 });
  }
  for (const v of SITE.vents) z.push({ kind: 'vent', shape: 'sphere', x: v.x, z: v.z, y: v.h, r: 1.5, zone: 1 });
  for (const f of SITE.fillPoints) z.push({ kind: 'fill-point', shape: 'cylinder', x: f.x, z: f.z, r: 3.0, h: 1.0, zone: 1 });
  z.push({ kind: 'tanker-unloading', shape: 'box', x0: 32, x1: 38.5, z0: -42, z1: -22, h: 1.0, zone: 2 });
  return z;
}

/* Planting rules (§3.4). Returns a list of violations for one tree. */
export const PLANTING = { minToDispenser: 6, minToVent: 6, minToFill: 6, minToTank: 3, sightTriangle: 14 };
export function plantingViolations(tree) {
  const out = [];
  const r = tree.crown || 3;
  const d2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
  for (const d of SITE.dispensers) if (d2(tree.x, tree.z, d.x, d.z) - r < PLANTING.minToDispenser) out.push(`near dispenser ${d.id}`);
  for (const v of SITE.vents) if (d2(tree.x, tree.z, v.x, v.z) - r < PLANTING.minToVent) out.push('near vent');
  for (const f of SITE.fillPoints) if (d2(tree.x, tree.z, f.x, f.z) - r < PLANTING.minToFill) out.push('near fill point');
  for (const t of SITE.tanks) {
    const dx = Math.max(0, Math.abs(tree.x - t.x) - t.r), dz = Math.max(0, Math.abs(tree.z - t.z) - t.len / 2);
    if (Math.hypot(dx, dz) < PLANTING.minToTank) out.push('near tank');
  }
  const inRect = (o, pad = 0) => tree.x > o.x0 - pad && tree.x < o.x1 + pad && tree.z > o.z0 - pad && tree.z < o.z1 + pad;
  if (inRect(SITE.canopy, r)) out.push('over canopy');
  if (inRect(SITE.tankFarm, r)) out.push('over tanker path');
  for (const k of Object.keys(SITE.drives)) if (inRect(SITE.drives[k], r * 0.3)) out.push(`on drive ${k}`);
  for (const g of Object.values(SITE.gates)) {
    if (Math.abs(tree.x - g.x) < PLANTING.sightTriangle && tree.z < -52 && tree.kind !== 'shrub') out.push('in gate sight triangle');
  }
  if (inRect(SITE.building)) out.push('inside building');
  return out;
}

/* Lane-guidance destinations shown by the entry gantry */
export const LANES = [
  { id: 'fast', label: 'Fast Lane (prepaid)', island: 1 },
  { id: 'car', label: 'Car lanes', islands: [2, 3, 4] },
  { id: 'moto', label: 'Motorcycle lane', island: 'M' },
  { id: 'shaheen', label: 'PSO Shaheen', island: 'S' },
  { id: 'ev', label: 'EV Hub' },
  { id: 'wash', label: 'AutoWash / AutoCare' },
  { id: 'parking', label: 'Parking' },
];

export function areaAt(x, z) {
  for (const a of SITE.areas) if (x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1) return a;
  if (z < -65) return { id: 'road', name: 'Autobahn Road, Hyderabad' };
  return { id: 'site', name: 'PSO Hyderabad Flagship' };
}

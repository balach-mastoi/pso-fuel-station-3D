/* PSO BAGH — layout (pure data). Park rectangle SITE.park: x -70..70, z 40..64,
   behind the parking wall (z 39.5) with the gate at x 0. The lake sits at (10,52).
   Every enclosure is a rectangle or polygon here; fauna builds habitat grids
   from these so animals can never leave their areas. */
export const PARK = { x0: -70, x1: 70, z0: 40, z1: 64 };
export const GATE = { x: 0, z: 39.5 };

export const ZONES = {
  dogGarden:  { x0: -68.5, x1: -53.5, z0: 44.5, z1: 63, gate: { x: -61, z: 44.5 }, name: 'Dog Garden' },
  deerMeadow: { x0: -50.5, x1: -36, z0: 44.5, z1: 63, gate: { x: -43, z: 44.5 }, name: 'Chital Meadow' },
  playground: { x0: -29, x1: -16.5, z0: 43.2, z1: 50.2, name: "Children's Playground" },
  picnic:     { x0: 40, x1: 51, z0: 43.2, z1: 53, name: 'Picnic Lawn' },
  petting:    { x0: 40.5, x1: 51, z0: 55, z1: 63, gate: { x: 45.5, z: 55 }, name: 'Petting Corner' },
  aviary:     { x: 60.5, z: 53.5, r: 8.2, gate: { x: 60.5, z: 45.3 }, name: 'Walk-through Aviary' },
  deck:       { x0: 4, x1: 14, z0: 42.6, z1: 45.6, top: 0.32, name: 'Lakeside Deck' },
  stable:     { x: -3.5, z: 62.2, name: 'Pony Stable' },
};
export const PROMENADE = { z: 41.6, w: 2.6, x0: -68, x1: 68 };
export const TREEHOUSE_DEFAULT = { x: -30, z: 54 };
export const SUNDIAL = { x: -5.5, z: 43.4 };
export const BRIDGE = { x: -14, z: 58.3, ang: Math.atan2(0.5, 0.866), len: 6.4, w: 1.8 };   // spans the stream

/* horse track: an arc around the east end and south shore of the lake */
export const TRACK = { cx: 10, cz: 52, rx: 27.5, rz: 10.6, a0: -0.84, a1: 2.0, w: 2.8 };
export function trackPoint(a) { return { x: TRACK.cx + TRACK.rx * Math.cos(a), z: Math.min(63.2, TRACK.cz + TRACK.rz * Math.sin(a)) }; }
/* signed lateral distance helper: is (x,z) on the track band? */
export function onTrack(x, z, pad = 0) {
  const qx = (x - TRACK.cx) / TRACK.rx, qz = (z - TRACK.cz) / TRACK.rz;
  const a = Math.atan2(qz, qx);
  if (a < TRACK.a0 - 0.02 || a > TRACK.a1 + 0.02) return false;
  const p = trackPoint(a);
  return Math.hypot(x - p.x, z - p.z) < TRACK.w / 2 + pad;
}

/* gravel / flagstone path polylines (x,z pairs) */
export const PATHS = [
  { kind: 'flag', w: 3.2, pts: [[0, 39.6], [0, 41.6]] },                                         // gate throat
  { kind: 'flag', w: PROMENADE.w, pts: [[-68, 41.6], [68, 41.6]] },                              // promenade
  { kind: 'gravel', w: 1.8, pts: [[-22, 41.6], [-22.5, 51.5], [-24.5, 55.5], [-17.6, 54.3], [-15.6, 55.4]] },       // to the treehouse and bridge
  { kind: 'gravel', w: 1.8, pts: [[-12.4, 61.2], [-8, 62.6], [-3.5, 62.6]] },                    // bridge → stable
  { kind: 'gravel', w: 1.6, pts: [[-30, 41.6], [-31.5, 47.5]] },                                 // treehouse spur
  { kind: 'gravel', w: 1.8, pts: [[-61, 41.6], [-61, 44.6]] },
  { kind: 'gravel', w: 1.8, pts: [[-43, 41.6], [-43, 44.6]] },
  { kind: 'gravel', w: 1.8, pts: [[34, 41.6], [38.5, 45], [39, 54], [45.5, 54.2], [45.5, 55]] }, // east loop → petting
  { kind: 'gravel', w: 1.8, pts: [[52, 41.6], [60.5, 43.5], [60.5, 45.4]] },                      // aviary
  { kind: 'flag', w: 1.6, pts: [[60.5, 45.4], [60.5, 61.5]] },                                    // through the aviary
];

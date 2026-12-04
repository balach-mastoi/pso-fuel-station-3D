# V1 audit — findings confirmed or corrected

Source read: `reference/v1/PSOFutureForecourt.html` (67,010 lines, 1,884,354 bytes). App code starts at line 59,515
(`SECTION: CONFIG`); lines ~400–59,500 are vendored three.js r169 + addons.

| Finding in the brief | Verdict | Evidence |
|---|---|---|
| One 1.88 MB HTML, three.js r169 vendored inline; header still claims an import map | **Confirmed** | Header comment says "The only remote request is the three.js ES module, via the import map above"; there is no `importmap` in the file (0 matches) — stale comment |
| App code ~59,515–67,008 with a TOC (CONFIG … BOOT) | **Confirmed** | TOC at line 400 lists CONFIG, BRAND, DIMS, TEXTURE FACTORY, SIGNAGE ATLASES, GEOMETRY FACTORY, MATERIALS, CORE, BUILDERS×10, ENVIRONMENT×3, SYSTEMS×11, UI, POST, LOOP, BOOT |
| No repo/tests/build; mentions `tools/pso-vendor.mjs` which is absent | **Confirmed** | Banner "Flattened by tools/pso-vendor.mjs"; no such file was supplied |
| Site 120 × 90 m, north road at z −46.5, IN gate x −30, OUT x +30 | **Confirmed** | `D.site {x0:-60,x1:60,z0:-45,z1:45}`, `road.z -46.5`, `gateIn -30`, `gateOut 30` |
| IN on the west violates left-hand-traffic logic | **Confirmed defect** | With the road north of the site, the carriageway next to the station runs westbound under LHT, so the upstream (IN) gate must be east. V2 fixes this (SITE_MASTER_PLAN.md) |
| Main canopy 36 × 20 m, 6 columns, 3 islands, 8 dispensers | **Confirmed** | `can {x0:-18,x1:18,z0:-28,z1:-8}`, `colXZ` 6 entries, `isl.xs [-12,0,12]` |
| Brand constants | **Confirmed** and kept (`src/core/config.js`) | `BRAND` table |
| Logos redrawn with canvas paths, not official artwork | **Confirmed** | `drawRoundel()` builds a disc + 12 straight rays + offset-circle crescent — **inaccurate**: the official mark has a flame-edged sun and a much larger crescent. V2 retraces it from the supplied official image |
| Sun path `sin((h−6)/12·π)·62°`, no real solar maths | **Confirmed** | line 4,745 of app code: `const elev = Math.sin((h - 6) / 12 * Math.PI) * 62;` |
| Stars hashed points; one flat cloud plane; **no moon** | **Confirmed** | 0 matches for "moon" |
| Presets Dawn, Golden hour, Dusk, Night, Rain only | **Confirmed** | `PRESETS` table |
| Thunder brightens exposure, no bolt, no flash-rate limit | **Confirmed** | "thunder" ×5, "lightning" ×0 |
| No wind, storm, fog, dust, Morning/Evening | **Partly corrected** | Fog *does* exist (scene fog, 23 matches) but no mist/dust presets; "wind" appears only as a grass-shader sway constant |
| Grass 40 k High / 20 k Medium / none on Low | **Confirmed** | `TIER.grass` |
| ~12 static capsule figures that sway | **Confirmed** | `figureGeo/buildFigure/updateFigures` |
| Six looping cars + one rickshaw, never enter the station | **Confirmed** | `buildTraffic/updateTraffic` |
| One instanced bird flock, no sound | **Confirmed** | `buildBirds` |
| Audio synthesised, no music/mixer, mute key N | **Confirmed** | "music" ×0 |
| UI crowding on short screens | **Confirmed visually** | `docs/screenshots/v1/hud_1280x720.png` |
| Missing: washrooms, prayer area, tanker, extinguishers, e-stop logic, plates, exit screen, moon, music, drone, park, lake, animals, phone, save, tests | **Confirmed** | 0 matches for washroom, musalla, extinguisher, tanker, plate, drone |
| Budget ≤ 220 calls, ≤ 900 k tris | **Confirmed as documented**; measured 135 calls / 400 k tris on Low | BASELINE.md |

## Other defects noticed

1. **Materials over budget**: 61 registered vs a documented budget of 30 (V1's own checklist flags it as `[OVER]`).
2. **Grades**: V1 lists "Altron Premium" and "Euro 5 Diesel"; the capstone report's product framing is Premier,
   Hi-Octane and Hi-Cetane/diesel. V2 uses the report's names (`src/data/prices.json`).
3. Prices were labelled "2035 concept board" without the OGRA fortnightly-notification caveat.
4. The roundel used straight sun rays; the official mark's sun is flame-edged (see REFERENCE_LOOK.md).
5. No guard per subsystem: a throw during boot leaves the loader on screen.
6. Hard-coded `Math.random()` in places → non-reproducible screenshots. V2 seeds everything (`?seed=`).

# V1 baseline (reference/v1/PSOFutureForecourt.html)

Measured headless (Chromium + SwiftShader, CPU rendering) on the build container, 2026-12-04, by reading
`window.PSO2035.stats()` (V1's own counters; `renderer.info.autoReset = false`, so counts are whole-frame).
**The container was running ten build agents at the same time, so fps / ms are CPU-starved and meaningless as
a performance figure** — they are recorded only for completeness. Draw calls, triangles and counts are exact.

| Metric | 1366 × 768 | 1280 × 720 |
|---|---|---|
| Auto-detected tier | Low | Low |
| Boot to stats available | 684 ms (V1 bootMs 728) | 561 ms (V1 bootMs 565) |
| Draw calls | 135 | 135 |
| Triangles | 400,331 | 400,331 |
| Textures / canvas textures | 37 / 24 | 37 / 24 |
| Geometries | 112 | 112 |
| Materials (V1 budget 30) | 61 | 61 |
| Lights | 8 | 8 |
| Interactables / colliders | 24 / 257 | 24 / 257 |
| JS heap | 40 MB | 36 MB |
| Console errors | 0 | 0 |

Screenshots in `docs/screenshots/v1/`: `hud_1366x768.png`, `hud_1280x720.png` (the crowded HUD of R12: brand chip
top-left, hints panel bottom-left, the 5-row control stack bottom-right colliding with the centre choice cards),
`view_0..4.png` (V1's five built-in viewpoints: spawn/canopy, buildings, Shaheen, AutoWash, plaza), `night.png`,
`rain.png`.

Observations from the screenshots: flat 2D card trees; one flat cloud plane; at night a starfield but no moon; the
control stack on the right covers ~25 % of the screen at 1280 × 720.

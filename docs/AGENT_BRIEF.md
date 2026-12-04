# Swarm agent brief (read first)

Project: /home/user/pso-fuel-station-3D — "PSO Future Forecourt V2 — Hyderabad Flagship", a three.js (0.187) exhibition
simulation of a futuristic Pakistan State Oil flagship station in Hyderabad, Sindh, for a BBA capstone (Group 7A, SZABIST).

1. Read `docs/ARCHITECTURE.md` (the contract: ctx, services, events, file ownership), `docs/REFERENCE_LOOK.md`
   (the six reference images in words — image 4 night canopy is the target look), `src/data/site.js` (master plan,
   coordinates), `src/core/config.js`, `src/engine/{materials,textures,uniforms,batch}.js`, `src/main.js`.
2. The full spec is `/root/.claude/uploads/c98916d9-2172-59dd-83bb-decf72a1448d/98612053-PSO_Forecourt_V2_Swarm_Prompt.md`.
   Read §1 rules (lines 131–145), §2 quality bar (147–157) and YOUR workstream sections (line ranges in your task).
3. V1 (`reference/v1/PSOFutureForecourt.html`, app code from line 59515, table of contents at line 400) has proven
   logic you may port (rewrite into modules): dispensing, kiosk pipeline, AutoWash state machine, LED ramps, DIMS.
   Do not copy its sky, vegetation, people, traffic, birds or UI layout.
4. ONLY create/edit files you own (listed in your task and in ARCHITECTURE.md). Never edit package.json, main.js,
   core/*, engine shared files, other agents' files. If you need a change there, say so in your final report.
   Do NOT run git commands that change state (no commit/add/checkout/stash). Do NOT npm install.
5. Build to YOUR OWN output dir so concurrent agents don't clobber each other:
   `node tools/build.mjs --dev --only=full --outdir=/tmp/claude-0/s/421104301468/scratchpad/<agentname>`
   then probe: `node tools/shot.mjs --file=/tmp/claude-0/s/421104301468/scratchpad/<agentname>/PSO_Future_Forecourt_V2.html
   --out=/tmp/claude-0/s/421104301468/scratchpad/<agentname>/x.png --q="tier=low&autostart=walk" --eval="..." --w=960 --h=540`
   The page exposes `window.PSO` ({ctx, services, bus, U, THREE, log, stats()}). Use `--eval` to move the camera
   (`PSO.ctx.camera.position.set(...); PSO.ctx.camera.lookAt(...)` — if a player module exists, also
   `PSO.ctx.cameraRig.request('inspect', 99)` so nothing overrides your camera) and set weather
   (`PSO.services.weather?.set('night',{instant:true})`). Rendering is CPU (SwiftShader): keep viewports small and
   boots are ~1–30 s. View your screenshots with the Read tool and iterate on what you see. Other agents' modules may be
   stubs or half-built while you work — that's expected; guard with optional chaining.
6. Pure logic goes in `src/sim/*.js` (no DOM, no THREE) with `node --test` tests in `test/*.test.js`
   (run one file: `node --test test/x.test.js`).
7. Quality: exhibition-grade. Real proportions, PBR, detail density (≥ 6 kinds of object per 10×10 m near paths),
   motion, night lighting with emissive LEDs (`mats.led`) that ramp with `U.uNight`. No placeholders, no dead buttons,
   no lorem ipsum, no untextured default grey, zero console errors, no z-fighting (lift decals 0.01–0.02 m or use
   polygonOffset). Performance: merge static geometry with `ctx.batcher`, instance repeats, share materials,
   no per-frame allocation, no long tasks (`await ctx.slice()` in big loops), no shadow-casting point lights.
8. Brand/ethics: only PSO sub-brands by name; invented everything else; no competitor names; invented Sindh-style
   plates; survey numbers only from `ctx.capstone.stats` (show section); simulated numbers tagged SIMULATED;
   no religious audio; ≤ 3 flashes/s; trilingual (English/Urdu/Sindhi) safety and welcome signage.
9. Write files early and often. Finish with a SHORT report (≤ 25 lines): files, public APIs, what you verified
   (tests, screenshots path), known gaps. Do not stop at a partial stub — deliver working, polished features.

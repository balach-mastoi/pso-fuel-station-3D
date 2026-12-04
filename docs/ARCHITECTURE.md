# Architecture — PSO Future Forecourt V2

Read this fully before writing code. It is the contract between swarm agents.

## Build and run

- `npm run build` → `dist/PSO_Future_Forecourt_V2.html` and `dist/PSO_Future_Forecourt_V2_Lite.html` (one offline file each; esbuild bundle inlined by `tools/build.mjs`). three.js **0.187** is the dependency (`import * as THREE from 'three'`, addons from `three/examples/jsm/...`).
- `npm test` → `node --test "test/**/*.test.js"` (pure modules only: no DOM, no THREE).
- `node tools/shot.mjs --out=/abs/path.png --q="tier=low&autostart=walk" --eval="JS" --wait=1500` boots the built file headless (SwiftShader), runs JS in the page, prints `{errors, stats, result}` and screenshots. **Always rebuild before probing** (`node tools/build.mjs --only=full --dev` is fastest). Put screenshots in the scratchpad `/tmp/claude-0/s/421104301468/scratchpad/<yourname>/`, and the good ones that prove a gate in `docs/screenshots/`.
- The test machine renders on the CPU (SwiftShader): ~1–10 fps is normal. Never claim real-GPU frame rates.

## Files and owners (agents never edit files they don't own — ask the orchestrator)

| Owner | Files |
|---|---|
| C0 orchestrator | `src/main.js`, `src/modules.js`, `src/core/*`, `src/engine/{renderer,materials,uniforms,textures,batch}.js`, `src/ui/hud.js`, `src/styles/main.css`, `src/data/site.js`, `src/data/capstone.json`, `tools/{build,dev,shot}.mjs`, `index.html`, `PROGRESS.md` |
| C2 atmosphere | `src/engine/{weather,sky,clouds,precip,lightning,stars,moon}.js`, `src/sim/{solar,lunar,weathermodel,wind}.js`, `src/ui/weatherwheel.js`, `test/{solar,lunar,weather,wind}.test.js`, `docs/WEATHER_SYSTEM.md` |
| C3 landscape/flora | `src/world/{landscape,district}.js`, `src/world/flora/*`, `test/planting.test.js`, `docs/FLORA.md` |
| C4 forecourt | `src/world/forecourt/*`, `src/sim/{dispense,meter,receipt}.js`, `src/data/prices.json`, `test/{dispense,receipt}.test.js`, `docs/HSE_COMPLIANCE_PACK.md` |
| C5+C6 buildings | `src/world/buildings/*`, `src/world/{shaheen,evhub}.js`, `src/sim/{wash,water,charging}.js`, `test/{wash,water,charging}.test.js` |
| C7 digital | `src/digital/*`, `src/sim/{orders,loyalty,recognition}.js`, `tools/exhibit-server.mjs`, `test/{orders,loyalty,recognition}.test.js`, `docs/{ORDERING_AND_APP,SCREENS}.md` |
| C8 people/traffic | `src/vehicles/*` (models only), `src/people/*`, `src/traffic/*`, `src/sim/{journey,queue,idm}.js`, `test/{journey,queue,idm}.test.js`, `docs/TRAFFIC_AND_PEOPLE.md` |
| C9 park/fauna | `src/world/park/*`, `src/engine/water.js`, `src/fauna/*`, `src/sim/{animal,gait,satiety}.js`, `test/{animal,gait,satiety}.test.js`, `docs/FAUNA.md` |
| C10 audio | `src/audio/*`, `src/sim/music.js`, `test/music.test.js`, `docs/AUDIO_DESIGN.md` |
| C11 player | `src/player/*`, `src/sim/drone.js`, `test/drone.test.js`, `docs/DRONE_MANUAL.md` |
| C12+C14 UI/exhibit | `src/ui/*` except hud.js & weatherwheel.js, `src/exhibit/*`, `docs/{PRESENTER_GUIDE,CONTROLS,CAPSTONE_TRACE}.md` |

## Module contract

Every module file listed in `src/modules.js` exports:

```js
export default { id: 'forecourt', label: 'Forecourt & canopy', order: 20, async build(ctx) { ... } };
```

`build` runs once at boot inside a guard (a throw disables only that module). Inside long loops call `await ctx.slice()` (yields when the task has run > 25 ms). Per-frame logic: `ctx.addUpdate('name', (dt, t) => {...}, hz)` — `hz` 0 = every frame; screens 4–8 Hz, NPC logic 10 Hz. Updates are individually guarded. Register your public API on `ctx.services.<name>` during build.

A module may import its own sub-files freely, plus anything in `src/core`, `src/engine`, `src/data`, `src/sim`. **Do not import another agent's module directly**: talk through `ctx.services.*` (always null-safe: `ctx.services.audio?.play(...)`) and the bus, because modules build in order and any one may be disabled.

### `ctx` fields

| Field | What |
|---|---|
| `THREE`, `renderer`, `scene`, `camera`, `R` | `R.setCamera(cam)` swaps the render camera; `R.activeCamera`; `R.bloom` (UnrealBloomPass) |
| `bus` | `on(type, fn)` / `emit(type, payload)` / `once`; `bus.log` ring buffer used by e2e |
| `services` | registry, see below |
| `settings`, `saveSettings()` | persisted settings (`src/core/settings.js` DEFAULTS) |
| `tier`, `tierName` | quality tier object (`src/core/config.js` TIERS): `grass, trees, npc, traffic, rain, shadow, clouds, fur, reflections, maxLights` |
| `U` | shared uniforms (`src/engine/uniforms.js`): `uTime uWet uRain uNight uWind(vec2 m/s) uGust uSunDir uSunColor uMoonDir uCamPos uDust uPhotoSafe uTrample uTrampleCenter` |
| `mats` | material library: `mats.get('paver')`, `mats.make(name, params, {wet, puddles, physical})`, `mats.led(name, color, dayI, nightI)` (auto-ramps with `uNight`), `mats.wetify(m)`. Built-ins: paver paverDark asphalt concrete kerb groundGrass soil steelSatin gunmetal chrome gold aluminium paintWhite/Blue/Green/Yellow/Navy/Pink/Black plasticWhite plasticBlack rubber glass glassDark frosted wood tileWhite halaTile brick plaster hazard markWhite markYellow ledWhite ledBlue ledGreen ledYellow ledPink ledWarm ledRed |
| `tex` | `src/engine/textures.js`: `canvasTex(key,w,h,draw,{repeat,linear})`, `liveTex(w,h)` → `{ctx, tex, redraw(fn)}`, `text(x,str,cx,cy,size,{weight,color,align,maxW,font})`, `urdu(...)`, `rr/fillRR`, `drawQR`, `valueNoise`, `normalFromHeight`, **brand marks** `drawRoundel(x,cx,cy,size)`, `drawShopStop(x,X,Y,W,H)`, `drawVibe(x,X,Y,W,H,bg)`, `roundelTex(size)` |
| `rng(name)` | seeded stream: `r()`, `r.range(a,b)`, `r.int`, `r.pick`, `r.chance`, `r.gauss` — never use Math.random for world content |
| `physics` | `addBox(x,z,w,d,ry,y0,y1,tag)`, `addCircle(x,z,r,y0,y1,tag)`, `addPlatform(x0,z0,x1,z1,top,tag)`, `addHeightFn((x,z)=>h|null)`, `groundAt(x,z)`, `collide(x,z,r,y,h)` → `{x,z,hit}` |
| `groundAt(x,z)` | same as physics.groundAt |
| `interact` | `add({id, pos:{x,y,z}|getPos(), radius, label: str|fn, onUse(), modes:['walk','drive'], enabled?})` → remove fn. The player shows "**E** — label" |
| `insight` | `add({id: cardId, x, z, y})` registers a Capstone Insight card spot (ids below) |
| `hud` | `toast(msg,{kind:'info'|'good'|'warn'|'bad'|'pink'})`, `caption(text,{speaker})`, `prompt(text)`, `status({...})`, `addDock({...})` (max 8, UI agent owns the dock set), `openPanel({id,title,wide,render(el),onClose})`, `closePanel()`, `layer(name)` |
| `input` | `onKey(code, fn, context, prio)` (fn returns true to consume), `isDown(code)`, `consumeMouse()`, `context` ('walk','drive','drone','tour','ride'), `lock()/unlock()`, `idleSeconds` |
| `cameraRig` | `request(owner, prio)` / `release(owner)` / `is(owner)`; owners: player, drone, tour, journey, attract, title, inspect |
| `variant` | Baseline-vs-Standard toggle: `variant.add('flagship'|'baseline', object3d)`; baseline objects start hidden |
| `site`, `areaAt(x,z)` | `SITE` master plan from `src/data/site.js` (also `fuellingPoints()`, `hazardZones()`, `plantingViolations()`) |
| `capstone` | `src/data/capstone.json` — the ONLY source for survey numbers |
| `lights` | `{sun, hemi, moon}` created by main; atmosphere drives them |
| `batcher(parent, name)` | static batching: `b.add(geo, mat, x,y,z, rx,ry,rz, sx,sy,sz)` / `b.addObject(obj)` / `b.flush()` → merged meshes per material |
| `time` | `{t, dt, frame}` |
| `fallback(msg)`, `diag` | report a graceful degradation to the diagnostics overlay |

## Services (public APIs — implement exactly these names; all others may null-check)

- **weather** (C2): `set(id,{duration,instant})`, `get()` → `{id,name,hour,day,condition,cloud,rain,wet,wind:{speed,dir,gust},night,sunElev,sunDir,moonDir,moonPhase,lightningAt}`, `cycle(±1)`, `setClock(h)`, `autoCycle(speed)`, `presets` `[{id,name,icon}]`. Preset ids: `morning dawn sunlight golden evening night windy rainy stormy monsoon dust mist noon`. Emits `weather:change {id}`, `weather:lightning {x,z,dist}`.
- **wind** (C2): `sample(x,z,t)` → `{x,z,speed,gust}` (m/s).
- **forecourt** (C4): `points` (fuelling points with `{id,x,z,kind,dispenser,busy}`), `reservePoint(kind:'car'|'moto'|'shaheen'|'fast', near?)` → point|null, `releasePoint(id)`, `serve(pointId, vehicle, {grade, preset, by:'npc'|'player', helmet, customer})` → Promise `{litres, amount, grade, receipt}` (attendant performs static pad → lift → zero-check → fuel → hang-up → receipt, emitting the pump:* events), `laneStatus()` → `{1:'free'|'busy',...,M,S}`, `emergencyStop(bool)`, `densityCheck(island)`, `prices`.
- **orders** (C7): `menu`, `create({items, channel:'kiosk'|'lane-kiosk'|'app'|'counter'|'drive-thru'|'companion', plate, bay:{x,z}, pay, customer})` → order, `get(id)`, `list()`, `stats()`. Emits `order:placed/status/delivered`.
- **recognition** (C7): `read(vehicle, gate:'in'|'out')` → `{plate, optedIn, name, ...}`.
- **screens** (C7): `register({id, live /*liveTex*/, channel:'mixed'|'promo'|'news'|'weather'|'menu'|'custom', draw?, hz})`; `drawChannel(ctx2d,w,h,t,channel)`. Builders who own a screen mesh create a `liveTex` and register it; C7 renders content.
- **vehicles** (C8): `create(type, {color, plate, seed})` → vehicle object `{group, type, dims:{len,wid,hgt}, filler:{side:+1|-1, x, z}, driverSeat:Vector3, setSteer(a), spinWheels(d), setLights({head,brake,indL,indR,reverse}), setWipers(on), setWindow(open), setDirt(0..1), dispose()}`; `types` list.
- **people** (C8): `create(spec)` → character `{group, setAnim(name), setSpeed(v), lookAt(v3), say(text), carry(prop|null), update(dt)}`; anims: idle walk jog run sit talk phone drink wipe nozzle point wave carry crouch drive ride.
- **traffic**, **journey** (C8): `journey.stats()` (vehicles/h, median dwell, attach rate, windows deliveries…), `journey.active`, `journey.followRandom()` for the Journey Cam (key J), `journey.summon(kind)` for "Show me" demos (`'carWindow'|'moto'|'shaheen'|'ev'|'tanker'`).
- **player** (C11): `mode` ('walk'|'drive'|'ride'|'drone'), `position` (Vector3), `yaw`, `vehicle`, `teleport(x,z,yaw)`, `enterVehicle(v)`, `exitVehicle()`, `setView(name)`, `name`.
- **drone** (C11): `active`, `start()`, `stop()`, `tour()` (Station Tour spline), `state()`.
- **audio** (C10): `ctx` (AudioContext), `play(name, {pos, volume, rate})`, `loop(name, {pos, volume})` → `{stop(), setPos(v3), setVolume(v), setRate(r)}`, `voice(text, {speaker, lang})` (caption + murmur), `bus(name)`, `music` `{on, toggle(), setMood(m)}`, `setListener(camera)`. Sound names: `nozzleLift nozzleClick autoShutoff pumpHum receiptPrinter kioskBeep scannerBeep cashDrawer espresso steamWand grinder chaiPour washBrushes washJets dryer compressor impactWrench staticTick thunder horn hornTap engineIdle indicator doorChime chillerOpen handDryer tap evPlug evChime alarmSoft droneRotor splash uiClick uiOpen camShutter`, plus `bird:<species>` and `animal:<species>:<call>` and `step:<surface>`.
- **park/fauna** (C9): `fauna.animals`, `fauna.feed(id,food)`, `fauna.pet(id)`, `fauna.mount(id)`.
- **exhibit** (C14): `tour.start()`, `card(id)`, `kpi.toggle()`, `baseline.toggle()`, `attract`.
- **title** (C12): set when the UI module owns the title screen (main.js then skips its fallback).

## Events (bus)

`weather:change, weather:lightning, area:enter, gate:entry, gate:exit, plate:read, pump:lift, pump:zero, pump:start, pump:stop, pump:hangup, pump:static, receipt:print, order:placed, order:status, order:delivered, wash:stage, care:stage, ev:session, shaheen:checkin, complaint:opened, complaint:resolved, washroom:rating, cleaner:dispatch, animal:fed, animal:petted, animal:ride, camera:view, drone:state, music:state, exhibit:chapter, exhibit:baseline, safety:xray, safety:estop, tanker:step, drill:step, layout:overflow, title:choice, boot:ready, ui:panel, journey:step`

Payloads are flat objects of primitives (the log drops nested objects).

## Insight card ids (C14 writes the cards; builders place spots)

`zeroCheck qualityPanel densityCheck carWindow inLaneKiosk qrOffer oilChange washroom complaint shaheen helmetCare motoLane evHub staticPad hazardZones tanker rainwater solar park fastLane recognition vibe shopStop baseline fuelink appOrdering screens`

## Site, scale and look

- Metres. +X east, +Z south, north road at z < −65. Left-hand traffic: IN gate east (x 74), OUT gate west (x −59). See `src/data/site.js` (the master plan) — build inside your rectangles. Ground is y = 0; kerbs 0.15; building floors 0.15.
- Look: `docs/REFERENCE_LOOK.md` (the six reference images described in detail). Brand colours in `src/core/config.js`. Night (image 4) is the money shot.
- Only PSO and sub-brands (Shop Stop, VIBE, Carient, Blaze 4T, DEO, Fuelink, DIGICASH, Shaheen, AutoCare, AutoWash, Electro) by name; everything else invented. No competitor brands. No real plates (Sindh-style invented, e.g. `HRA-4821`, `BHR-2217`). Signage trilingual where it is safety or welcome signage: English, Urdu (اردو), Sindhi (سنڌي).
- Survey numbers only from `ctx.capstone.stats`; simulated numbers carry a visible **SIMULATED** tag.
- No religious audio ever. Lightning, LEDs, strobes ≤ 3 flashes/s; respect `ctx.settings.photoSafe`.

## Performance rules

Merge static geometry per material with `ctx.batcher`; use `InstancedMesh` for repeats; share materials via `mats`; canvas textures are drawn once (cache keys) or redrawn at ≤ 8 Hz; never allocate in per-frame loops (reuse vectors); only the sun casts shadows (point/spot lights: `castShadow=false`, keep ≤ `tier.maxLights` real lights in view — use emissive materials for the rest). Dispose GPU resources you replace.

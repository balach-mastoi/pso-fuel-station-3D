# Requirements trace (R1–R28)

Status is updated by C0 at each milestone from evidence in TEST_REPORT.md. Owners per docs/ARCHITECTURE.md.

| ID | Requirement | Owner | Files | Gate | Status |
|---|---|---|---|---|---|
| R1 | Heavy work on weather & graphics | C2 | src/engine/{weather,sky,clouds,precip,lightning,stars,moon}.js | G2, G23 | in progress |
| R2 | Weather shortcut: Rainy, Stormy, Windy, Sunlight, Dawn, Golden Hour, Night, Evening, Morning | C2 | src/ui/weatherwheel.js, src/sim/weathermodel.js | G2 | in progress |
| R3 | Realistic clouds, rain, sun, moon, stars | C2 | src/engine/* | G2 | in progress |
| R4 | Beautiful Hyderabad station styled on image 4 | C4, C5, C3 | src/world/* | G4, G5, G23 | in progress |
| R5 | Cherry, red, blossom, gulmohar, neem trees under HSE rules | C3 | src/world/flora/*, test/planting.test.js | G3, G4 | in progress |
| R6 | Real moving grass | C3 | src/world/flora/grass.js | G3 | in progress |
| R7 | Organised entry/exit, two screens, plate + customer recognition | C7, C4 | src/digital/gates.js, src/sim/recognition.js | G6 | in progress |
| R8 | Commercial roads, detailed vehicles, people | C8, C3 | src/vehicles, src/people, src/traffic, src/world/district.js | G13 | in progress |
| R9 | Ambient natural sound | C10 | src/audio/ambience.js | G15 | in progress |
| R10 | Bird flocks, koel/cuckoo calls | C9, C10 | src/fauna, src/audio/birds.js | G14, G15 | in progress |
| R11 | Relaxing music switchable in Options | C10, C12 | src/audio/music.js, src/ui/options.js | G15 | in progress |
| R12 | No crowded left UI, no zooming out | C0, C12 | src/ui/hud.js, src/styles/main.css | G17 | in progress |
| R13 | VIBE Café, kiosks, in-built app | C5, C7 | src/world/buildings/vibe.js, src/digital/* | G7, G10 | in progress |
| R14 | Mini park with lake and waves | C9 | src/world/park, src/engine/water.js | G14 | in progress |
| R15 | Natural wildlife incl. named breeds, rideable horses | C9 | src/fauna | G14 | in progress |
| R16 | Hand-feed and pet animals | C9 | src/fauna, src/sim/satiety.js | G14 | in progress |
| R17 | Breed-specific animal sounds | C10 | src/audio/animals.js | G15 | in progress |
| R18 | POV + visible full body | C11 | src/player | G16 | in progress |
| R19 | Drone mode tour | C11 | src/player/drone.js, src/sim/drone.js | G16 | in progress |
| R20 | Working nozzle, meter, receipt check, lighting | C4 | src/world/forecourt, src/sim/{dispense,meter,receipt}.js | G5 | in progress |
| R21 | Strict quality, few bugs | C13 (C0) | test/, tools/e2e.mjs | G21–G23 | in progress |
| R22 | Pink PSO Shaheen island with e-scooty/EV and lounge | C6 | src/world/shaheen.js | G9 | in progress |
| R23 | Helmet care, static pad, fire safety, official logos | C4, C0 | src/world/forecourt, src/engine/textures.js | G5, G20 | logos traced ✔; rest in progress |
| R24 | Café & store interiors, in-car kiosks, phone app + Fuelink | C5, C7 | src/world/buildings, src/digital | G7, G10 | in progress |
| R25 | Dispensers/canopy/islands; AutoWash/AutoCare live; rainwater corner | C4, C5 | src/world/* , src/sim/{wash,water}.js | G5, G8 | in progress |
| R26 | LED screens with weather, news, promos | C7 | src/digital/screens.js | G11 | in progress |
| R27 | Full process: arrival → waiting → fuelling → ordering → visit | C8, C14 | src/sim/journey.js, src/exhibit/tour.js | G12, G19 | in progress |
| R28 | Creativity: realism & value | all | extras | G19, G23 | in progress |

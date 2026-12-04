# Art bible

## Palette
| Use | Colour |
|---|---|
| PSO blue / green / yellow | #12509E / #00A65A / #FFD520 (roundel trace: #0B51A0 / #05A34E / #FEDC00) |
| Shop Stop green → yellow | #2E8F1E–#6DBE2B / #F3E600 (logo); store accents #00A651 / #F5E400 |
| VIBE | black #111, red dot #E3141B, white field |
| PSO Shaheen | pink #F0538A, white, soft gold #D8B25A, navy #1B2A44 |
| Steel | gunmetal #30343A (dendriform columns), satin #B8BCC2, white soffit #E9ECEA |
| Ground | dark pavers #6A6D72 (forecourt), asphalt #3A3B3D, kerb #D2CFC6 |
| Hyderabad accents | Hala tile blue #1D5FA8, ajrak red #8E1B1B / indigo #1A2340, sodium street light #FFB24A |
| Night LEDs | coffer blue / green / yellow / white, in-ground lane dots #16D27A, IR camera glow faint red |

## Materials (PBR discipline)
Albedo within ~30–240 sRGB. Metalness 1 only for chrome, gold fenders, aluminium, steel; painted steel 0.85 max with
roughness ≥ 0.38. Every ground material is patched with the global `uWet` hook (albedo ×0.62, roughness → 0.18 or 0.04
in puddles, rain ripples on horizontal faces). Car paint: MeshPhysical clear-coat. Glass: low roughness, transparent,
depthWrite off. Leaves: alpha-tested cards with back-light. Emissive LEDs via `mats.led()` ramp with `uNight`.

## Scale ladder
Dispenser 1.75 m to display top (flagship tower variant up to 2.6 m); island kerb 0.15 m; door 2.1 m; canopy soffit
6.4 m; moto canopy 4.8 m; Shaheen canopy 5.4 m; building parapet 5.6 m; pylon 14 m; vent stacks 4.2 m;
park wall 2.4 m; adult eye height 1.68 m; car 4.4 × 1.75 × 1.45 m; 70 cc motorcycle 1.9 m long.

## Lighting moods
Golden hour (spawn): 3,500 K sun at 3–10°, long shadows, back-lit leaves. Night (money shot, image 4): coffers lit,
floor reflecting them, green lane dots, warm interiors through glass, sodium street lamps outside for contrast.
Rain: wet mirrors, umbrellas, drips. Dust: ochre haze, low contrast. Mist: haloed lamps.

## Signage typography
English: Segoe UI / Helvetica / Arial heavy weights for signs; tracked capitals for fascia. Urdu: Noto Nastaliq Urdu
→ Jameel Noori → system serif fallback. Sindhi uses the Arabic-script Sindhi alphabet (e.g. "ڀلي ڪري آيا" — welcome).
Safety and welcome signs are trilingual: English · اردو · سنڌي.

## Naming
Only PSO and its sub-brands by name: PSO, Shop Stop, VIBE, Carient, Blaze 4T, DEO, Fuelink, DIGICASH, PSO Shaheen,
PSO AutoCare, PSO AutoWash, Electro. Every other business, vehicle and product is invented. Plates are invented
Sindh-style (e.g. HRA-4821). The station is "PSO Hyderabad Flagship, Plot 14-C (fictional), Autobahn Road".

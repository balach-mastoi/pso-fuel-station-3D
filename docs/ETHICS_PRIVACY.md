# Ethics, privacy, welfare and respect

**Disclaimer (title screen, Options → About, every phone app screen):** Student capstone concept by Group 7A,
SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product. Prices and data marked SIMULATED are illustrative.

## Plate and customer recognition (rule 6)
- Every plate is invented (Sindh-style letters + digits generated from a seeded list). A unit test (test/recognition.test.js)
  checks generated plates never match a deny-list of real-plate patterns and that an **opted-out** vehicle never receives a name.
- Personalised greetings only for simulated customers marked "opted in via the PSO app / Fuelink card"; others get a generic greeting.
- Entry screen notice: "Plate recognition in use · data kept 24 h · opt out in the app".
- No face recognition, no access to the player's webcam or microphone, no real faces. The player's own greeting uses the name
  they type at the start (default "Guest"), stored only in the browser's localStorage.

## Animal welfare (rule 7)
No harm, injury, illness or death; animals can always walk away; satiety refuses overfeeding gently; species-appropriate
food only (ducks: grain or lettuce, never bread); riding has no whip or punishment; animals never enter the forecourt.

## Religion and culture (rule 8)
The musalla and wudu area are shown quietly and respectfully. The game never synthesises or plays the adhan, Quranic
recitation or any religious audio (C10 audio design forbids it; there is no such recipe). Cultural details (ajrak,
Sindhi topi, Hala tiles, truck art, wind-catchers) are depicted with dignity.

## Photosensitivity (rule 9)
Lightning, LED screens and signs never exceed 3 flashes per second (unit-tested cap); Photo-safe mode replaces flashes
with a slow glow.

## Accessibility (rule 10)
Captions, large text, colour-blind-safe states, remappable keys, reduced motion, Calm mode, Animal-free mode,
wheelchair routes (ramps, accessible washroom and parking bays).

## Brands
Only PSO and its sub-brands appear by name. No competitor brands. Official logos are used with the disclaimer above;
the team should confirm with the client representative that public display at the exhibition is approved.

/* Module manifest. Each module: export default { id, label, order, build(ctx) }.
   build may be async and should `await ctx.slice()` inside long loops so no
   task blocks the main thread > ~50 ms. Owners in docs/ARCHITECTURE.md. */
import atmosphere from './engine/weather.js';
import landscape from './world/landscape.js';
import district from './world/district.js';
import forecourt from './world/forecourt/index.js';
import buildings from './world/buildings/index.js';
import shaheen from './world/shaheen.js';
import evhub from './world/evhub.js';
import flora from './world/flora/index.js';
import park from './world/park/index.js';
import fauna from './fauna/index.js';
import vehicles from './vehicles/index.js';
import digital from './digital/index.js';
import people from './people/index.js';
import traffic from './traffic/index.js';
import player from './player/index.js';
import audio from './audio/index.js';
import ui from './ui/index.js';
import exhibit from './exhibit/index.js';

export const MODULES = [atmosphere, landscape, district, forecourt, buildings, shaheen, evhub, flora, park, fauna,
  vehicles, digital, people, traffic, player, audio, ui, exhibit].sort((a, b) => a.order - b.order);

/* Sound-name registry. resolve(name, opts) → recipe | null (unknown names are a silent no-op upstream). */
import { FORECOURT } from './forecourt.js';
import { STEPS } from './steps.js';
import { AMBIENCE } from './weather.js';
import { BIRDS, BIRD_ALIASES } from './birds.js';
import { ANIMALS, ANIMAL_ALIASES, DOG_BREEDS } from './animals.js';

export { BIRDS, ANIMALS, STEPS, FORECOURT, AMBIENCE, DOG_BREEDS };
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const STEP_ALIAS = { paver: 'paver', pavers: 'paver', paving: 'paver', concrete: 'paver', stone: 'paver', asphalt: 'asphalt', road: 'asphalt', tarmac: 'asphalt',
  grass: 'grass', lawn: 'grass', gravel: 'gravel', soil: 'gravel', dirt: 'gravel', sand: 'gravel', tile: 'tile', tiles: 'tile', metal: 'tile', marble: 'tile',
  wood: 'wood', deck: 'wood', wooddeck: 'wood', wet: 'wet', water: 'wet', puddle: 'wet', hoof: 'hoof', hooves: 'hoof' };
const CALL_ALIAS = { woof: 'bark', yap: 'bark', miaow: 'meow', mew: 'mew', neigh: 'whinny', honk: 'honk', quack: 'quack', squawk: 'squawk', call: 'call', scream: 'call', baa: 'bleat', snuffle: 'snort' };

const cache = new Map();
export function resolve(name, opts = {}) {
  if (typeof name !== 'string') return null;
  const c = cache.get(name); if (c !== undefined && !name.startsWith('animal:dog')) return c;
  let r = null;
  if (FORECOURT[name]) r = FORECOURT[name];
  else if (AMBIENCE[name]) r = AMBIENCE[name];
  else if (name.startsWith('step:')) r = STEPS[STEP_ALIAS[norm(name.slice(5))]] || null;
  else if (name.startsWith('bird:')) r = BIRDS[BIRD_ALIASES[norm(name.slice(5))]] || null;
  else if (name.startsWith('animal:')) {
    const [, spRaw, callRaw] = name.split(':');
    let sp = norm(spRaw);
    if (sp === 'dog' || sp === 'puppy') sp = ANIMAL_ALIASES[norm(opts.breed)] || 'retriever';
    else sp = ANIMAL_ALIASES[sp] || null;
    if (sp) {
      const call = CALL_ALIAS[norm(callRaw)] || norm(callRaw);
      if (call === 'hoof' || call === 'hooves' || call === 'step') r = STEPS.hoof;
      else if (sp === 'peafowl') r = BIRDS.peafowl;
      else {
        const table = sp === 'fawn' ? ANIMALS.deer : ANIMALS[sp];
        const callKey = sp === 'fawn' ? 'mew' : call;
        r = (table && (table[callKey] && typeof table[callKey] === 'object' ? table[callKey] : table[table.default || (sp === 'fawn' ? 'mew' : '')])) || null;
      }
    }
  }
  if (!name.startsWith('animal:dog')) cache.set(name, r);
  return r;
}

/* catalogue for the Sound Test and offline checks */
export function catalogue() {
  const birds = Object.entries(BIRDS).map(([k, v]) => ({ name: 'bird:' + k, label: v.desc, range: v.range }));
  const animals = [];
  for (const [sp, t] of Object.entries(ANIMALS)) for (const [call, v] of Object.entries(t)) if (v && typeof v === 'object' && v.fn) animals.push({ name: `animal:${sp}:${call}`, label: v.desc, range: v.range, envRate: v.envRate });
  animals.push({ name: 'animal:peafowl:call', label: BIRDS.peafowl.desc, range: BIRDS.peafowl.range });
  animals.push({ name: 'animal:horse:hoof', label: 'Horse — hoofbeats (paver)', range: [300, 3000] });
  const forecourt = Object.keys(FORECOURT).filter(k => k !== 'thunder');
  const steps = Object.keys(STEPS).map(s => 'step:' + s);
  const weather = ['thunder', 'amb:windRumble', 'amb:windWhoosh', 'amb:windWhistle', 'amb:leaves', 'amb:rain', 'amb:rainCanopy', 'amb:rainRoof', 'amb:drips', 'amb:cicadas', 'amb:crickets', 'amb:frogs', 'amb:lake', 'amb:waterfall', 'amb:traffic', 'amb:murmur', 'amb:fridge'];
  return { birds, animals, forecourt, steps, weather };
}

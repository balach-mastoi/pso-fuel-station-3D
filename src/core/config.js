/* BRAND constants (kept from V1) and quality tiers. */
export const BRAND = {
  psoBlue: '#12509E', psoGreen: '#00A65A', psoYellow: '#FFD520', white: '#FFFFFF',
  shopStopGreen: '#00A651', shopStopYellow: '#F5E400', vibeBlack: '#0E0E10',
  shaheenPink: '#F0538A', navy: '#1B2A44', gunmetal: '#2B2F35', hiVis: '#CFFF3D',
  autocareOrange: '#F26522', concrete: '#B9B6AE', asphalt: '#3A3B3D', kerbGrey: '#9E9C95',
  halaBlue: '#1D5FA8', ajrakRed: '#8E1B1B', ajrakIndigo: '#1A2340',
  FONT: '"Segoe UI","Helvetica Neue",Arial,sans-serif',
  URDU: '"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Urdu Typesetting",serif',
};
export const NAME = {
  pso: 'PSO', shopStop: 'Shop Stop', vibe: 'VIBE Café', autocare: 'PSO AutoCare', autowash: 'PSO AutoWash',
  shaheen: 'PSO Shaheen', electro: 'Electro', carient: 'Carient', blaze: 'Blaze 4T', deo: 'DEO',
  fuelink: 'Fuelink', digicash: 'DIGICASH', station: 'PSO Hyderabad Flagship',
};
export const DISCLAIMER = 'Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product. Prices and data marked SIMULATED are illustrative.';

/* Quality tiers. 'exhibition' is tuned for an integrated-GPU laptop at 1080p/30. */
export const TIERS = {
  low:        { name: 'Low',        px: 0.85, shadow: 1024, cascades: 1, grass: 100e3, trees: 0.5, bloom: true, ssao: false, clouds: '2d', rain: 20e3, npc: 20, traffic: 24, reflections: false, fur: false, maxLights: 4 },
  medium:     { name: 'Medium',     px: 1.0,  shadow: 2048, cascades: 1, grass: 400e3, trees: 0.75, bloom: true, ssao: false, clouds: '2d', rain: 35e3, npc: 32, traffic: 40, reflections: false, fur: true, maxLights: 6 },
  exhibition: { name: 'Exhibition', px: 1.0,  shadow: 2048, cascades: 1, grass: 300e3, trees: 0.8, bloom: true, ssao: false, clouds: '2d+', rain: 30e3, npc: 32, traffic: 40, reflections: false, fur: true, maxLights: 6 },
  high:       { name: 'High',       px: 1.25, shadow: 4096, cascades: 1, grass: 900e3, trees: 1.0, bloom: true, ssao: true, clouds: 'volumetric', rain: 50e3, npc: 40, traffic: 60, reflections: true, fur: true, maxLights: 8 },
  ultra:      { name: 'Ultra',      px: 1.5,  shadow: 4096, cascades: 1, grass: 1.5e6, trees: 1.0, bloom: true, ssao: true, clouds: 'volumetric', rain: 60e3, npc: 48, traffic: 72, reflections: true, fur: true, maxLights: 10 },
};
export const BUDGETS = {
  low: { tris: 1e6, calls: 500 }, medium: { tris: 2.5e6, calls: 900 }, exhibition: { tris: 2.5e6, calls: 900 },
  high: { tris: 4.5e6, calls: 1300 }, ultra: { tris: 7e6, calls: 1800 },
};

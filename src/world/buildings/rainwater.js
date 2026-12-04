import * as THREE from 'three'; export async function buildRainwater(ctx, root, M, A) { const d=new THREE.Group(); root.add(d); return {detail:d}; }

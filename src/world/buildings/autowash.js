import * as THREE from 'three'; export async function buildAutoWash(ctx, root, M, A) { const d=new THREE.Group(); root.add(d); return {detail:d}; }

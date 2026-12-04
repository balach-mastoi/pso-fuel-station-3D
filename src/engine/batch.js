/* Static batching: collect (geometry, material, matrix) and merge per
   material into one mesh, so a whole zone costs a handful of draw calls.
   Geometries are normalised to non-indexed position/normal/uv(+color). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function createBatcher(parent, name = 'batch') {
  const groups = new Map();          // material -> { geos: [], shadow }
  const tmp = new THREE.Matrix4();
  const B = {
    /* add(geo, mat, x,y,z, rx,ry,rz, sx,sy,sz)  or add(geo, mat, matrix4) */
    add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      if (x && x.isMatrix4) tmp.copy(x);
      else tmp.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
      const g = norm(geo).applyMatrix4(tmp);
      if (!groups.has(mat)) groups.set(mat, { geos: [], cast: true, receive: true });
      groups.get(mat).geos.push(g);
      return B;
    },
    /* add a whole Object3D subtree (meshes only), baking world transforms */
    addObject(obj) {
      obj.updateMatrixWorld(true);
      obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) { const g = norm(o.geometry).applyMatrix4(o.matrixWorld); const m = o.material; if (!groups.has(m)) groups.set(m, { geos: [], cast: o.castShadow, receive: true }); groups.get(m).geos.push(g); } });
      return B;
    },
    noShadow(mat) { if (groups.has(mat)) groups.get(mat).cast = false; },
    flush() {
      const meshes = [];
      for (const [mat, g] of groups) {
        if (!g.geos.length) continue;
        const merged = mergeGeometries(g.geos, false);
        if (!merged) { console.warn('batch merge failed for', mat.name); continue; }
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, mat); m.name = `${name}:${mat.name}`; m.castShadow = g.cast && !mat.transparent; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
        parent.add(m); meshes.push(m);
        for (const x of g.geos) x.dispose();
      }
      groups.clear();
      return meshes;
    },
  };
  return B;
}
function norm(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {}; g.clearGroups();
  return g;
}

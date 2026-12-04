/* Park static-geometry kit: like ctx.batcher but keeps a per-vertex colour so
   one material (e.g. painted metal) can carry many colours in one draw call.
   add(geo, matKey, x,y,z, rx,ry,rz, sx,sy,sz, color) → merged per material on flush(). */
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _nm = new THREE.Matrix3();

export function createKit(parent, mats, name = 'park') {
  const groups = new Map();   // key -> {arrays..., count}
  const K = {
    tris: 0,
    add(geo, key, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, color = 0xffffff) {
      if (x && x.isMatrix4) { _m.copy(x); color = y ?? 0xffffff; }
      else _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (!g.attributes.normal) g.computeVertexNormals();
      const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, C = g.attributes.color;
      let G = groups.get(key); if (!G) { G = { p: [], n: [], uv: [], c: [] }; groups.set(key, G); }
      _nm.getNormalMatrix(_m); _c.set(color);
      const v = new THREE.Vector3(), nn = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(_m); G.p.push(v.x, v.y, v.z);
        nn.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); G.n.push(nn.x, nn.y, nn.z);
        if (UV) G.uv.push(UV.getX(i), UV.getY(i)); else G.uv.push(0, 0);
        if (C) G.c.push(C.getX(i) * _c.r, C.getY(i) * _c.g, C.getZ(i) * _c.b); else G.c.push(_c.r, _c.g, _c.b);
      }
      K.tris += P.count / 3;
      if (g !== geo) g.dispose();
      return K;
    },
    flush() {
      const out = [];
      for (const [key, G] of groups) {
        if (!G.p.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(G.c, 3));
        geo.computeBoundingSphere();
        const mat = typeof key === 'string' ? mats[key] : key;
        const m = new THREE.Mesh(geo, mat); m.name = `${name}:${mat.name}`;
        m.castShadow = !mat.transparent && !mat.userData.noShadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
        parent.add(m); out.push(m);
      }
      groups.clear();
      return out;
    },
  };
  return K;
}

/* small geometry helpers (all centred, y-up) */
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  boxB: (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),          // sits on y = 0
  cyl: (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s),
  cylB: (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s).translate(0, h / 2, 0),
  sph: (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs),
  cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
  torus: (r, t, rs = 6, ts = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  /* tube along points [[x,y,z]...] */
  tube: (pts, r, seg = 16, rs = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs, false),
  /* rock: displaced icosahedron, deterministic */
  rock: (r, rng, detail = 1) => {
    const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!seen.has(k)) seen.set(k, 0.75 + rng() * 0.45);
      const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f);
    }
    g.computeVertexNormals(); return g;
  },
};

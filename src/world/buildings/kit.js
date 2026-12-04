/* Building kit — shared helpers for the C5/C6 modules (buildings, shaheen, evhub).
   - K = kit(ctx, parent, name): batched primitives (one draw call per material)
   - atlas(ctx, key, W, H, opt): static sign atlas (many signs → one material)
   - screenAtlas(ctx, key, W, H, hz): live screens packed into one liveTex
   - productMaterial(): instanced boxes with a per-instance atlas rect
   Everything is built once; nothing here allocates per frame. */
import * as THREE from 'three';

const GEO = new Map();
export function geo(key, make) { if (!GEO.has(key)) GEO.set(key, make()); return GEO.get(key); }
export const G = {
  box: () => geo('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (seg = 16, top = 1) => geo(`cyl${seg}_${top}`, () => new THREE.CylinderGeometry(top, 1, 1, seg)),
  sph: (w = 14, h = 10) => geo(`sph${w}_${h}`, () => new THREE.SphereGeometry(1, w, h)),
  plane: () => geo('plane', () => new THREE.PlaneGeometry(1, 1)),
  torus: (r = 1, t = 0.08, seg = 24, arc = Math.PI * 2) => geo(`tor${r}_${t}_${seg}_${arc.toFixed(3)}`, () => new THREE.TorusGeometry(r, t, 8, seg, arc)),
  cone: (seg = 12) => geo('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg)),
};

/* plane with UVs in metres / tile, so tiled textures keep their scale when batched */
export function planeUV(w, h, tile = 1) {
  const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
  return g;
}
/* box with world-scaled UVs (per face) */
export function boxUV(w, h, d, tile = 1) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const su = ax > 0.5 ? d : w, sv = ay > 0.5 ? d : h;
    uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile);
  }
  return g;
}

export function kit(ctx, parent, name) {
  const b = ctx.batcher(parent, name);
  const K = {
    b, parent, ctx,
    /* centred box */
    box(m, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { b.add(G.box(), m, x, y, z, rx, ry, rz, w, h, d); return K; },
    /* box standing on y0 */
    boxB(m, x, y0, z, w, h, d, ry = 0) { b.add(G.box(), m, x, y0 + h / 2, z, 0, ry, 0, w, h, d); return K; },
    /* box from two corners (axis aligned) */
    span(m, x0, y0, z0, x1, y1, z1) { b.add(G.box(), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); return K; },
    cyl(m, x, y, z, r, h, seg = 16, rx = 0, ry = 0, rz = 0, top = 1) { b.add(G.cyl(seg, top), m, x, y, z, rx, ry, rz, r, h, r); return K; },
    /* vertical cylinder standing on y0 */
    post(m, x, y0, z, r, h, seg = 12) { b.add(G.cyl(seg), m, x, y0 + h / 2, z, 0, 0, 0, r, h, r); return K; },
    sph(m, x, y, z, r, sy = 1, sx = 1, sz = 1) { b.add(G.sph(), m, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); return K; },
    cone(m, x, y, z, r, h, seg = 12, rx = 0, ry = 0, rz = 0) { b.add(G.cone(seg), m, x, y, z, rx, ry, rz, r, h, r); return K; },
    plane(m, x, y, z, w, h, ry = 0, rx = 0) { b.add(G.plane(), m, x, y, z, rx, ry, 0, w, h, 1); return K; },
    /* horizontal plane (floor decal etc.) */
    flat(m, x, y, z, w, d, ry = 0) { b.add(G.plane(), m, x, y, z, -Math.PI / 2, ry, 0, w, d, 1); return K; },
    torus(m, x, y, z, r, t, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) { b.add(G.torus(1, t / r, 24, arc), m, x, y, z, rx, ry, rz, r, r, r); return K; },
    geo(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { b.add(g, m, x, y, z, rx, ry, rz, sx, sy, sz); return K; },
    /* pipe between two points */
    pipe(m, a, c, r, seg = 8) {
      const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], L = Math.hypot(dx, dy, dz);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L, dy / L, dz / L));
      const mtx = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2), q, new THREE.Vector3(r, L, r));
      b.add(G.cyl(seg), m, mtx); return K;
    },
    /* polyline pipe */
    pipes(m, pts, r, seg = 8) { for (let i = 0; i < pts.length - 1; i++) K.pipe(m, pts[i], pts[i + 1], r, seg); return K; },
    /* textured quad from an atlas rect */
    sign(A, rect, x, y, z, w, h, ry = 0, rx = 0) { b.add(A.quad(rect), A.mat, x, y, z, rx, ry, 0, w, h, 1); return K; },
    flush() { return b.flush(); },
  };
  return K;
}

/* ---------- static sign atlas: many small canvases in one texture ---------- */
export function atlas(ctx, key, W = 2048, H = 2048, opt = {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = opt.bg || '#808080'; x.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let cx = 0, cy = 0, rowH = 0; const PAD = 4;
  let mat;
  if (opt.lit) {
    mat = ctx.mats.make(key, { color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opt.dayI ?? 0.35, roughness: 0.35, metalness: 0, transparent: !!opt.alpha, alphaTest: opt.alpha ? 0.4 : 0 });
    mat.userData.led = { dayI: opt.dayI ?? 0.35, nightI: opt.nightI ?? 1.4 };
  } else {
    mat = ctx.mats.make(key, { map: tex, roughness: opt.rough ?? 0.5, metalness: 0, transparent: !!opt.alpha, alphaTest: opt.alpha ? 0.4 : 0, side: opt.double ? THREE.DoubleSide : THREE.FrontSide });
  }
  const A = {
    tex, mat, canvas: c, ctx2d: x, used: 0,
    /* reserve w×h px and draw into it: draw(x2d, w, h) in local coords */
    add(w, h, draw) {
      w = Math.min(W - 2 * PAD, Math.ceil(w)); h = Math.min(H - 2 * PAD, Math.ceil(h));
      if (cx + w + PAD > W) { cx = 0; cy += rowH + PAD; rowH = 0; }
      if (cy + h + PAD > H) { console.warn('atlas full', key); cy = 0; cx = 0; }
      const X = cx + PAD / 2, Y = cy + PAD / 2;
      x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, w, h); x.clip(); draw(x, w, h); x.restore();
      cx += w + PAD; rowH = Math.max(rowH, h); A.used = cy + rowH;
      return { u0: X / W, u1: (X + w) / W, v0: 1 - (Y + h) / H, v1: 1 - Y / H, w, h };
    },
    /* unit plane geometry mapped to rect (cached per rect) */
    quad(rect) {
      if (rect.geo) return rect.geo;
      const g = new THREE.PlaneGeometry(1, 1); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, rect.u0 + uv.getX(i) * (rect.u1 - rect.u0), rect.v0 + uv.getY(i) * (rect.v1 - rect.v0));
      rect.geo = g; return g;
    },
    /* box whose every face shows the rect */
    boxGeo(rect) {
      if (rect.bgeo) return rect.bgeo;
      const g = new THREE.BoxGeometry(1, 1, 1); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, rect.u0 + uv.getX(i) * (rect.u1 - rect.u0), rect.v0 + uv.getY(i) * (rect.v1 - rect.v0));
      rect.bgeo = g; return g;
    },
    done() { tex.needsUpdate = true; return A; },
  };
  return A;
}

/* ---------- live screen atlas: several screens, one texture, one material ---------- */
export function screenAtlas(ctx, key, W = 1024, H = 1024, hz = 2) {
  const live = ctx.tex.liveTex(W, H);
  const mat = ctx.mats.make(key, { color: 0x000000, emissive: 0xffffff, emissiveMap: live.tex, emissiveIntensity: 1.0, roughness: 0.25, metalness: 0 });
  mat.userData.led = { dayI: 1.05, nightI: 0.9 };
  const regions = [];
  let cx = 0, cy = 0, rowH = 0; const PAD = 4;
  const S = {
    live, mat, regions, visible: true,
    /* draw(x2d, w, h, t, now) is called at hz in local coords */
    add(w, h, draw) {
      if (cx + w + PAD > W) { cx = 0; cy += rowH + PAD; rowH = 0; }
      const X = cx + PAD / 2, Y = cy + PAD / 2; cx += w + PAD; rowH = Math.max(rowH, h);
      const r = { X, Y, w, h, draw, u0: X / W, u1: (X + w) / W, v0: 1 - (Y + h) / H, v1: 1 - Y / H };
      regions.push(r); return r;
    },
    quad(r) {
      if (r.geo) return r.geo;
      const g = new THREE.PlaneGeometry(1, 1); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
      r.geo = g; return g;
    },
    redraw(t) {
      const x = live.ctx;
      for (const r of regions) { x.save(); x.translate(r.X, r.Y); x.beginPath(); x.rect(0, 0, r.w, r.h); x.clip(); r.draw(x, r.w, r.h, t); x.restore(); }
      live.tex.needsUpdate = true;
    },
  };
  ctx.addUpdate(key, (dt, t) => { if (S.visible) S.redraw(t); }, hz);
  return S;
}

/* ---------- instanced product boxes with per-instance atlas rect ---------- */
export function instancedAtlas(ctx, geometry, A, rects, count, name) {
  const mat = A.mat.clone(); mat.name = name;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aRect.xy + uv * aRect.zw;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv = aRect.xy + uv * aRect.zw;\n#endif');
  };
  mat.customProgramCacheKey = () => 'instAtlas';
  const g = geometry.clone();
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  g.setAttribute('aRect', attr);
  const mesh = new THREE.InstancedMesh(g, mat, count); mesh.name = name;
  mesh.castShadow = false; mesh.receiveShadow = true;
  let n = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const I = {
    mesh,
    add(rectIdx, x, y, z, w, h, d, ry = 0) {
      if (n >= count) return false;
      const r = rects[rectIdx % rects.length];
      m4.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(w, h, d));
      mesh.setMatrixAt(n, m4); attr.setXYZW(n, r.u0, r.v0, r.u1 - r.u0, r.v1 - r.v0); n++; return true;
    },
    done() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; attr.needsUpdate = true; mesh.computeBoundingSphere(); return mesh; },
    get n() { return n; },
  };
  return I;
}

/* distance culling for interior groups (2 Hz) */
export function addCull(ctx, list) {
  const v = new THREE.Vector3();
  ctx.addUpdate('cull:' + list.map(l => l.name).join(','), () => {
    const cam = ctx.R.activeCamera; cam.getWorldPosition(v);
    for (const l of list) { const d = Math.hypot(v.x - l.x, v.z - l.z); l.group.visible = d < l.r; if (l.screens) for (const s of l.screens) s.visible = d < l.r; }
  }, 2);
}

/* lit material from a canvas texture that ramps with night */
export function litMat(ctx, name, tex, dayI = 0.5, nightI = 1.6, extra = {}) {
  const m = ctx.mats.make(name, { color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: dayI, roughness: 0.4, metalness: 0, ...extra });
  m.userData.led = { dayI, nightI };
  return m;
}

/* trilingual safety/welcome strip drawer: English, Urdu, Sindhi */
export function tri(T, x, w, h, en, ur, sd, { bg = '#12509E', fg = '#fff', icon = null } = {}) {
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const ox = icon ? h * 0.9 : 0;
  if (icon) icon(x, h * 0.45, h * 0.5, h * 0.36);
  T.text(x, en, ox + (w - ox) / 2, h * 0.27, h * 0.2, { weight: 800, color: fg, maxW: (w - ox) * 0.92 });
  T.urdu(x, ur, ox + (w - ox) / 2, h * 0.56, h * 0.2, fg);
  T.text(x, sd, ox + (w - ox) / 2, h * 0.83, h * 0.17, { weight: 600, color: fg, maxW: (w - ox) * 0.92, font: '"MB Lateefi","Noto Naskh Arabic","Segoe UI",serif' });
}

/* simulated clock: hours from the weather service, else a gentle demo clock */
export function clockHour(ctx) {
  const h = ctx.services.weather?.get?.()?.hour;
  if (typeof h === 'number') return h;
  return 10.5 + ctx.time.t / 120;      // starts at 10:30, 1 game-hour per 2 real minutes
}
export function hhmm(h) { h = ((h % 24) + 24) % 24; const H = Math.floor(h), M = Math.floor((h - H) * 60); return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; }

export function toast(ctx, msg, kind = 'info') { ctx.hud?.toast?.(msg, { kind }); }

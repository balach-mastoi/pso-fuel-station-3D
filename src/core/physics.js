/* Lightweight 2.5-D collision world: static boxes (optionally rotated),
   circles and raised platforms. groundAt(x,z) is the single height query
   that grass, people, cars, animals and the player all share. */
export function createPhysics() {
  const boxes = []; const circles = []; const plats = []; const heightFns = [];
  const P = {
    boxes, circles, plats,
    /* solid box: centre, size, rotation about Y, y range */
    addBox(x, z, w, d, ry = 0, y0 = 0, y1 = 3, tag = '') { const b = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1, tag }; boxes.push(b); return b; },
    addCircle(x, z, r, y0 = 0, y1 = 3, tag = '') { const c = { x, z, r, y0, y1, tag }; circles.push(c); return c; },
    /* walkable raised area: kerbs, floors, decks */
    addPlatform(x0, z0, x1, z1, top, tag = '') { const p = { x0, z0, x1, z1, top, tag }; plats.push(p); return p; },
    addHeightFn(fn) { heightFns.push(fn); },
    groundAt(x, z) {
      let h = 0;
      for (const fn of heightFns) { const v = fn(x, z); if (v != null && v > h) h = v; }
      for (const p of plats) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.top > h) h = p.top;
      return h;
    },
    /* resolve a circle of radius r at (x,z) whose feet are at y; returns corrected {x,z,hit} */
    collide(x, z, r, y = 0, h = 1.7) {
      let hit = false;
      for (const b of boxes) {
        if (y + h < b.y0 || y > b.y1) continue;
        const dx = x - b.x, dz = z - b.z;
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;      // into box space (rotate by +ry)
        const cx = Math.max(-b.hw, Math.min(b.hw, lx)), cz = Math.max(-b.hd, Math.min(b.hd, lz));
        let ox = lx - cx, oz = lz - cz; const d2 = ox * ox + oz * oz;
        if (d2 < r * r) {
          hit = true;
          let nlx, nlz;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); nlx = cx + ox / d * r; nlz = cz + oz / d * r; }
          else { // centre inside: push out the shortest way
            const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
            if (px < pz) { nlx = Math.sign(lx || 1) * (b.hw + r); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz || 1) * (b.hd + r); }
          }
          x = b.x + nlx * b.c + nlz * b.s; z = b.z - nlx * b.s + nlz * b.c;
        }
      }
      for (const c of circles) {
        if (y + h < c.y0 || y > c.y1) continue;
        const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
        if (d < m) { hit = true; const k = d > 1e-6 ? m / d : 1; x = c.x + dx * k; z = c.z + (d > 1e-6 ? dz * k : m); }
      }
      return { x, z, hit };
    },
    blocked(x, z, r, y = 0, h = 1.7) { const o = P.collide(x, z, r, y, h); return o.hit; },
    removeTag(tag) { for (const arr of [boxes, circles, plats]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].tag === tag) arr.splice(i, 1); },
  };
  return P;
}

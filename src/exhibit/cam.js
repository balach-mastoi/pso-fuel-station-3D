/* Cinematic camera used by the title fly-in, the Capstone Tour, "Show me"
   fly-tos and attract mode. It drives ctx.camera while it owns the camera
   rig, and restores the previous render camera, transform and FOV exactly
   on release. Shots: { path:[[x,y,z],...] | from/to, look:[x,y,z] | looks:[...],
   dur (s), fov?, ease? }. No per-frame allocation. */
export function createCineCam(ctx, owner, prio) {
  const { THREE, camera, cameraRig, R } = ctx;
  const saved = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 72, cam: null, ctxName: 'walk', enabled: true };
  const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3(), lookA = new THREE.Vector3(), lookB = new THREE.Vector3();
  let shot = null, curve = null, t = 0, active = false, paused = false, onDone = null;
  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

  const cam = {
    get active() { return active; },
    get paused() { return paused; },
    set paused(p) { paused = !!p; },
    get progress() { return shot ? Math.min(1, t / shot.dur) : 0; },
    begin() {
      if (active) return true;
      if (!cameraRig.request(owner, prio)) return false;
      active = true;
      saved.pos.copy(camera.position); saved.quat.copy(camera.quaternion); saved.fov = camera.fov;
      saved.cam = R.activeCamera; if (R.activeCamera !== camera) R.setCamera(camera);
      return true;
    },
    /* restore=false keeps the current view (used when handing over to gameplay at the title) */
    end(restore = true) {
      if (!active) return;
      active = false; shot = null; curve = null;
      if (restore) { camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov; camera.updateProjectionMatrix(); }
      if (saved.cam && saved.cam !== camera && restore) R.setCamera(saved.cam);
      cameraRig.release(owner);
    },
    play(s, done) {
      shot = { dur: 6, ease: 'inout', ...s }; t = 0; onDone = done || null;
      const pts = (s.path || [s.from, s.to || s.from]).map(v3);
      if (pts.length === 1) pts.push(pts[0].clone());
      curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
      const looks = s.looks || [s.look, s.lookTo || s.look];
      lookA.set(...looks[0]); lookB.set(...(looks[1] || looks[0]));
      if (s.fov) { camera.fov = s.fov; camera.updateProjectionMatrix(); }
      cam.apply(0);
    },
    apply(k) {
      const e = shot.ease === 'linear' ? k : shot.ease === 'out' ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k);
      curve.getPointAt(Math.min(1, Math.max(0, e)), tmpP);
      tmpL.lerpVectors(lookA, lookB, e);
      camera.position.copy(tmpP); camera.lookAt(tmpL);
    },
    update(dt) {
      if (!active) return;
      if (R.activeCamera !== camera) R.setCamera(camera);
      if (!shot) return;
      if (!paused) t += dt;
      const k = Math.min(1, t / shot.dur);
      cam.apply(k);
      if (k >= 1 && onDone) { const f = onDone; onDone = null; f(); }
    },
  };
  ctx.addUpdate('cine:' + owner, (dt) => cam.update(Math.min(dt, 0.1)));
  return cam;
}

/* a standard viewpoint for a world spot: in front of it, raised, looking at it */
export function viewFor(x, z, y = 1.5, dist = 11, height = 4.5, side = 0.6) {
  /* look from the forecourt side (north, -z) unless the spot is in the park, then from the south */
  const dz = z > 38 ? 1 : -1;
  return { from: [x + dist * side, y + height, z + dz * dist], look: [x, y, z] };
}

/* ON-FOOT CONTROLLER — capsule (r 0.36) against the shared physics world:
   WASD + mouse look (pointer lock), Shift run, C crouch (toggle), Space jump,
   gravity, step-up over kerbs ≤ 0.35 m, sub-stepped so a fast frame can't
   tunnel through a dispenser. P.pos is the feet position. */
export const WALK = { radius: 0.36, height: 1.75, crouchH: 1.2, walk: 1.9, run: 5.2, crouch: 1.15, jumpV: 4.0, g: 9.81, step: 0.36, accel: 14, airAccel: 2.5 };

export function createWalk(ctx, P) {
  const { input, physics } = ctx;
  const W = {
    jumpQueued: false,
    look(dt, allowPitch = true) {
      const m = input.consumeMouse(), s = 0.0022 * (ctx.settings.sensitivity || 1), inv = ctx.settings.invertY ? -1 : 1;
      P.yaw -= m.dx * s; if (allowPitch) P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - m.dy * s * inv));
      return m;
    },
    update(dt) {
      W.look(dt);
      const k = (c) => input.isDown(c);
      const fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
      const str = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
      P.running = k('ShiftLeft') && fwd > 0 && !P.crouching;
      const target = P.crouching ? WALK.crouch : P.running ? WALK.run : WALK.walk;
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      let wx = fx * fwd + rx * str, wz = fz * fwd + rz * str; const wl = Math.hypot(wx, wz);
      if (wl > 0) { wx = wx / wl * target; wz = wz / wl * target; }
      const a = (P.onGround ? WALK.accel : WALK.airAccel) * dt;
      let dvx = wx - P.vel.x, dvz = wz - P.vel.z; const dl = Math.hypot(dvx, dvz);
      if (dl > a) { dvx *= a / dl; dvz *= a / dl; }
      P.vel.x += dvx; P.vel.z += dvz;
      if (W.jumpQueued) { W.jumpQueued = false; if (P.onGround && !P.crouching) { P.vy = WALK.jumpV; P.onGround = false; P.jumped = true; } }
      W.move(dt);
      P.speed = Math.hypot(P.vel.x, P.vel.z);
      P.moving = P.speed > 0.25;
      P.phase += dt * P.speed / (P.running ? 2.6 : 1.45) * Math.PI * 2 * 0.5;
      P.crouchT += ((P.crouching ? 1 : 0) - P.crouchT) * Math.min(1, dt * 8);
    },
    /* integrate with collision; returns true if a wall stopped us */
    move(dt) {
      const h = P.crouching ? WALK.crouchH : WALK.height;
      const dist = Math.hypot(P.vel.x, P.vel.z) * dt, n = Math.max(1, Math.ceil(dist / 0.15));
      const sdt = dt / n; let blocked = false;
      for (let i = 0; i < n; i++) {
        let nx = P.pos.x + P.vel.x * sdt, nz = P.pos.z + P.vel.z * sdt;
        /* too-high ledges act like walls */
        const g = physics.groundAt(nx, nz);
        if (g - P.pos.y > WALK.step) {
          const gx = physics.groundAt(nx, P.pos.z), gz = physics.groundAt(P.pos.x, nz);
          if (gx - P.pos.y <= WALK.step) nz = P.pos.z; else if (gz - P.pos.y <= WALK.step) nx = P.pos.x; else { nx = P.pos.x; nz = P.pos.z; }
          blocked = true;
        }
        const c = physics.collide(nx, nz, WALK.radius, P.pos.y + 0.12, h - 0.12);
        if (c.hit) blocked = true;
        /* never accept a correction that drops us onto a higher-than-step surface */
        if (physics.groundAt(c.x, c.z) - P.pos.y <= WALK.step) { P.pos.x = c.x; P.pos.z = c.z; }
      }
      if (blocked) { /* bleed velocity into the wall */ P.vel.multiplyScalar(0.85); }
      P.blocked = blocked;
      const gNow = physics.groundAt(P.pos.x, P.pos.z);
      P.vy -= WALK.g * dt; P.pos.y += P.vy * dt;
      if (P.pos.y <= gNow) {
        if (gNow - P.pos.y > 0.02 && P.onGround) P.stepUp += gNow - P.pos.y;   // view smoothing for kerbs
        P.pos.y = gNow; P.vy = 0; if (!P.onGround) P.landed = true; P.onGround = true;
      } else if (P.onGround && P.pos.y - gNow < 0.4 && P.vy <= 0) { P.stepUp -= P.pos.y - gNow; P.pos.y = gNow; P.vy = 0; }
      else P.onGround = false;
      P.stepUp *= Math.max(0, 1 - dt * 10);
      P.pos.x = Math.max(-255, Math.min(255, P.pos.x)); P.pos.z = Math.max(-255, Math.min(255, P.pos.z));
      return blocked;
    },
  };
  input.onKey('Space', () => { if (P.mode !== 'walk' || !P.started) return false; W.jumpQueued = true; return true; }, 'walk');
  input.onKey('KeyC', () => { if (P.mode !== 'walk' || !P.started) return false; P.crouching = !P.crouching; return true; }, 'walk');
  return W;
}

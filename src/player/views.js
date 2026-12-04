/* ON-FOOT CAMERA VIEWS (V cycles):
   pov-hands     first person, forearms and hands on the camera
   pov-body      first person with the full body (look down: legs and torso; head hidden)
   third-behind  spring arm behind the shoulders
   third-shoulder over-the-shoulder spring arm, camera lag, FOV kick when running
   The spring arm marches outward from the pivot and stops short of any
   physics box/circle, so the camera never ends up inside a wall. */
import * as THREE from 'three';

export const WALK_VIEWS = ['pov-hands', 'pov-body', 'third-behind', 'third-shoulder'];
export const VIEW_LABEL = { 'pov-hands': 'First person — hands', 'pov-body': 'First person — full body', 'third-behind': 'Third person — behind',
  'third-shoulder': 'Third person — over the shoulder', cockpit: 'Cockpit', chase: 'Chase camera', helmet: 'Helmet view', fpv: 'Drone camera', 'drone-chase': 'Drone — third person' };

const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3();

/* march a ray from `from` toward `to`; return the furthest free point */
export function springArm(ctx, from, to, out, r = 0.22) {
  _d.subVectors(to, from); const len = _d.length(); if (len < 1e-4) return out.copy(to);
  _d.divideScalar(len);
  let free = 0; const steps = Math.ceil(len / 0.15);
  for (let i = 1; i <= steps; i++) {
    const s = Math.min(len, i * 0.15), x = from.x + _d.x * s, y = from.y + _d.y * s, z = from.z + _d.z * s;
    if (ctx.physics.collide(x, z, r, y - 0.25, 0.5).hit || y < ctx.physics.groundAt(x, z) + 0.15) break;
    free = s;
  }
  return out.copy(from).addScaledVector(_d, Math.max(0, free - 0.05));
}

export function createWalkViews(ctx, P, avatar) {
  const cam = ctx.camera;
  const V = {
    fov: ctx.settings.fov || 72, snap: true, camPos: new THREE.Vector3(), bodyYaw: P.yaw,
    update(dt) {
      const view = P.walkView, pov = view.startsWith('pov');
      const crouch = P.crouchT, eyeH = 1.63 - 0.55 * crouch;
      const bobOn = ctx.settings.headBob && !ctx.settings.reducedMotion && P.onGround && P.moving;
      const bob = bobOn ? Math.sin(P.phase * 2) * (P.running ? 0.045 : 0.022) : 0;
      const sway = bobOn ? Math.cos(P.phase) * (P.running ? 0.03 : 0.012) : 0;
      /* avatar: faces look direction in POV; turns toward its motion in third person */
      if (pov || !P.moving) {
        if (pov) V.bodyYaw = P.yaw;
        else { let d = P.yaw - V.bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 1.2) V.bodyYaw += d * Math.min(1, dt * 3); }
      } else {
        const my = Math.atan2(-P.vel.x, -P.vel.z); let d = my - V.bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); V.bodyYaw += d * Math.min(1, dt * 10);
      }
      avatar.group.position.set(P.pos.x, P.pos.y, P.pos.z);
      avatar.group.rotation.set(0, V.bodyYaw, 0);
      avatar.group.visible = view !== 'pov-hands';
      avatar.setHeadVisible(!pov);
      avatar.hands.group.visible = view === 'pov-hands';
      if (view === 'pov-body') {          // keep the torso just behind the near plane when looking down
        const back = 0.1 + 0.18 * Math.max(0, -P.pitch);
        avatar.group.position.x += Math.sin(P.yaw) * back; avatar.group.position.z += Math.cos(P.yaw) * back;
      }
      const anim = !P.onGround ? 'jump' : P.crouching ? (P.moving ? 'crouchWalk' : 'crouch') : P.moving ? (P.running ? 'run' : P.speed > 2.6 ? 'jog' : 'walk') : 'idle';
      avatar.update(dt, { anim, speed: P.speed, phase: P.phase, wave: P.waving });
      avatar.hands.update(dt, P.phase, P.moving, P.running, ctx.time.t);
      if (!ctx.cameraRig.is('player')) { V.snap = true; return; }

      const fovT = (ctx.settings.fov || 72) + (P.running ? (pov ? 4 : 9) : 0);
      V.fov += (fovT - V.fov) * Math.min(1, dt * 5);
      if (Math.abs(cam.fov - V.fov) > 0.01) { cam.fov = V.fov; cam.updateProjectionMatrix(); }
      const near = pov ? 0.05 : 0.1; if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      if (pov) {
        const ahead = view === 'pov-body' ? 0.06 : 0;
        cam.position.set(P.pos.x + rx * sway + fx * ahead, P.pos.y + eyeH + bob - P.stepUp, P.pos.z + rz * sway + fz * ahead);
        cam.rotation.set(P.pitch, P.yaw, bobOn ? Math.cos(P.phase) * 0.004 : 0, 'YXZ');
        V.snap = true;
      } else {
        const sh = view === 'third-shoulder';
        const dist = sh ? 1.9 : 3.4, side = sh ? 0.48 : 0, h = (sh ? 1.62 : 1.7) - 0.5 * crouch;
        _p.set(P.pos.x + rx * side, P.pos.y + h - P.stepUp * 0.5, P.pos.z + rz * side);
        const cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
        _t.set(_p.x - fx * cp * dist, _p.y - sp * dist + (sh ? 0.05 : 0.35), _p.z - fz * cp * dist);
        springArm(ctx, _p, _t, _t);
        if (V.snap) { V.camPos.copy(_t); V.snap = false; } else V.camPos.lerp(_t, 1 - Math.exp(-dt * (sh ? 9 : 12)));
        /* never let the lagged camera sit inside something either */
        const c = ctx.physics.collide(V.camPos.x, V.camPos.z, 0.18, V.camPos.y - 0.25, 0.5); V.camPos.x = c.x; V.camPos.z = c.z;
        cam.position.copy(V.camPos);
        cam.rotation.set(P.pitch - (sh ? 0 : 0.08), P.yaw, 0, 'YXZ');
      }
    },
  };
  return V;
}

/* PLAYER AVATAR — a full-body character with a procedural animation set
   (idle, walk, run, crouch, jump, sit/drive, ride, wave), a POV hands rig
   attached to the camera, and the quick customiser panel.
   When C8's rig (services.people.create) is available at spawn time the
   avatar is built from it; otherwise this module's own humanoid is used
   (real adult proportions: 1.72 m, hips 0.92 m, shoulders 1.44 m). */
import * as THREE from 'three';

export const SKIN_TONES = ['#f1d3b8', '#e0b48f', '#c99470', '#a8734f', '#86573a', '#5e3b27'];
export const HAIR_COLS = ['#1b1512', '#3a2618', '#5b3a22', '#7b7b7b'];
export const BUILDS = { slim: 0.9, average: 1.0, broad: 1.12 };
export const OUTFITS = {
  kameez:  { label: 'Shalwar kameez', top: '#e9e4d8', bottom: '#e9e4d8', long: 0.55, shoes: '#4a3526' },
  ajrak:   { label: 'Kurta with ajrak shawl', top: '#1a2340', bottom: '#d9d2c4', long: 0.45, shoes: '#2c2420', shawl: '#8e1b1b' },
  casual:  { label: 'Polo and jeans', top: '#12509e', bottom: '#2c3c5a', long: 0, shoes: '#e8e8e8' },
  abaya:   { label: 'Abaya', top: '#24242a', bottom: '#24242a', long: 0.88, shoes: '#1d1d1d' },
  hiVis:   { label: 'Work shirt and chinos', top: '#00a65a', bottom: '#b8a684', long: 0, shoes: '#3b2b20' },
};
export const HEADWEAR = { none: 'Hair only', hijab: 'Hijab', cap: 'Cap', topi: 'Sindhi topi' };
export const DEFAULT_LOOK = { build: 'average', skin: 2, hair: 0, headwear: 'none', outfit: 'kameez', name: 'Guest' };

const LS = 'pso-forecourt-v2-avatar';
export function loadLook() { try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); return s ? { ...DEFAULT_LOOK, ...s } : null; } catch { return null; } }
export function saveLook(l) { try { localStorage.setItem(LS, JSON.stringify(l)); } catch { /* private mode */ } }

/* ---------- geometry helpers ---------- */
const cap = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
function lathe(profile, seg = 18) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
function joint(parent, x, y, z, name) { const g = new THREE.Group(); g.position.set(x, y, z); g.name = name; parent.add(g); return g; }

function matsFor(ctx, look) {
  const o = OUTFITS[look.outfit] || OUTFITS.kameez;
  const mk = (n, c, r = 0.85, extra = {}) => ctx.mats.make(`player_${n}_${c}`, { color: new THREE.Color(c), roughness: r, metalness: 0, ...extra });
  return {
    skin: mk('skin', SKIN_TONES[look.skin] || SKIN_TONES[2], 0.55),
    hair: mk('hair', HAIR_COLS[look.hair] || HAIR_COLS[0], 0.6),
    top: mk('top', o.top, 0.9), bottom: mk('bottom', o.bottom, 0.92), shoes: mk('shoes', o.shoes, 0.55),
    shawl: o.shawl ? ctx.mats.make('player_ajrakShawl', { map: ajrakTex(ctx), roughness: 0.9 }) : null,
    hijab: mk('hijab', '#2f4f6f', 0.9), capMat: mk('cap', '#12509e', 0.8), eye: mk('eye', '#1a1410', 0.3),
    helmet: ctx.mats.make('player_helmet', { color: 0xf2f2f2, roughness: 0.25, metalness: 0.1 }, { physical: true }),
    visor: ctx.mats.make('player_visor', { color: 0x223344, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55 }),
    topi: ctx.mats.make('player_topi', { map: topiTex(ctx), roughness: 0.7 }),
  };
}
function ajrakTex(ctx) {
  return ctx.tex.canvasTex('ajrakShawl', 128, 128, (x, w, h) => {
    x.fillStyle = '#8e1b1b'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const cx = i * 32 + 16, cy = j * 32 + 16; x.fillStyle = '#1a2340'; x.beginPath();
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = k % 2 ? 6 : 13; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.fill();
      x.fillStyle = '#efe6d2'; x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fill();
    }
    x.strokeStyle = '#1a2340'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
  }, { repeat: [2, 2] });
}
function topiTex(ctx) {
  return ctx.tex.canvasTex('sindhiTopi', 256, 64, (x, w, h) => {
    x.fillStyle = '#7a1420'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const cx = i * 16 + 8; x.fillStyle = i % 2 ? '#e6b422' : '#1d5fa8'; x.beginPath(); x.moveTo(cx, 10); x.lineTo(cx + 6, 32); x.lineTo(cx, 54); x.lineTo(cx - 6, 32); x.fill();
      x.fillStyle = '#ffffff'; x.fillRect(cx - 1.5, 30, 3, 3);
    }
    x.fillStyle = '#e6b422'; x.fillRect(0, 0, w, 4); x.fillRect(0, h - 4, w, 4);
  }, { repeat: [2, 1] });
}

/* ---------- the fallback humanoid ---------- */
function buildHumanoid(ctx, look) {
  const M = matsFor(ctx, look), o = OUTFITS[look.outfit] || OUTFITS.kameez, B = BUILDS[look.build] || 1;
  const root = new THREE.Group(); root.name = 'playerAvatar';
  const J = {};
  J.hips = joint(root, 0, 0.92, 0, 'hips');
  /* pelvis + torso (lathe so shoulders, chest and waist read correctly) */
  mesh(lathe([[0, -0.08], [0.15, -0.07], [0.165, 0.0], [0.15, 0.08], [0, 0.1]], 16), M.bottom, 0, 0, 0, J.hips).scale.set(B, 1, 0.75);
  J.spine = joint(J.hips, 0, 0.06, 0, 'spine');
  const torso = mesh(lathe([[0, 0], [0.145, 0.0], [0.15, 0.12], [0.168, 0.26], [0.18, 0.36], [0.17, 0.42], [0.11, 0.47], [0.06, 0.49], [0, 0.49]], 18), M.top, 0, 0, 0, J.spine);
  torso.scale.set(B, 1, 0.68);
  if (o.long > 0) {   // kameez / kurta / abaya skirt panel from the waist down
    const L = o.long;
    J.skirt = mesh(lathe([[0.158, 0.05], [0.17, -0.1], [0.19 + L * 0.06, -0.12 - L * 0.5], [0.205 + L * 0.08, -0.14 - L * 0.62], [0.2 + L * 0.08, -0.145 - L * 0.62]], 18).translate(0, 0, 0), M.top, 0, 0, 0, J.hips);
    J.skirt.scale.set(B, 1, 0.8); J.skirt.material = M.top; J.skirt.geometry.computeVertexNormals();
    J.skirt.material.side = THREE.DoubleSide;
  }
  if (M.shawl) { const s = mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 18, Math.PI * 1.3), M.shawl, 0, 0.43, 0.01, J.spine); s.rotation.set(Math.PI / 2, 0, -Math.PI * 0.15); s.scale.set(B, 0.75, 1); }
  J.neck = joint(J.spine, 0, 0.48, 0, 'neck');
  mesh(cap(0.05, 0.06), M.skin, 0, 0.04, 0, J.neck);
  J.head = joint(J.neck, 0, 0.1, 0.0, 'head');
  const skull = mesh(new THREE.SphereGeometry(0.1, 20, 16), M.skin, 0, 0.1, 0, J.head); skull.scale.set(0.92, 1.15, 1.02);
  mesh(new THREE.SphereGeometry(0.06, 12, 10), M.skin, 0, 0.035, -0.035, J.head).scale.set(1.1, 0.8, 1.0);   // jaw
  mesh(new THREE.ConeGeometry(0.016, 0.04, 8), M.skin, 0, 0.1, -0.105, J.head).rotation.x = -Math.PI / 2;     // nose
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.012, 8, 6), M.eye, s * 0.035, 0.125, -0.088, J.head);
    mesh(new THREE.SphereGeometry(0.022, 8, 6), M.skin, s * 0.093, 0.105, 0, J.head).scale.set(0.5, 1, 0.8);
  }
  J.hairGroup = joint(J.head, 0, 0, 0, 'hair');
  setHeadwear(J, M, look.headwear);

  /* arms */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R';
    const sh = J['sh' + k] = joint(J.spine, s * 0.2 * B, 0.42, 0, 'shoulder' + k);
    mesh(new THREE.SphereGeometry(0.058, 12, 10), M.top, 0, 0, 0, sh);
    mesh(cap(0.047, 0.22), M.top, 0, -0.15, 0, sh);
    const el = J['el' + k] = joint(sh, 0, -0.3, 0, 'elbow' + k);
    mesh(cap(0.04, 0.2), look.outfit === 'casual' || look.outfit === 'hiVis' ? M.skin : M.top, 0, -0.13, 0, el);
    const wr = J['wr' + k] = joint(el, 0, -0.26, 0, 'wrist' + k);
    mesh(new THREE.SphereGeometry(0.045, 10, 8), M.skin, 0, -0.06, 0, wr).scale.set(0.7, 1.3, 0.45);
    mesh(cap(0.012, 0.05, 6), M.skin, s * -0.035, -0.04, -0.012, wr).rotation.z = s * 0.6;   // thumb
  }
  /* legs */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R';
    const th = J['th' + k] = joint(J.hips, s * 0.09 * B, -0.02, 0, 'thigh' + k);
    const loose = look.outfit === 'kameez' || look.outfit === 'ajrak';
    mesh(cap(loose ? 0.082 : 0.072, 0.32), M.bottom, 0, -0.22, 0, th);
    const kn = J['kn' + k] = joint(th, 0, -0.45, 0, 'knee' + k);
    mesh(cap(loose ? 0.07 : 0.055, 0.32), M.bottom, 0, -0.2, 0, kn);
    const an = J['an' + k] = joint(kn, 0, -0.43, 0, 'ankle' + k);
    const shoe = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.26, 2, 1, 3), M.shoes, 0, -0.035, -0.06, an);
    roundBox(shoe.geometry, 0.035);
  }
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return { root, J, M };
}
function roundBox(g, r) { const p = g.attributes.position; const v = new THREE.Vector3(); g.computeBoundingBox(); const b = g.boundingBox;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y > b.max.y - 0.01 && Math.abs(v.z - b.min.z) < 0.03) v.y -= r * 0.6; if (v.z < b.min.z + 0.01) v.y = Math.min(v.y, b.max.y - r); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); }

function setHeadwear(J, M, kind) {
  const g = J.hairGroup; while (g.children.length) g.remove(g.children[0]);
  if (kind === 'hijab') {
    const h = mesh(new THREE.SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), M.hijab, 0, 0.1, 0.008, g); h.scale.set(0.95, 1.18, 1.05);
    const face = mesh(new THREE.TorusGeometry(0.095, 0.014, 6, 20), M.hijab, 0, 0.09, -0.085, g); face.scale.set(0.85, 1.15, 1);
    mesh(lathe([[0.07, 0.04], [0.11, -0.04], [0.2, -0.17], [0.19, -0.18]], 18), M.hijab, 0, 0, 0.0, g).material.side = THREE.DoubleSide;
  } else {
    const hair = mesh(new THREE.SphereGeometry(0.106, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hair, 0, 0.115, 0.006, g); hair.scale.set(0.95, 1.08, 1.06);
    mesh(new THREE.SphereGeometry(0.1, 14, 10), M.hair, 0, 0.1, 0.03, g).scale.set(0.9, 1.05, 0.9);
    if (kind === 'cap') {
      mesh(new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.capMat, 0, 0.13, 0.004, g).scale.set(0.97, 0.95, 1.05);
      const brim = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 16, 1, false, Math.PI * 0.5, Math.PI), M.capMat, 0, 0.135, -0.09, g); brim.scale.set(1.2, 1, 1.1); brim.rotation.x = 0.12;
    } else if (kind === 'topi') {
      const t = mesh(new THREE.CylinderGeometry(0.104, 0.108, 0.075, 22, 1, true), M.topi, 0, 0.19, 0.005, g); t.material.side = THREE.DoubleSide;
      mesh(new THREE.CircleGeometry(0.104, 22), M.topi, 0, 0.2275, 0.005, g).rotation.x = -Math.PI / 2;
    }
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
}
function buildHelmet(M) {
  const g = new THREE.Group(); g.name = 'helmet';
  const shell = mesh(new THREE.SphereGeometry(0.15, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), M.helmet, 0, 0.1, 0.01, g); shell.scale.set(0.98, 1.08, 1.12);
  mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24, Math.PI), M.helmet, 0, 0.03, 0.02, g).rotation.set(0, Math.PI / 2, Math.PI / 2);
  const stripe = mesh(new THREE.BoxGeometry(0.03, 0.01, 0.3), M.capMat, 0, 0.255, 0.01, g); stripe.rotation.x = 0;
  const visorPivot = joint(g, 0, 0.17, -0.06, 'visorPivot');
  const visor = mesh(new THREE.SphereGeometry(0.158, 20, 8, Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.3), M.visor, 0, -0.07, 0.07, visorPivot);
  visor.castShadow = false; g.userData.visor = visorPivot;
  return g;
}

/* ---------- animation ----------
   Rig faces -Z. For limbs hanging down, +x rotation swings them forward;
   knees bend with -x, elbows with +x; spine +x leans back. oL/oR = arm
   abduction (outward), thZ = leg splay. */
const lerp = THREE.MathUtils.lerp;
function poseHumanoid(J, st, dt) {
  const { anim, speed = 0, phase = 0 } = st;
  const sw = Math.sin(phase), cw = Math.cos(phase);
  const T = { hipsY: 0.92, spineX: 0, neckX: 0, thL: 0, thR: 0, knL: 0, knR: 0, anL: 0, anR: 0, shL: 0, shR: 0, oL: 0.08, oR: 0.08, elL: 0.15, elR: 0.15, thZ: 0 };
  if (anim === 'walk' || anim === 'run' || anim === 'jog') {
    const run = anim === 'run' ? 1 : anim === 'jog' ? 0.6 : 0, a = lerp(0.42, 0.75, run);
    T.thL = sw * a; T.thR = -sw * a;
    T.knL = -Math.max(0, -Math.sin(phase - 0.6)) * lerp(0.9, 1.6, run) - 0.06; T.knR = -Math.max(0, Math.sin(phase - 0.6)) * lerp(0.9, 1.6, run) - 0.06;
    T.anL = Math.max(0, sw) * 0.2; T.anR = Math.max(0, -sw) * 0.2;
    T.shL = -sw * lerp(0.35, 0.8, run); T.shR = sw * lerp(0.35, 0.8, run);
    T.elL = lerp(0.25, 1.4, run); T.elR = lerp(0.25, 1.4, run);
    T.hipsY = 0.92 - Math.abs(cw) * lerp(0.025, 0.06, run) + 0.01; T.spineX = -lerp(0.04, 0.2, run);
  } else if (anim === 'crouch' || anim === 'crouchWalk') {
    const m = anim === 'crouchWalk' ? 1 : 0;
    T.hipsY = 0.56; T.spineX = -0.35; T.neckX = 0.3;
    T.thL = 1.05 + sw * 0.3 * m; T.thR = 1.05 - sw * 0.3 * m;
    T.knL = -1.9 + Math.max(0, sw) * 0.2 * m; T.knR = -1.9 + Math.max(0, -sw) * 0.2 * m; T.anL = 0.8; T.anR = 0.8;
    T.shL = 0.35; T.shR = 0.35; T.elL = 0.9; T.elR = 0.9;
  } else if (anim === 'sit' || anim === 'drive') {
    T.hipsY = st.seatY ?? 0.45; T.thL = 1.45; T.thR = 1.45; T.knL = -1.3; T.knR = -1.3; T.anL = -0.1; T.anR = -0.1; T.spineX = 0.12; T.thZ = 0.08;
    if (anim === 'drive') { T.shL = 0.95; T.shR = 0.95; T.elL = 0.7; T.elR = 0.7; T.oL = 0.18; T.oR = 0.18; }
  } else if (anim === 'ride') {
    T.hipsY = st.seatY ?? 0.78; T.thL = 1.0; T.thR = 1.0; T.knL = -1.45; T.knR = -1.45; T.anL = 0.4; T.anR = 0.4; T.thZ = 0.2; T.spineX = -0.28;
    T.shL = 1.05; T.shR = 1.05; T.elL = 0.55; T.elR = 0.55; T.oL = 0.3; T.oR = 0.3;
  } else if (anim === 'jump') {
    T.thL = 0.5; T.thR = 0.2; T.knL = -0.9; T.knR = -0.5; T.anL = 0.3; T.shL = -0.4; T.shR = -0.4; T.oL = 0.5; T.oR = 0.5; T.elL = 0.4; T.elR = 0.4;
  } else { // idle with breathing
    const b = Math.sin(st.t * 1.6); T.spineX = 0.01 * b; T.oL = 0.09 + 0.01 * b; T.oR = 0.09 + 0.01 * b; T.hipsY = 0.92 + 0.004 * b; T.elL = T.elR = 0.12;
  }
  if (st.wave) { T.oR = 2.6; T.shR = 0; T.elR = 0.4 + 0.35 * (1 + Math.sin(st.t * 9)); }
  const k = Math.min(1, dt * (speed > 3 ? 16 : 12));
  const L = (o, prop, v) => { o.rotation[prop] += (v - o.rotation[prop]) * k; };
  J.hips.position.y += (T.hipsY - J.hips.position.y) * k; L(J.spine, 'x', T.spineX); L(J.neck, 'x', T.neckX);
  L(J.thL, 'x', T.thL); L(J.thR, 'x', T.thR); L(J.thL, 'z', -T.thZ); L(J.thR, 'z', T.thZ);
  L(J.knL, 'x', T.knL); L(J.knR, 'x', T.knR); L(J.anL, 'x', T.anL); L(J.anR, 'x', T.anR);
  L(J.shL, 'x', T.shL); L(J.shR, 'x', T.shR); L(J.shL, 'z', -T.oL); L(J.shR, 'z', T.oR); L(J.elL, 'x', T.elL); L(J.elR, 'x', T.elR);
  if (J.skirt) J.skirt.rotation.x = Math.max(J.thL.rotation.x, J.thR.rotation.x) * 0.35;
}

/* ---------- public: create the avatar ---------- */
export function createAvatar(ctx, look) {
  const A = { look: { ...look }, group: new THREE.Group(), rig: null, external: null, headVisible: true, helmetOn: false, visorUp: false, state: { anim: 'idle', speed: 0, phase: 0, t: 0 } };
  A.group.name = 'player';
  ctx.scene.add(A.group);
  function build() {
    if (A.rig) { A.group.remove(A.rig.root); }
    if (A.external) { A.group.remove(A.external.group); A.external = null; }
    const P = ctx.services.people;
    if (P?.create) {
      try {
        const ch = P.create({ role: 'player', player: true, build: A.look.build, skin: A.look.skin, skinTone: SKIN_TONES[A.look.skin], hair: A.look.hair,
          headwear: A.look.headwear, hijab: A.look.headwear === 'hijab', cap: A.look.headwear === 'cap', outfit: A.look.outfit, name: A.look.name, seed: 7 });
        if (ch && ch.group) { A.external = ch; A.group.add(ch.group); ch.group.traverse(m => { if (m.isMesh) m.castShadow = true; }); }
      } catch (e) { console.warn('[player] people rig failed, using own avatar', e); A.external = null; }
    }
    if (!A.external) {
      A.rig = buildHumanoid(ctx, A.look);
      A.group.add(A.rig.root);
      A.helmet = buildHelmet(A.rig.M); A.helmet.visible = A.helmetOn; A.rig.J.head.add(A.helmet);
      A.rig.J.hairGroup.visible = !A.helmetOn;
    }
    A.setHeadVisible(A.headVisible);
  }
  A.setLook = (l) => { A.look = { ...A.look, ...l }; build(); hands.setSkin(A.rig?.M.skin, A.rig?.M.top); };
  A.setHeadVisible = (v) => {
    A.headVisible = v;
    const head = A.rig ? A.rig.J.head : A.external?.group.getObjectByName('head') || A.external?.group.getObjectByName('Head');
    if (head) head.visible = v;
    A.external?.setHeadVisible?.(v);
  };
  A.setHelmet = (on) => { A.helmetOn = on; if (A.helmet) A.helmet.visible = on; if (A.rig) A.rig.J.hairGroup.visible = !on; };
  A.setVisor = (up) => { A.visorUp = up; if (A.helmet) A.helmet.userData.visor.rotation.x = up ? 1.1 : 0; };
  A.update = (dt, st) => {
    Object.assign(A.state, st); A.state.t += dt;
    if (A.external) {
      const map = { idle: 'idle', walk: 'walk', jog: 'jog', run: 'run', crouch: 'crouch', crouchWalk: 'crouch', jump: 'idle', sit: 'sit', drive: 'drive', ride: 'ride' };
      if (A._extAnim !== A.state.anim) { A._extAnim = A.state.anim; A.external.setAnim?.(map[A.state.anim] || 'idle'); }
      A.external.setSpeed?.(A.state.speed || 0); A.external.update?.(dt);
    } else poseHumanoid(A.rig.J, A.state, dt);
  };
  const hands = createHands(ctx);
  A.hands = hands;
  build();
  hands.setSkin(A.rig?.M.skin, A.rig?.M.top);
  return A;
}

/* ---------- POV hands: forearms + hands parented to the camera ---------- */
function createHands(ctx) {
  const g = new THREE.Group(); g.name = 'povHands'; ctx.camera.add(g); g.visible = false;
  const skin = new THREE.MeshStandardMaterial({ color: 0xc99470, roughness: 0.55 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9 });
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); g.add(a);
    const fore = new THREE.Mesh(cap(0.034, 0.26, 10), skin); fore.rotation.x = Math.PI / 2; fore.position.z = 0.13; a.add(fore);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.12, 14, 1, true), sleeve); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.3; cuff.material.side = THREE.DoubleSide; a.add(cuff);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin); palm.scale.set(0.95, 0.42, 1.25); palm.position.set(0, 0, -0.04); a.add(palm);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(cap(0.0105, 0.045, 6), skin); f.rotation.x = Math.PI / 2 - 0.35; f.position.set((i - 1.5) * 0.021, -0.012, -0.1 - (i === 1 || i === 2 ? 0.006 : 0)); a.add(f); }
    const th = new THREE.Mesh(cap(0.012, 0.04, 6), skin); th.rotation.set(Math.PI / 2, 0, s * 0.9); th.position.set(-s * 0.045, 0.0, -0.05); a.add(th);
    a.position.set(s * 0.2, -0.24, -0.34); a.rotation.set(0.2, -s * 0.12, s * 0.25);
    a.userData.base = a.position.clone(); a.userData.side = s;
    arms.push(a);
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.renderOrder = 2; } });
  return {
    group: g,
    setSkin(sk, sl) { if (sk) skin.color.copy(sk.color); if (sl) sleeve.color.copy(sl.color); },
    update(dt, phase, moving, run, t) {
      for (const a of arms) {
        const s = a.userData.side, b = a.userData.base;
        const sw = moving ? Math.sin(phase + (s > 0 ? Math.PI : 0)) : 0;
        a.position.set(b.x, b.y + (moving ? Math.abs(Math.cos(phase)) * 0.012 : Math.sin(t * 1.6) * 0.003), b.z + sw * (run ? 0.07 : 0.035));
      }
    },
  };
}

/* ---------- customiser panel ---------- */
export function openCustomiser(ctx, avatar, onDone) {
  const look = { ...avatar.look, name: ctx.settings.playerName || avatar.look.name };
  ctx.hud.openPanel({
    id: 'avatar', title: 'Your character', wide: false,
    render(el) {
      const sw = (arr, key) => arr.map((c, i) => `<button class="pc-sw" data-k="${key}" data-v="${i}" style="background:${c}" aria-label="${key} ${i + 1}"></button>`).join('');
      const opts = (obj, key) => Object.entries(obj).map(([k, v]) => `<button class="pc-opt" data-k="${key}" data-v="${k}">${typeof v === 'string' ? v : v.label}</button>`).join('');
      el.innerHTML = `<div class="pc-grid">
        <label>Name <input class="pc-name" maxlength="18" value="${String(look.name).replace(/"/g, '&quot;')}"></label>
        <div><b>Build</b><div class="pc-row">${opts({ slim: 'Slim', average: 'Average', broad: 'Broad' }, 'build')}</div></div>
        <div><b>Skin tone</b><div class="pc-row">${sw(SKIN_TONES, 'skin')}</div></div>
        <div><b>Hair</b><div class="pc-row">${sw(HAIR_COLS, 'hair')}</div></div>
        <div><b>Head</b><div class="pc-row">${opts(HEADWEAR, 'headwear')}</div></div>
        <div><b>Outfit</b><div class="pc-row">${opts(OUTFITS, 'outfit')}</div></div>
        <p class="pc-note">Your name appears on the opt-in welcome screens. Nothing is uploaded; the look is saved on this computer only.</p>
        <button class="btn primary pc-go">Start</button></div>`;
      const mark = () => el.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', String(look[b.dataset.k]) === b.dataset.v));
      mark();
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (b) { const k = b.dataset.k; look[k] = (k === 'skin' || k === 'hair') ? +b.dataset.v : b.dataset.v; avatar.setLook(look); mark(); }
        if (e.target.closest('.pc-go')) ctx.hud.closePanel();
      });
      el.querySelector('.pc-name').addEventListener('input', (e) => { look.name = e.target.value.trim() || 'Guest'; });
    },
    onClose() {
      ctx.settings.playerName = look.name || 'Guest'; ctx.saveSettings();
      avatar.setLook(look); saveLook(look); onDone && onDone(look);
    },
  });
}

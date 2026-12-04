/* Player vehicles: a mid-size sedan and a 70cc commuter motorcycle, built
   procedurally when C8's vehicle library (services.vehicles) is not there.
   Both follow the services.vehicles object contract:
   { group, type, kind, dims, filler, driverSeat, setSteer, spinWheels, setLights,
     setWipers, setWindow, setDirt, dispose } and face -Z (modelYaw 0).
   Also: the cockpit interior (dash, steering wheel, PSO air-freshener, phone in
   a dash mount) that is added to whichever car the player drives. */
import * as THREE from 'three';

export const PLATE = 'HRA-2035';

function plateTex(ctx) {
  return ctx.tex.canvasTex('playerPlate', 256, 64, (x, w, h) => {
    x.fillStyle = '#f4f4ef'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#111'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = '#1d5fa8'; x.fillRect(8, 8, 44, h - 16);
    ctx.tex.text(x, 'SINDH', 30, 32, 11, { color: '#fff', weight: 800 });
    ctx.tex.text(x, PLATE, 152, 34, 38, { color: '#111', weight: 800, maxW: 186 });
  });
}
function rimTex(ctx) {
  return ctx.tex.canvasTex('playerRim', 128, 128, (x, w) => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#d8dadc'); g.addColorStop(0.8, '#9ea2a6'); g.addColorStop(1, '#55585c');
    x.fillStyle = '#1a1a1c'; x.fillRect(0, 0, w, w); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
    x.fillStyle = '#1a1a1c'; for (let i = 0; i < 5; i++) { x.save(); x.translate(64, 64); x.rotate(i / 5 * Math.PI * 2 + 0.6); x.beginPath(); x.ellipse(0, -34, 9, 18, 0, 0, 7); x.fill(); x.restore(); }
    x.fillStyle = '#c9ccd0'; x.beginPath(); x.arc(64, 64, 11, 0, 7); x.fill();
  });
}

function emissive(color, i = 0) { return new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(color), emissiveIntensity: i, roughness: 0.3 }); }
function addMesh(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

/* ---------------- sedan ---------------- */
export function buildCar(ctx, { color = 0xe9eef3 } = {}) {
  const g = new THREE.Group(); g.name = 'playerCar';
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 });
  const trim = ctx.mats.get('plasticBlack'), chrome = ctx.mats.get('chrome'), rubber = ctx.mats.get('rubber');
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1e2a33, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  /* body side profile, extruded across the width; wheel arches cut in */
  const s = new THREE.Shape();
  s.moveTo(-2.2, 0.3); s.lineTo(-1.74, 0.3); s.absarc(-1.36, 0.33, 0.38, Math.PI, 0, true); s.lineTo(0.98, 0.3);
  s.absarc(1.36, 0.33, 0.38, Math.PI, 0, true); s.lineTo(2.2, 0.3); s.lineTo(2.24, 0.62); s.lineTo(2.18, 0.84); s.lineTo(2.02, 0.98);
  s.lineTo(1.42, 1.0); s.lineTo(-0.84, 0.98); s.lineTo(-1.1, 0.93); s.lineTo(-2.08, 0.8); s.lineTo(-2.24, 0.64); s.lineTo(-2.2, 0.3);
  const W = 1.72;
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: W - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  bodyGeo.rotateY(-Math.PI / 2); bodyGeo.translate((W - 0.12) / 2, 0, 0);   // shape x → +z (rear), extrude → x
  const body = addMesh(g, bodyGeo, paint, 0, 0, 0);
  /* greenhouse: roof, pillars, windscreen, rear glass and four side windows */
  const roof = addMesh(g, new THREE.BoxGeometry(1.36, 0.05, 0.92), paint, 0, 1.415, 0.29);
  const quad = (a, b, w) => { const geo = new THREE.PlaneGeometry(w, Math.hypot(b[0] - a[0], b[1] - a[1])); const m = new THREE.Mesh(geo, glass); m.position.set(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2); m.rotation.x = Math.atan2(b[0] - a[0], b[1] - a[1]); g.add(m); return m; };
  quad([-0.86, 0.99], [-0.17, 1.4], 1.42);
  quad([1.44, 1.0], [0.76, 1.4], 1.36);
  for (const sx of [-1, 1]) {
    for (const [z0, z1, top] of [[-0.17, 0.3, 'A'], [0.32, 0.76, 'C']]) {
      const sh = new THREE.Shape();
      if (top === 'A') { sh.moveTo(-0.8, 0); sh.lineTo(z1 - 0.02, 0); sh.lineTo(z1 - 0.02, 0.39); sh.lineTo(-0.16, 0.39); sh.lineTo(-0.8, 0.0); }
      else { sh.moveTo(z0, 0); sh.lineTo(1.38, 0); sh.lineTo(0.76, 0.39); sh.lineTo(z0, 0.39); sh.lineTo(z0, 0); }
      const geo = new THREE.ShapeGeometry(sh); geo.rotateY(-Math.PI / 2);
      const m = new THREE.Mesh(geo, glass); m.position.set(sx * 0.73, 1.0, 0); g.add(m);
      if (top === 'A' && sx > 0) g.userData.driverWindow = m;
    }
    addMesh(g, new THREE.BoxGeometry(0.06, 0.42, 0.07), trim, sx * 0.72, 1.2, 0.31);                              // B pillar
    const ap = addMesh(g, new THREE.BoxGeometry(0.06, 0.82, 0.06), paint, sx * 0.71, 1.2, -0.5); ap.rotation.x = -1.03; // A pillar
    const cp = addMesh(g, new THREE.BoxGeometry(0.06, 0.8, 0.1), paint, sx * 0.69, 1.2, 1.1); cp.rotation.x = 1.04;     // C pillar
    addMesh(g, new THREE.BoxGeometry(0.03, 0.03, 2.2), chrome, sx * 0.87, 0.99, 0.3);                               // belt chrome
    addMesh(g, new THREE.BoxGeometry(0.02, 0.025, 0.14), chrome, sx * 0.885, 0.86, -0.15);                          // handles
    addMesh(g, new THREE.BoxGeometry(0.02, 0.025, 0.14), chrome, sx * 0.885, 0.86, 0.75);
    const mir = addMesh(g, new THREE.BoxGeometry(0.2, 0.11, 0.08), paint, sx * 0.98, 1.03, -0.62); mir.rotation.y = sx * 0.15;
    addMesh(g, new THREE.BoxGeometry(0.003, 0.003, 1.7), trim, sx * 0.885, 0.5, 0.0).scale.set(4, 30, 1);           // side skirt
  }
  /* lights, grille, plates, bumpers */
  const L = { head: emissive(0xfff4e0, 0.15), tail: emissive(0xff1a12, 0.35), indL: emissive(0xff9a1a, 0), indR: emissive(0xff9a1a, 0), rev: emissive(0xffffff, 0) };
  for (const sx of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.36, 0.1, 0.06), L.head, sx * 0.6, 0.7, -2.21);
    addMesh(g, new THREE.BoxGeometry(0.34, 0.12, 0.06), L.tail, sx * 0.62, 0.78, 2.2);
    addMesh(g, new THREE.BoxGeometry(0.1, 0.05, 0.06), sx < 0 ? L.indL : L.indR, sx * 0.84, 0.62, -2.18);
    addMesh(g, new THREE.BoxGeometry(0.1, 0.05, 0.06), sx < 0 ? L.indL : L.indR, sx * 0.84, 0.66, 2.19);
    addMesh(g, new THREE.BoxGeometry(0.08, 0.06, 0.06), L.rev, sx * 0.3, 0.8, 2.21);
    addMesh(g, new THREE.BoxGeometry(0.04, 0.04, 0.12), sx < 0 ? L.indL : L.indR, sx * 0.97, 1.01, -0.58);       // mirror repeaters
  }
  addMesh(g, new THREE.BoxGeometry(0.7, 0.14, 0.04), trim, 0, 0.6, -2.235);
  addMesh(g, new THREE.BoxGeometry(1.7, 0.16, 0.12), trim, 0, 0.38, -2.2);
  addMesh(g, new THREE.BoxGeometry(1.7, 0.16, 0.12), trim, 0, 0.4, 2.2);
  const pm = new THREE.MeshStandardMaterial({ map: plateTex(ctx), roughness: 0.4 });
  addMesh(g, new THREE.PlaneGeometry(0.52, 0.13), pm, 0, 0.42, -2.27, 0, Math.PI, 0);
  addMesh(g, new THREE.PlaneGeometry(0.52, 0.13), pm, 0, 0.58, 2.255);
  /* wipers */
  const wipers = [];
  for (const sx of [-0.45, 0.25]) { const p = new THREE.Group(); p.position.set(sx, 1.0, -0.84); g.add(p); const b = addMesh(p, new THREE.BoxGeometry(0.55, 0.015, 0.02), trim, 0.27, 0.01, 0); b.castShadow = false; p.rotation.x = -0.54; wipers.push(p); }
  /* wheels: steer pivot → spin */
  const tyreG = new THREE.CylinderGeometry(0.315, 0.315, 0.21, 24); tyreG.rotateZ(Math.PI / 2);
  const rimG = new THREE.CircleGeometry(0.21, 24); const rimM = new THREE.MeshStandardMaterial({ map: rimTex(ctx), metalness: 0.7, roughness: 0.35 });
  const wheels = [];
  for (const [wx, wz] of [[-0.77, -1.36], [0.77, -1.36], [-0.77, 1.36], [0.77, 1.36]]) {
    const piv = new THREE.Group(); piv.position.set(wx, 0.315, wz); g.add(piv);
    const spin = new THREE.Group(); piv.add(spin);
    addMesh(spin, tyreG, rubber, 0, 0, 0);
    const rim = addMesh(spin, rimG, rimM, Math.sign(wx) * 0.107, 0, 0, 0, Math.sign(wx) * Math.PI / 2, 0); rim.castShadow = false;
    wheels.push({ piv, spin, front: wz < 0 });
  }
  /* underbody shadow-catcher (stops light leaking under the sills) */
  addMesh(g, new THREE.BoxGeometry(1.6, 0.06, 3.9), trim, 0, 0.27, 0);
  const headLight = new THREE.SpotLight(0xfff1d6, 0, 38, 0.55, 0.5, 1.4); headLight.position.set(0, 0.72, -2.1); headLight.target.position.set(0, 0, -14); headLight.castShadow = false;
  g.add(headLight, headLight.target);
  g.traverse(m => { if (m.isMesh && m.material === glass) { m.castShadow = false; m.renderOrder = 1; } });
  let wiperOn = false, wiperT = 0, windowOpen = 0, windowTarget = 0;
  const v = {
    group: g, type: 'mid sedan', kind: 'car', dims: { len: 4.48, wid: 1.76, hgt: 1.45 }, modelYaw: 0,
    filler: { side: -1, x: -0.88, z: 1.25 }, driverSeat: new THREE.Vector3(0.38, 0.5, 0.12), eye: new THREE.Vector3(0.38, 1.25, 0.06),
    lightsMat: L, paint, headLight,
    setSteer(a) { for (const w of wheels) if (w.front) w.piv.rotation.y = -a; },
    spinWheels(d) { for (const w of wheels) w.spin.rotation.x -= d / 0.315; },
    setLights({ head, brake, indL, indR, reverse } = {}) {
      if (head != null) { L.head.emissiveIntensity = head ? 3.2 : 0.15; headLight.intensity = head ? 26 : 0; L.tail.emissiveIntensity = head ? 1.0 : 0.35; }
      if (brake != null) L.tail.emissiveIntensity = brake ? 3.0 : (headLight.intensity > 0 ? 1.0 : 0.35);
      if (indL != null) L.indL.emissiveIntensity = indL ? 3 : 0;
      if (indR != null) L.indR.emissiveIntensity = indR ? 3 : 0;
      if (reverse != null) L.rev.emissiveIntensity = reverse ? 2 : 0;
    },
    setWipers(on) { wiperOn = on; },
    setWindow(open) { windowTarget = open ? 1 : 0; },
    setDirt() {},
    update(dt) {
      if (wiperOn || wiperT % 1 > 0.02) { wiperT += dt * 0.9; const a = Math.sin((wiperT % 1) * Math.PI) * 1.9; for (const w of wipers) w.rotation.z = a; } else wiperT = 0;
      windowOpen += (windowTarget - windowOpen) * Math.min(1, dt * 2.5);
      if (g.userData.driverWindow) g.userData.driverWindow.position.y = 1.0 - windowOpen * 0.37;
    },
    dispose() { g.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); paint.dispose(); glass.dispose(); for (const m of Object.values(L)) m.dispose(); },
  };
  void body; void roof;
  return v;
}

/* ---------------- 70cc commuter motorcycle ---------------- */
export function buildMoto(ctx, { color = 0xc41e24 } = {}) {
  const g = new THREE.Group(); g.name = 'playerMoto';
  const lean = new THREE.Group(); g.add(lean);
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.4, clearcoat: 0.8 });
  const blk = ctx.mats.get('plasticBlack'), chrome = ctx.mats.get('chrome'), rubber = ctx.mats.get('rubber'), metal = ctx.mats.get('gunmetal');
  const L = { head: emissive(0xfff4e0, 0.2), tail: emissive(0xff1a12, 0.4), indL: emissive(0xff9a1a, 0), indR: emissive(0xff9a1a, 0) };
  const tube = (a, b, r, m) => { const d = new THREE.Vector3().subVectors(b, a); const geo = new THREE.CylinderGeometry(r, r, d.length(), 10); const ms = addMesh(lean, geo, m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); ms.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return ms; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  /* wheels with spokes */
  const tyreG = new THREE.TorusGeometry(0.27, 0.05, 10, 28); tyreG.rotateY(Math.PI / 2);
  const spokeG = new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4);
  const wheels = [];
  for (const z of [-0.64, 0.62]) {
    const piv = new THREE.Group(); piv.position.set(0, 0.32, z); lean.add(piv); const spin = new THREE.Group(); piv.add(spin);
    addMesh(spin, tyreG, rubber, 0, 0, 0); addMesh(spin, new THREE.TorusGeometry(0.235, 0.012, 6, 28).rotateY(Math.PI / 2), chrome, 0, 0, 0);
    addMesh(spin, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14).rotateZ(Math.PI / 2), metal, 0, 0, 0);
    for (let i = 0; i < 9; i++) { const s = addMesh(spin, spokeG, chrome, 0, 0, 0, i / 9 * Math.PI * 2, 0, 0); s.castShadow = false; }
    wheels.push({ piv, spin, front: z < 0 });
  }
  /* fork, frame, tank, seat, engine, exhaust */
  const fork = new THREE.Group(); fork.position.set(0, 0.32, -0.64); lean.add(fork);
  for (const sx of [-0.07, 0.07]) { const f = addMesh(fork, new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10), chrome, sx, 0.36, 0.1); f.rotation.x = -0.45; }
  addMesh(fork, new THREE.TorusGeometry(0.29, 0.025, 6, 16, Math.PI * 0.8).rotateY(Math.PI / 2), paint, 0, 0.02, 0, 0.5, 0, 0);
  const bar = new THREE.Group(); bar.position.set(0, 0.97, -0.43); lean.add(bar);
  addMesh(bar, new THREE.CylinderGeometry(0.012, 0.012, 0.66, 8).rotateZ(Math.PI / 2), chrome, 0, 0, 0);
  for (const sx of [-1, 1]) { addMesh(bar, new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8).rotateZ(Math.PI / 2), blk, sx * 0.28, 0, 0); addMesh(bar, new THREE.SphereGeometry(0.03, 8, 6), chrome, sx * 0.24, 0.12, -0.02).scale.set(1.4, 1, 0.3); addMesh(bar, new THREE.CylinderGeometry(0.004, 0.004, 0.13, 4), blk, sx * 0.24, 0.06, -0.02); }
  addMesh(bar, new THREE.BoxGeometry(0.14, 0.06, 0.05), blk, 0, 0.04, -0.02);   // speedo pod
  const hl = addMesh(lean, new THREE.CylinderGeometry(0.075, 0.08, 0.08, 18).rotateX(Math.PI / 2), chrome, 0, 0.9, -0.55);
  addMesh(lean, new THREE.CircleGeometry(0.068, 18), L.head, 0, 0.9, -0.595, 0, Math.PI, 0);
  void hl;
  for (const sx of [-1, 1]) addMesh(lean, new THREE.BoxGeometry(0.05, 0.03, 0.04), sx < 0 ? L.indL : L.indR, sx * 0.14, 0.88, -0.5);
  tube(V3(0, 0.95, -0.45), V3(0, 0.55, 0.05), 0.03, paint);
  tube(V3(0, 0.55, 0.05), V3(0, 0.7, 0.55), 0.025, metal);
  const tank = addMesh(lean, new THREE.SphereGeometry(0.16, 16, 12), paint, 0, 0.8, -0.2); tank.scale.set(0.85, 0.6, 1.45);
  addMesh(lean, new THREE.BoxGeometry(0.06, 0.04, 0.03), chrome, 0, 0.88, -0.07);   // tank cap
  const seat = addMesh(lean, new THREE.BoxGeometry(0.24, 0.09, 0.62), blk, 0, 0.8, 0.22); seat.geometry.translate(0, 0, 0);
  addMesh(lean, new THREE.BoxGeometry(0.2, 0.18, 0.34), paint, 0, 0.66, 0.42);   // side panels
  addMesh(lean, new THREE.BoxGeometry(0.26, 0.04, 0.3), metal, 0, 0.86, 0.6);    // rack
  addMesh(lean, new THREE.BoxGeometry(0.1, 0.06, 0.04), L.tail, 0, 0.78, 0.74);
  for (const sx of [-1, 1]) addMesh(lean, new THREE.BoxGeometry(0.04, 0.03, 0.04), sx < 0 ? L.indL : L.indR, sx * 0.13, 0.78, 0.72);
  addMesh(lean, new THREE.TorusGeometry(0.29, 0.03, 6, 16, Math.PI * 0.7).rotateY(Math.PI / 2), paint, 0, 0.34, 0.62, -0.1, 0, 0);
  const eng = addMesh(lean, new THREE.BoxGeometry(0.22, 0.24, 0.3), metal, 0, 0.36, -0.02);
  for (let i = 0; i < 5; i++) addMesh(lean, new THREE.BoxGeometry(0.24, 0.012, 0.24), metal, 0, 0.42 + i * 0.03, -0.12, -0.5, 0, 0);
  void eng;
  tube(V3(0.08, 0.34, -0.18), V3(0.13, 0.25, 0.1), 0.022, chrome);
  tube(V3(0.13, 0.25, 0.1), V3(0.15, 0.32, 0.7), 0.035, chrome);
  for (const sx of [-1, 1]) { addMesh(lean, new THREE.BoxGeometry(0.12, 0.02, 0.04), blk, sx * 0.16, 0.32, 0.08); }      // pegs
  for (const sx of [-1, 1]) tube(V3(sx * 0.09, 0.32, 0.62), V3(sx * 0.1, 0.78, 0.4), 0.018, chrome);                      // shocks
  const pm = new THREE.MeshStandardMaterial({ map: plateTex(ctx), roughness: 0.4 });
  addMesh(lean, new THREE.PlaneGeometry(0.24, 0.08), pm, 0, 0.66, 0.76);
  /* side-stand on the left */
  const stand = new THREE.Group(); stand.position.set(-0.1, 0.3, 0.02); lean.add(stand);
  addMesh(stand, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), metal, 0, -0.15, 0);
  const headLight = new THREE.SpotLight(0xfff1d6, 0, 30, 0.5, 0.5, 1.4); headLight.position.set(0, 0.9, -0.6); headLight.target.position.set(0, 0, -12); headLight.castShadow = false; lean.add(headLight, headLight.target);
  let standT = 1, standTarget = 1, leanA = 0;
  const v = {
    group: g, type: '70cc motorcycle', kind: 'moto', dims: { len: 1.92, wid: 0.72, hgt: 1.06 }, modelYaw: 0, lightsMat: L, headLight,
    filler: { side: 0, x: 0, z: -0.12 }, driverSeat: new THREE.Vector3(0, 0.82, 0.16), eye: new THREE.Vector3(0, 1.62, -0.02),
    setSteer(a) { bar.rotation.y = -a * 0.6; fork.rotation.y = -a * 0.6; wheels[0].piv.rotation.y = -a * 0.6; },
    spinWheels(d) { for (const w of wheels) w.spin.rotation.x -= d / 0.32; },
    setLights({ head, brake, indL, indR } = {}) {
      if (head != null) { L.head.emissiveIntensity = head ? 3.2 : 0.2; headLight.intensity = head ? 18 : 0; }
      if (brake != null) L.tail.emissiveIntensity = brake ? 3 : 0.4;
      if (indL != null) L.indL.emissiveIntensity = indL ? 3 : 0;
      if (indR != null) L.indR.emissiveIntensity = indR ? 3 : 0;
    },
    setWipers() {}, setWindow() {}, setDirt() {},
    setStand(down) { standTarget = down ? 1 : 0; },
    setLean(a) { leanA = a; },
    update(dt) {
      standT += (standTarget - standT) * Math.min(1, dt * 5);
      stand.rotation.set(-0.5 - (1 - standT) * 1.1, 0, -0.5 * standT);
      /* parked on the stand it rests 8° to the left; riding it leans into corners */
      lean.rotation.z = standT > 0.5 && Math.abs(leanA) < 0.01 ? 0.14 * standT : leanA;
    },
    dispose() { g.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); paint.dispose(); },
  };
  return v;
}

/* ---------------- car interior for the cockpit camera ---------------- */
export function buildInterior(ctx, v) {
  const g = new THREE.Group(); g.name = 'playerInterior';
  const seatX = v.driverSeat.x, sz = v.driverSeat.z, sy = v.driverSeat.y;
  const dash = ctx.mats.make('player_dash', { color: 0x2a2b2e, roughness: 0.75 });
  const fabric = ctx.mats.make('player_seat', { color: 0x3a3532, roughness: 0.95 });
  const chrome = ctx.mats.get('chrome');
  addMesh(g, new THREE.BoxGeometry(1.5, 0.2, 0.34), dash, 0, sy + 0.38, sz - 0.78);
  addMesh(g, new THREE.BoxGeometry(1.5, 0.06, 0.2), dash, 0, sy + 0.5, sz - 0.86);
  const binnacle = addMesh(g, new THREE.BoxGeometry(0.36, 0.08, 0.14), dash, seatX, sy + 0.52, sz - 0.68);
  /* instrument cluster face: speedo + fuel, redrawn by the drive module */
  const live = ctx.tex.liveTex(256, 96);
  const face = addMesh(g, new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshBasicMaterial({ map: live.tex, toneMapped: false }), seatX, sy + 0.47, sz - 0.605, -0.35, 0, 0);
  face.castShadow = false; void binnacle;
  const wheel = new THREE.Group(); wheel.position.set(seatX, sy + 0.42, sz - 0.5); wheel.rotation.x = -0.42; g.add(wheel);
  addMesh(wheel, new THREE.TorusGeometry(0.18, 0.017, 8, 32), dash, 0, 0, 0);
  for (const a of [0, 2.2, -2.2]) { const sp = addMesh(wheel, new THREE.BoxGeometry(0.15, 0.022, 0.012), dash, Math.cos(a - Math.PI / 2) * 0.085, Math.sin(a - Math.PI / 2) * 0.085, 0); sp.rotation.z = a - Math.PI / 2; }
  addMesh(wheel, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2), dash, 0, 0, 0);
  addMesh(wheel, new THREE.CircleGeometry(0.022, 16), new THREE.MeshStandardMaterial({ map: ctx.tex.roundelTex(128), roughness: 0.4 }), 0, 0, -0.017, 0, Math.PI, 0);
  for (const x of [seatX, -seatX]) {
    addMesh(g, new THREE.BoxGeometry(0.5, 0.12, 0.5), fabric, x, sy - 0.06, sz + 0.05);
    const back = addMesh(g, new THREE.BoxGeometry(0.5, 0.62, 0.12), fabric, x, sy + 0.25, sz + 0.34); back.rotation.x = 0.16;
    addMesh(g, new THREE.BoxGeometry(0.26, 0.18, 0.1), fabric, x, sy + 0.66, sz + 0.42);
  }
  addMesh(g, new THREE.BoxGeometry(0.22, 0.2, 0.7), dash, 0, sy - 0.05, sz - 0.2);       // console
  addMesh(g, new THREE.BoxGeometry(0.05, 0.12, 0.05), chrome, 0, sy + 0.08, sz - 0.1);     // gear lever
  /* rear-view mirror + PSO air-freshener that swings */
  addMesh(g, new THREE.BoxGeometry(0.24, 0.06, 0.02), dash, 0, 1.3, -0.62);
  const fresh = new THREE.Group(); fresh.position.set(0, 1.27, -0.62); g.add(fresh);
  addMesh(fresh, new THREE.CylinderGeometry(0.002, 0.002, 0.08, 3), dash, 0, -0.04, 0);
  const tag = addMesh(fresh, new THREE.CircleGeometry(0.035, 20), new THREE.MeshStandardMaterial({ map: ctx.tex.roundelTex(128), side: THREE.DoubleSide, roughness: 0.6 }), 0, -0.115, 0);
  tag.castShadow = false;
  /* phone in a dash mount, showing the PSO app's fuel screen */
  const phoneTex = ctx.tex.canvasTex('playerPhone', 96, 192, (x, w, h) => {
    x.fillStyle = '#0d1b2e'; x.fillRect(0, 0, w, h); ctx.tex.drawRoundel(x, w / 2, 40, 46);
    ctx.tex.text(x, 'PSO app', w / 2, 80, 13, { color: '#fff' }); ctx.tex.text(x, 'Fuelink', w / 2, 100, 11, { color: '#ffd520' });
    x.fillStyle = '#00a65a'; ctx.tex.fillRR(x, 10, 120, w - 20, 26, 6, '#00a65a'); ctx.tex.text(x, 'Order to car', w / 2, 133, 11, { color: '#fff' });
    ctx.tex.fillRR(x, 10, 152, w - 20, 26, 6, '#12509e'); ctx.tex.text(x, 'Directions', w / 2, 165, 11, { color: '#fff' });
  });
  addMesh(g, new THREE.BoxGeometry(0.03, 0.06, 0.04), dash, seatX - 0.32, sy + 0.5, sz - 0.68);
  const phone = addMesh(g, new THREE.BoxGeometry(0.075, 0.15, 0.01), dash, seatX - 0.32, sy + 0.58, sz - 0.66, -0.25, 0.25, 0);
  addMesh(phone, new THREE.PlaneGeometry(0.068, 0.138), new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false }), 0, 0, -0.0055, 0, Math.PI, 0);
  g.traverse(m => { if (m.isMesh) m.castShadow = false; });
  v.group.add(g);
  return { group: g, wheel, fresh, live, freshV: 0,
    update(dt, steer, accel) { wheel.rotation.z = steer * 2.4; this.freshV += (-accel * 0.03 - fresh.rotation.x * 6) * dt * 8; this.freshV *= 0.96; fresh.rotation.x += this.freshV * dt; } };
}

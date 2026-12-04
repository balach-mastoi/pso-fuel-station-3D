/* Floating "i" markers over Insight spots (DOM, projected each frame).
   Hidden when far (> 45 m), behind the camera, while a panel/tour/title is
   up, or when Options → Accessibility → markers is off. Registered spots
   win; cards with no registered spot use their fallback position. */
import { CARDS, CARD_IDS } from './cards.js';

export function createMarkers(E) {
  const { ctx } = E;
  const { THREE, hud } = ctx;
  const layer = hud.layer('imarkers');
  const v = new THREE.Vector3();
  let items = [], lastCount = -1;
  const MAX_D = 45;

  function rebuild() {
    layer.innerHTML = ''; items = [];
    const reg = new Set(ctx.insight.spots.map(s => s.id));
    const spots = ctx.insight.spots.filter(s => CARDS[s.id]).map(s => ({ id: s.id, x: s.x, y: (s.y ?? 1.5) + 1.1, z: s.z, r: s.radius || 8 }));
    for (const id of CARD_IDS) if (!reg.has(id)) { const a = CARDS[id].at; spots.push({ id, x: a[0], y: a[1] + 1.1, z: a[2], r: 8 }); }
    for (const s of spots) {
      const el = document.createElement('div'); el.className = 'imark'; el.textContent = 'i'; el.style.display = 'none';
      const t = document.createElement('span'); t.className = 't'; t.textContent = `${CARDS[s.id].name} — press I`; el.append(t);
      el.addEventListener('click', (e) => { e.stopPropagation(); E.insight.card(s.id); });
      layer.append(el); items.push({ s, el, vis: false });
    }
    lastCount = ctx.insight.spots.length;
  }

  function update() {
    if (ctx.insight.spots.length !== lastCount) rebuild();
    const show = ctx.settings.insightMarkers && !hud.panelOpen && !hud.hidden && !E.busy();
    const cam = ctx.R.activeCamera || ctx.camera;
    const w = innerWidth, h = innerHeight;
    const pp = ctx.services.player?.position || cam.position;
    for (const it of items) {
      let on = false;
      if (show) {
        const d = Math.hypot(it.s.x - cam.position.x, it.s.z - cam.position.z);
        if (d < MAX_D) {
          v.set(it.s.x, it.s.y, it.s.z).project(cam);
          if (v.z < 1 && v.z > -1 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.9) {
            on = true;
            const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
            it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${Math.max(0.6, 1.25 - d / 50).toFixed(2)})`;
            it.el.style.opacity = d > 32 ? ((MAX_D - d) / 13).toFixed(2) : '1';
            const near = Math.hypot(it.s.x - pp.x, it.s.z - pp.z) < it.s.r;
            if (near !== it.near) { it.near = near; it.el.classList.toggle('near', near); }
          }
        }
      }
      if (on !== it.vis) { it.vis = on; it.el.style.display = on ? '' : 'none'; }
    }
  }
  rebuild();
  ctx.addUpdate('exhibit:markers', update, 30);
  return { rebuild, get count() { return items.length; }, get visible() { return items.filter(i => i.vis).length; } };
}

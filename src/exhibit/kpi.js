/* Live KPI board (WS15.3, key K). Every tile is SIMULATED and states its
   assumptions on hover. Values come from services.journey/orders/... when
   they exist, else from events counted on the bus; otherwise the tile says
   "waiting for data". The What-if panel emits exhibit:whatif {feature,on}. */
import { SIM, esc } from './fmt.js';

const pick = (o, ...names) => { if (!o) return undefined; for (const n of names) { const v = n.split('.').reduce((a, k) => (a == null ? a : a[k]), o); if (v != null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v))) return v; } return undefined; };
const median = (a) => { if (!a.length) return undefined; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function createKpi(E) {
  const { ctx, fmt } = E;
  const { hud, services, bus } = ctx;
  /* bus-derived counters (used when a service has no stats()) */
  const B = { entries: 0, orders: {}, windowDeliveries: 0, ratings: [], complaintsOpen: new Map(), responses: [], ev: 0, shaheen: 0, fuel: 0, fast: 0 };
  bus.on('gate:entry', () => { B.entries++; });
  bus.on('order:placed', (p) => { const c = p?.channel || 'other'; B.orders[c] = (B.orders[c] || 0) + 1; });
  bus.on('order:delivered', (p) => { if (p && (p.toWindow || p.window || p.bay || p.channel === 'lane-kiosk')) B.windowDeliveries++; });
  bus.on('washroom:rating', (p) => { const r = pick(p, 'stars', 'rating', 'value'); if (typeof r === 'number') B.ratings.push(r); });
  bus.on('complaint:opened', (p) => { B.complaintsOpen.set(p?.id ?? B.complaintsOpen.size, ctx.time.t); });
  bus.on('complaint:resolved', (p) => { const t0 = B.complaintsOpen.get(p?.id); if (t0 != null) { B.responses.push(ctx.time.t - t0); B.complaintsOpen.delete(p.id); } else if (typeof p?.seconds === 'number') B.responses.push(p.seconds); });
  bus.on('ev:session', () => { B.ev++; });
  bus.on('shaheen:checkin', () => { B.shaheen++; });
  bus.on('pump:start', (p) => { B.fuel++; if (p && (p.fast || p.island === 1 || p.lane === 'fast')) B.fast++; });

  const whatif = { carWindow: true, qrOffers: true, fastLane: true };
  const hours = () => Math.max(1 / 60, ctx.time.t / 3600);
  const minRun = () => ctx.time.t > 30;
  const J = () => { try { return services.journey?.stats?.() || null; } catch { return null; } };
  const O = () => { try { return services.orders?.stats?.() || null; } catch { return null; } };
  const call = (s, fn) => { try { return s?.[fn]?.() || null; } catch { return null; } };
  const pct = (v) => (v == null ? undefined : `${Math.round(v <= 1 ? v * 100 : v)} %`);

  const TILES = [
    { id: 'vph', l: 'Vehicles per hour', a: 'Arrivals through the IN gate per simulated hour; arrival rate set by the traffic model (time of day, weather).',
      get: () => { const v = pick(J(), 'vehiclesPerHour', 'vph'); if (v != null) return Math.round(v); return B.entries && minRun() ? Math.round(B.entries / hours()) : undefined; } },
    { id: 'dwell', l: 'Median forecourt dwell', a: `Gate-in to gate-out time of fuel-only visits. Target shown is the report’s forecourt time (${fmt.src('forecourtSeconds')}).`,
      get: () => { const v = pick(J(), 'medianDwell', 'dwellMedian', 'dwell'); return v == null ? undefined : `${Math.round(v)} s`; }, sub: () => `target ~${fmt.val('forecourtSeconds')}` },
    { id: 'queue', l: 'Queue per island', a: 'Vehicles waiting (not being served) per island, sampled live from the queue model.',
      get: () => { const q = pick(J(), 'queue', 'queues'); if (q && typeof q === 'object') return Object.entries(q).map(([k, v]) => `${k}:${v}`).join(' '); const ls = call(services.forecourt, 'laneStatus'); return ls ? Object.entries(ls).map(([k, v]) => `${k}:${v === 'busy' ? '●' : '○'}`).join(' ') : undefined; } },
    { id: 'orders', l: 'Orders per hour by channel', a: 'Kiosk, in-lane kiosk, app, counter, drive-thru and companion-phone orders per simulated hour from the order model.',
      get: () => { const by = pick(O(), 'perHourByChannel', 'byChannel'); const src = by || (Object.keys(B.orders).length && minRun() ? Object.fromEntries(Object.entries(B.orders).map(([k, v]) => [k, Math.round(v / hours())])) : null); return src ? Object.entries(src).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · ') : undefined; } },
    { id: 'attach', l: 'Store & café attach rate', a: 'Share of fuelling visits that also buy from Shop Stop or VIBE (any channel). Driven by window delivery and QR offers in the model.',
      get: () => pct(pick(J(), 'attachRate', 'attach')) ?? pct(pick(O(), 'attachRate')) },
    { id: 'window', l: 'Car-window deliveries', a: 'Orders handed to a customer at the car window or bay by a runner since the simulation started.',
      get: () => pick(J(), 'windowDeliveries', 'carWindow') ?? pick(O(), 'windowDeliveries', 'delivered.window') ?? (B.windowDeliveries || undefined) },
    { id: 'fast', l: 'Fast Lane share', a: 'Share of car fuelling on island 1 by prepaid app customers.',
      get: () => pct(pick(J(), 'fastLaneShare', 'fastShare')) ?? (B.fuel > 3 ? pct(B.fast / B.fuel) : undefined) },
    { id: 'shaheen', l: 'Shaheen utilisation', a: 'Share of time the PSO Shaheen island points are busy.',
      get: () => pct(pick(J(), 'shaheenUtil', 'utilisation.shaheen')) ?? (B.shaheen ? `${B.shaheen} check-ins` : undefined) },
    { id: 'ev', l: 'EV charger utilisation', a: 'Share of charger-time in use, from the charging model (session length by battery and charger power).',
      get: () => pct(pick(J(), 'evUtil', 'utilisation.ev')) ?? pct(pick(call(services.evhub, 'stats'), 'utilisation')) ?? (B.ev ? `${B.ev} sessions` : undefined) },
    { id: 'wash', l: 'Washroom rating', a: 'Mean of simulated QR ratings (1–5); a low rating dispatches a cleaner and resets the log.',
      get: () => { const v = pick(call(services.washroom, 'stats'), 'rating', 'mean'); if (v != null) return `${(+v).toFixed(1)} / 5`; return B.ratings.length ? `${(B.ratings.reduce((a, b) => a + b, 0) / B.ratings.length).toFixed(1)} / 5` : undefined; } },
    { id: 'complaints', l: 'Open complaints · median response', a: 'Tickets opened in the app or by QR; response time is simulated staff handling against the published response clock (Rec. e).',
      get: () => { const s = call(services.complaints, 'stats'); const open = pick(s, 'open') ?? B.complaintsOpen.size; const m = pick(s, 'medianResponse') ?? median(B.responses); if (open == null && m == null) return undefined; return `${open} open${m != null ? ` · ${Math.round(m / 60)} min` : ''}`; } },
    { id: 'water', l: 'Wash water reused', a: 'Litres recycled through filtration plus harvested rainwater, from the wash and water models.',
      get: () => { const v = pick(call(services.wash, 'stats'), 'reusedLitres', 'reused') ?? pick(call(services.water, 'stats'), 'reusedLitres', 'savedLitres'); return v == null ? undefined : `${Math.round(v).toLocaleString('en-US')} L`; } },
    { id: 'solar', l: 'Solar generation today', a: 'kWh from the carport panels, from sun elevation and cloud cover in the weather model.',
      get: () => { const v = pick(call(services.solar, 'stats'), 'kwh', 'kWh') ?? pick(call(services.evhub, 'stats'), 'solarKWh', 'solarKwh'); return v == null ? undefined : `${(+v).toFixed(1)} kWh`; } },
  ];

  let open = false, timer = 0, root = null;
  function render(el) {
    root = el;
    el.innerHTML = `<div class="ui-note">${SIM} Live metrics from the simulation’s journey, order and facility models — illustrative, <b>not</b> survey findings or forecasts. Hover a tile for its assumptions.</div>
      <div class="kpi">${TILES.map(t => `<div class="tile" title="${esc(t.a)}" data-k="${t.id}"><span class="a">ⓘ</span><div class="l">${esc(t.l)}</div><div class="v"></div><div class="s"></div></div>`).join('')}</div>
      <div class="kpi-what"><b>What-if</b> — switch a feature off and watch the simulated metrics respond. <i>Demonstrates the mechanism, not a forecast.</i>
        <div class="ui-row">${Object.keys(whatif).map(k => `<label style="min-width:auto;flex:none">${{ carWindow: 'Car-window delivery', qrOffers: 'QR offers', fastLane: 'Fast Lane' }[k]}</label><button class="toggle ${whatif[k] ? 'on' : ''}" data-w="${k}" aria-label="${k}"></button>`).join('<span style="width:14px"></span>')}</div></div>`;
    el.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => setWhatif(b.dataset.w, !whatif[b.dataset.w]); });
    refresh();
  }
  function refresh() {
    if (!root) return;
    for (const t of TILES) {
      const tile = root.querySelector(`[data-k="${t.id}"]`); if (!tile) continue;
      let v; try { v = t.get(); } catch { v = undefined; }
      const ve = tile.querySelector('.v');
      if (v == null) { ve.textContent = 'waiting for data'; ve.classList.add('wait'); } else { ve.textContent = String(v); ve.classList.remove('wait'); }
      tile.querySelector('.s').textContent = t.sub ? t.sub() : 'SIMULATED';
    }
  }
  function setWhatif(f, on) {
    whatif[f] = on; bus.emit('exhibit:whatif', { feature: f, on });
    root?.querySelector(`[data-w="${f}"]`)?.classList.toggle('on', on);
    hud.toast(`What-if: ${f} ${on ? 'on' : 'off'} — the simulation responds over the next minutes (mechanism, not forecast).`, { kind: 'info' });
  }
  function openBoard() {
    hud.openPanel({ id: 'kpi', wide: true, title: '📈 Live KPI board', render, onClose: () => { open = false; clearInterval(timer); root = null; } });
    open = true; clearInterval(timer); timer = setInterval(refresh, 1000);
  }
  function toggle() { if (open) hud.closePanel(); else openBoard(); }
  return { open: openBoard, toggle, whatif, setWhatif, tiles: TILES, refresh, get isOpen() { return open; } };
}

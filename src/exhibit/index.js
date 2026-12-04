/* CAPSTONE EXHIBITION LAYER (WS15, owner C14). Insight cards (I), guided
   tour (T), KPI board (K), Baseline vs PSO Standard (X), attract mode and
   the Capstone dock hub. Public API: ctx.services.exhibit
   { tour:{start,stop,go,pause,active,chapter}, card(id), cards, showMe(id),
     kpi:{toggle,open,whatif,setWhatif}, baseline:{toggle,set,on}, attract:{start,exit,active}, hub() } */
import { KEYMAP, DRONE_OVERRIDES } from '../core/keymap.js';
import { makeFmt } from './fmt.js';
import { CARDS } from './cards.js';
import { createInsight } from './insight.js';
import { createMarkers } from './markers.js';
import { createTour } from './tour.js';
import { createKpi } from './kpi.js';
import { createBaseline } from './baseline.js';
import { createAttract } from './attract.js';
import { getRail, bindGlobal } from '../ui/rail.js';
import { injectStyle } from '../ui/style.js';

export default {
  id: 'exhibit', label: 'Capstone exhibition', order: 65,
  async build(ctx) {
    injectStyle();
    const { hud, input, bus, services } = ctx;
    const E = { ctx, fmt: makeFmt(ctx.capstone), titleDone: !services.title, rail: () => getRail(hud) };
    E.busy = () => !!(E.tour?.active || E.attract?.active || !E.titleDone || E.insight?.showing);
    E.insight = createInsight(E);
    E.baseline = createBaseline(E);
    E.kpi = createKpi(E);
    E.tour = createTour(E);
    E.attract = createAttract(E);
    E.markers = createMarkers(E);

    const G = KEYMAP.global;
    bindGlobal(input, G.insight, () => { if (E.tour.active) return false; return E.insight.keyI(); }, DRONE_OVERRIDES);
    bindGlobal(input, G.tour, () => { if (E.tour.active) E.tour.stop(); else E.tour.start(); }, DRONE_OVERRIDES);
    bindGlobal(input, G.kpi, () => E.kpi.toggle(), DRONE_OVERRIDES);
    bindGlobal(input, G.baseline, () => E.baseline.toggle(), DRONE_OVERRIDES);

    hud.addDock({ id: 'capstone', icon: '📊', label: 'Capstone', key: 'T', order: 50, onClick: () => E.insight.hub() });

    bus.on('title:choice', (p) => {
      E.titleDone = true;
      if (p?.mode === 'exhibition') setTimeout(() => E.tour.start(), 300);
    });

    services.exhibit = {
      tour: E.tour, kpi: E.kpi, baseline: E.baseline, attract: E.attract, markers: E.markers,
      card: (id) => E.insight.card(id), showMe: (id) => E.insight.showMe(id), cards: CARDS, hub: () => E.insight.hub(),
      index: () => E.insight.index(), whatif: E.kpi.whatif, fmt: E.fmt, get busy() { return E.busy(); },
    };
  },
};

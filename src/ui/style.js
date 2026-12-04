/* Styles for menus, title, map, capstone cards, tour, KPI board, markers and
   touch controls. Injected once (src/styles/main.css is the HUD core's). */
const CSS = `
:root { --good:#00A65A; --bad:#ef4444; --warn:#f59e0b; --info:#12509E; --accent:#FFD520; }
body.cb-protan, body.cb-deutan { --good:#0072B2; --bad:#D55E00; --warn:#E69F00; --info:#56B4E9; }
body.cb-tritan { --good:#009E73; --bad:#CC79A7; --warn:#D55E00; --info:#0072B2; }
body.cb-protan .toast.good, body.cb-deutan .toast.good, body.cb-tritan .toast.good { border-color:var(--good); }
body.cb-protan .toast.bad, body.cb-deutan .toast.bad, body.cb-tritan .toast.bad { border-color:var(--bad); }
body.cb-protan .toast.warn, body.cb-deutan .toast.warn, body.cb-tritan .toast.warn { border-color:var(--warn); }
body.cb-protan .btn.on, body.cb-deutan .btn.on, body.cb-tritan .btn.on { background:var(--good); }
body.large-text .panel { width:min(680px, 96vw); }
body.large-text .panel.wide { width:min(1100px, 97vw); }
/* responsive dock: wraps instead of clipping on very narrow (zoomed) phones */
#dock { max-width:calc(100vw - 16px); flex-wrap:wrap; justify-content:center; }
@media (max-width: 380px) { .dockbtn { width:34px; height:36px; font-size:16px; } #dock { gap:2px; padding:3px; } }
@media (max-height: 430px) { .dockbtn { width:38px; height:38px; font-size:17px; } #captions { bottom:64px; } }
.dockbtn .lb { z-index:3; }
.panel .body[dir="rtl"] { text-align:right; }
.ui-row { display:flex; align-items:center; gap:10px; margin:6px 0; flex-wrap:wrap; }
.ui-row > label:first-child { min-width:200px; flex:1; }
.ui-row input[type=range] { flex:1.4; min-width:140px; accent-color:var(--blue); }
.ui-row select, .ui-input { background:#0b111b; color:#fff; border:1px solid var(--line); border-radius:8px; padding:6px 8px; font:inherit; }
.ui-row .v { min-width:52px; text-align:right; opacity:.85; font-variant-numeric:tabular-nums; }
.ui-h { margin:14px 0 6px; font-size:.82em; letter-spacing:.08em; text-transform:uppercase; opacity:.62; }
.ui-note { font-size:.86em; opacity:.72; margin:6px 0; line-height:1.45; }
.ui-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:8px; }
.ui-tabs { display:flex; gap:4px; flex-wrap:wrap; margin:-4px 0 10px; border-bottom:1px solid var(--line); padding-bottom:8px; }
.ui-tabs button { border:0; background:transparent; color:#cfd8e3; padding:6px 10px; border-radius:8px; cursor:pointer; font:inherit; font-size:.92em; }
.ui-tabs button.on { background:var(--blue); color:#fff; }
.ui-tabs button:hover { background:#ffffff1c; }
.toggle { position:relative; width:42px; height:24px; border-radius:12px; border:0; background:#ffffff26; cursor:pointer; flex:none; }
.toggle::after { content:''; position:absolute; left:3px; top:3px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .15s; }
.toggle.on { background:var(--good); } .toggle.on::after { left:21px; }
.kbtable { width:100%; border-collapse:collapse; font-size:.92em; }
.kbtable td, .kbtable th { padding:4px 6px; border-bottom:1px solid #ffffff12; text-align:left; }
.kbtable th { opacity:.6; font-weight:600; font-size:.85em; text-transform:uppercase; letter-spacing:.06em; }
.kbtable tr.warn td { color:var(--warn); }
/* Esc menu */
.esc-menu { display:flex; flex-direction:column; gap:8px; min-width:260px; }
.esc-menu .btn { justify-content:flex-start; padding:10px 14px; font-size:1.02em; }
/* title */
#ui-title { position:fixed; inset:0; z-index:20; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:clamp(6px, 1.6vh, 16px);
  background:linear-gradient(180deg, rgba(3,6,12,.88) 0%, rgba(3,6,12,.18) 34%, rgba(3,6,12,.18) 58%, rgba(3,6,12,.9) 100%); padding:12px; text-align:center; transition:opacity .9s; }
#ui-title.out { opacity:0; pointer-events:none; }
#ui-title canvas.roundel { width:clamp(72px, 17vh, 170px); height:clamp(72px, 17vh, 170px); filter:drop-shadow(0 0 22px rgba(18,80,158,.75)); }
#ui-title h1 { margin:0; font-size:clamp(22px, 4.6vh, 46px); letter-spacing:.07em; font-weight:800; text-shadow:0 2px 18px #000; }
#ui-title .sub { opacity:.82; letter-spacing:.18em; text-transform:uppercase; font-size:clamp(11px, 1.6vh, 14px); }
#ui-title .choices { display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }
#ui-title .choice { width:clamp(140px, 22vw, 220px); padding:clamp(8px, 1.6vh, 16px) 12px; border-radius:16px; border:1px solid #ffffff2e; background:rgba(12,18,28,.74);
  color:#fff; cursor:pointer; font:inherit; backdrop-filter:blur(8px); transition:transform .15s, background .15s, border-color .15s; }
#ui-title .choice:hover, #ui-title .choice:focus-visible { transform:translateY(-3px); background:rgba(18,80,158,.85); border-color:#5b9cf0; outline:none; }
#ui-title .choice b { display:block; font-size:1.18em; margin:4px 0 2px; } #ui-title .choice i { font-style:normal; font-size:1.7em; }
#ui-title .choice span { font-size:.8em; opacity:.8; }
#ui-title .choice.ex { border-color:#FFD52088; }
#ui-title .namebox { display:flex; gap:8px; align-items:center; flex-wrap:wrap; justify-content:center; font-size:.9em; }
#ui-title .credits { font-size:12px; opacity:.7; }
#ui-title .disclaimer { opacity:.7; }
#ui-title .skip { position:absolute; right:14px; top:12px; font-size:12px; opacity:.6; }
/* capstone card */
.icard { display:grid; grid-template-columns:1fr 1fr; gap:12px 18px; }
.icard .full { grid-column:1 / -1; }
.icard h3 { margin:0 0 4px; font-size:.78em; letter-spacing:.1em; text-transform:uppercase; color:var(--accent); opacity:.9; }
.icard .ev { display:flex; gap:10px; align-items:baseline; padding:7px 10px; border-radius:10px; background:#ffffff0d; margin:4px 0; }
.icard .ev .n { font-size:1.35em; font-weight:800; color:#fff; min-width:92px; font-variant-numeric:tabular-nums; }
.icard .ev small { display:block; opacity:.62; font-size:.8em; }
.icard .capex { display:inline-block; padding:2px 10px; border-radius:20px; font-weight:800; font-size:.85em; }
.capex.Low { background:var(--good); color:#fff; } .capex.Medium { background:var(--warn); color:#111; } .capex.High { background:var(--bad); color:#fff; }
.icard .rec { border-left:3px solid var(--good); padding-left:10px; }
.icard .actions { display:flex; gap:8px; flex-wrap:wrap; }
@media (max-width: 640px) { .icard { grid-template-columns:1fr; } }
.cardlist { display:grid; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); gap:6px; }
.cardlist .btn { justify-content:flex-start; text-align:left; font-size:.92em; }
.hub-top { display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:8px; margin-bottom:12px; }
.hub-top .btn { padding:12px; font-size:1em; justify-content:center; }
/* floating insight markers */
.imark { position:absolute; left:0; top:0; width:26px; height:26px; margin:-13px 0 0 -13px; border-radius:50%; background:rgba(18,80,158,.9); border:2px solid #fff;
  color:#fff; font:italic 800 15px/22px Georgia,serif; text-align:center; cursor:pointer; box-shadow:0 0 12px rgba(18,80,158,.9); will-change:transform; pointer-events:auto; }
.imark.near { background:var(--accent); color:#111; box-shadow:0 0 16px rgba(255,213,32,.9); }
.imark .t { position:absolute; left:30px; top:2px; white-space:nowrap; font:600 12px/1 "Segoe UI",Arial,sans-serif; background:#000b; padding:3px 7px; border-radius:6px; opacity:0; transition:opacity .2s; pointer-events:none; }
.imark.near .t, .imark:hover .t { opacity:1; }
/* tour overlay */
#tourUI { position:absolute; inset:0; pointer-events:none; }
#tourUI .letter { position:absolute; left:0; right:0; height:7vh; background:#000; transition:height .8s; }
#tourUI .letter.t { top:0; } #tourUI .letter.b { bottom:0; }
#tourUI .chap { position:absolute; left:50%; top:calc(7vh + 10px); transform:translateX(-50%); text-align:center; text-shadow:0 2px 10px #000; width:min(900px, 92vw); }
#tourUI .chap .k { font-size:.78em; letter-spacing:.2em; text-transform:uppercase; color:var(--accent); }
#tourUI .chap h2 { margin:2px 0 0; font-size:clamp(18px, 3.2vh, 30px); }
#tourUI .lower { position:absolute; left:50%; bottom:calc(7vh + 12px); transform:translateX(-50%); width:min(900px, 92vw); text-align:center; }
#tourUI .cap { display:inline-block; background:rgba(0,0,0,.74); padding:8px 16px; border-radius:10px; font-size:1.08em; line-height:1.45; }
#tourUI .cite { display:block; font-size:.74em; opacity:.75; margin-top:3px; }
#tourUI .ctrl { position:absolute; right:12px; bottom:calc(7vh + 12px); display:flex; gap:6px; pointer-events:auto; }
#tourUI .ctrl .btn { padding:5px 9px; font-size:.86em; background:#000a; }
#tourUI .prog { position:absolute; left:0; right:0; bottom:7vh; height:3px; background:#ffffff1a; }
#tourUI .prog i { display:block; height:100%; width:0; background:linear-gradient(90deg, var(--green), var(--yellow)); }
#tourUI .side { position:absolute; right:16px; top:calc(7vh + 70px); width:min(380px, 40vw); max-height:calc(86vh - 160px); overflow:auto; pointer-events:auto;
  background:rgba(12,18,28,.86); border:1px solid var(--line); border-radius:14px; padding:12px 14px; font-size:.9em; transition:opacity .5s, transform .5s; }
#tourUI .side.hide { opacity:0; transform:translateX(30px); pointer-events:none; }
#tourUI .paused { position:absolute; left:50%; top:46%; transform:translate(-50%,-50%); font-size:1.4em; background:#000b; padding:8px 18px; border-radius:10px; }
@media (max-width: 760px) { #tourUI .side { left:8px; right:8px; width:auto; top:auto; bottom:calc(7vh + 120px); max-height:34vh; } }
.survey { text-align:center; }
.survey .big { font-size:3em; font-weight:800; color:var(--accent); font-variant-numeric:tabular-nums; }
.survey .bar { display:flex; height:30px; border-radius:8px; overflow:hidden; margin:10px 0 4px; background:#ffffff14; }
.survey .bar i { display:flex; align-items:center; justify-content:center; font-style:normal; font-weight:800; font-size:.85em; width:0; transition:width 1.6s cubic-bezier(.2,.8,.2,1); overflow:hidden; white-space:nowrap; }
.survey .legend { display:flex; justify-content:space-between; font-size:.8em; opacity:.8; }
.survey .hbar { display:grid; grid-template-columns:120px 1fr 52px; gap:6px; align-items:center; text-align:left; margin:4px 0; font-size:.86em; }
.survey .hbar i { display:block; height:12px; border-radius:6px; background:var(--blue); width:0; transition:width 1.4s; }
/* KPI board */
.kpi { display:grid; grid-template-columns:repeat(auto-fill, minmax(170px, 1fr)); gap:8px; }
.kpi .tile { position:relative; padding:10px 12px; border-radius:12px; background:#ffffff0c; border:1px solid #ffffff14; min-height:84px; }
.kpi .tile .l { font-size:.78em; opacity:.7; } .kpi .tile .v { font-size:1.5em; font-weight:800; font-variant-numeric:tabular-nums; margin-top:4px; }
.kpi .tile .s { font-size:.76em; opacity:.62; margin-top:2px; }
.kpi .tile .v.wait { font-size:.95em; font-weight:500; opacity:.55; font-style:italic; }
.kpi .tile .a { position:absolute; right:8px; top:6px; opacity:.45; cursor:help; }
.kpi-what { margin-top:12px; padding:10px 12px; border-radius:12px; border:1px dashed #FFD52066; }
/* baseline wipe */
#wipe { position:fixed; inset:0; z-index:15; pointer-events:none; }
#wipe img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
#wipe .edge { position:absolute; top:0; bottom:0; width:4px; background:linear-gradient(#FFD520, #00A65A); box-shadow:0 0 24px #FFD520; }
#rightRail { position:absolute; right:12px; top:56px; display:flex; flex-direction:column; gap:8px; align-items:flex-end; max-width:min(360px, 60vw); }
#rightRail:empty { display:none; }
.railcard { background:var(--glass); border:1px solid var(--line); border-radius:12px; padding:8px 12px; backdrop-filter:blur(6px); font-size:.86em; }
.railcard .btn { padding:3px 8px; font-size:.9em; margin-top:4px; }
#diagBox { font:12px/1.45 ui-monospace,Consolas,monospace; min-width:200px; }
#diagBox b { color:var(--accent); font-weight:600; }
/* attract */
#attractUI { position:fixed; inset:0; z-index:18; pointer-events:none; }
#attractUI .logos { position:absolute; right:22px; top:20px; display:flex; gap:12px; align-items:center; background:#000a; padding:8px 12px; border-radius:14px; }
#attractUI .logos canvas { height:44px; width:auto; }
#attractUI .head { position:absolute; left:50%; bottom:16vh; transform:translateX(-50%); width:min(900px, 90vw); text-align:center; font-size:clamp(18px, 3vh, 30px); font-weight:700; text-shadow:0 3px 16px #000; transition:opacity 1s; }
#attractUI .head small { display:block; font-size:.5em; font-weight:500; opacity:.8; margin-top:6px; }
#attractUI .press { position:absolute; left:50%; bottom:6vh; transform:translateX(-50%); font-size:1.05em; letter-spacing:.14em; text-transform:uppercase; background:#000a; padding:8px 18px; border-radius:24px; animation:pulse 2.4s ease-in-out infinite; }
@keyframes pulse { 50% { opacity:.55; } }
/* map */
.mapwrap { display:grid; grid-template-columns:1fr 220px; gap:12px; }
.mapwrap canvas { width:100%; height:auto; border-radius:12px; background:#0b111b; cursor:crosshair; display:block; }
.maplist { display:flex; flex-direction:column; gap:4px; max-height:62vh; overflow:auto; }
.maplist .btn { justify-content:flex-start; font-size:.88em; padding:5px 9px; }
@media (max-width: 760px) { .mapwrap { grid-template-columns:1fr; } .maplist { max-height:24vh; } }
/* touch */
.tc { position:absolute; touch-action:none; user-select:none; -webkit-user-select:none; }
.tc-stick { left:max(18px, env(safe-area-inset-left)); bottom:92px; width:120px; height:120px; border-radius:50%; background:#ffffff14; border:2px solid #ffffff40; }
.tc-stick i { position:absolute; left:50%; top:50%; width:50px; height:50px; margin:-25px; border-radius:50%; background:#ffffffaa; }
.tc-btns { right:max(14px, env(safe-area-inset-right)); bottom:92px; display:flex; flex-direction:column; gap:10px; }
.tc-btns button { width:58px; height:58px; border-radius:50%; border:2px solid #ffffff55; background:#0009; color:#fff; font:800 18px inherit; }
@media (max-height: 520px) { .tc-stick { bottom:70px; width:96px; height:96px; } .tc-btns { bottom:70px; } .tc-btns button { width:46px; height:46px; } }
`;
export function injectStyle() {
  if (document.getElementById('ui-style')) return;
  const s = document.createElement('style'); s.id = 'ui-style'; s.textContent = CSS; document.head.append(s);
}

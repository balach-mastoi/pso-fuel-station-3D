/* Styles for the kiosk panel, phone overlay and companion QR (injected once). */
export const CSS = `
.c7k { display:grid; grid-template-columns: 1fr 300px; gap:14px; min-height:520px; color:#eef3f8; }
.c7k.hc { --c7bg:#000; --c7card:#000; --c7ln:#fff; }
.c7k .top { grid-column:1 / -1; display:flex; align-items:center; gap:10px; }
.c7k .top .brand { display:flex; align-items:center; gap:8px; font-weight:800; letter-spacing:.02em; }
.c7k .top .brand canvas { width:34px; height:34px; }
.c7k .top .sp { flex:1; }
.c7k .note { font-size:.75em; opacity:.65; }
.c7cats { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px; }
.c7cats button, .c7chip { border:1px solid rgba(255,255,255,.16); background:#ffffff10; color:#fff; padding:6px 10px; border-radius:999px; cursor:pointer; font:inherit; font-size:.9em; }
.c7cats button.on, .c7chip.on { background:#12509E; border-color:#4c8ce0; }
.c7grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(132px, 1fr)); gap:10px; }
.c7tile { position:relative; display:flex; flex-direction:column; align-items:center; gap:4px; padding:10px 8px; border-radius:14px; border:1px solid rgba(255,255,255,.12); background:linear-gradient(180deg,#1b2a44,#121b2b); color:#fff; cursor:pointer; font:inherit; text-align:center; }
.c7tile:hover, .c7tile:focus-visible { border-color:#FFD520; outline:none; transform:translateY(-1px); }
.c7tile img { width:84px; height:84px; }
.c7tile .nm { font-weight:700; font-size:.92em; line-height:1.15; }
.c7tile .pr { font-size:.85em; opacity:.85; }
.c7tile .tg { position:absolute; top:6px; left:6px; font-size:.68em; background:#00A65A; padding:1px 6px; border-radius:6px; }
.c7combo { display:grid; grid-template-columns:repeat(auto-fill, minmax(200px,1fr)); gap:8px; margin:10px 0; }
.c7combo button { text-align:left; border-radius:12px; padding:10px 12px; border:1px dashed #FFD520; background:#FFD5200f; color:#fff; cursor:pointer; font:inherit; }
.c7combo b { color:#FFD520; }
.c7cart { display:flex; flex-direction:column; gap:8px; padding:12px; border-radius:14px; background:#0b1220; border:1px solid rgba(255,255,255,.12); }
.c7cart h3 { margin:0; font-size:1em; }
.c7cart .ln { display:flex; gap:6px; align-items:flex-start; font-size:.88em; }
.c7cart .ln span { flex:1; }
.c7cart .ln button { border:0; background:#ffffff18; color:#fff; border-radius:6px; cursor:pointer; padding:1px 7px; font:inherit; }
.c7cart .tot { display:flex; justify-content:space-between; font-weight:800; border-top:1px solid #ffffff22; padding-top:6px; }
.c7cart .empty { opacity:.6; font-size:.88em; }
.c7big { width:100%; padding:11px; border-radius:12px; border:0; background:#00A65A; color:#fff; font:inherit; font-weight:800; cursor:pointer; }
.c7big:disabled { opacity:.4; cursor:default; }
.c7big.alt { background:#12509E; }
.c7big.ghost { background:#ffffff14; }
.c7opt { display:flex; flex-direction:column; gap:12px; }
.c7opt .grp { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.c7opt .grp > b { width:90px; }
.c7pay { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px,1fr)); gap:8px; }
.c7pay button { padding:14px 10px; border-radius:12px; border:1px solid #ffffff24; background:#ffffff0c; color:#fff; font:inherit; font-weight:700; cursor:pointer; }
.c7pay button:hover { border-color:#FFD520; }
.c7status { display:flex; flex-direction:column; gap:10px; align-items:center; text-align:center; }
.c7status .num { font-size:2.6em; font-weight:900; letter-spacing:.04em; color:#FFD520; }
.c7steps { display:flex; gap:4px; width:100%; }
.c7steps i { flex:1; height:8px; border-radius:4px; background:#ffffff1c; }
.c7steps i.on { background:#00A65A; }
.c7urdu { font-family:"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Urdu Typesetting",serif; direction:rtl; }
.c7mock { font-size:.7em; opacity:.7; text-align:center; padding:4px 6px; }
.c7k.large { font-size:1.18em; }
.c7k.hc .c7tile { background:#000; border:2px solid #fff; }
.c7k.hc .c7cart { background:#000; border:2px solid #fff; }

/* ---- phone ---- */
#c7phone { position:absolute; right:22px; bottom:84px; width:340px; height:690px; max-height:calc(100vh - 110px); pointer-events:auto; transition:transform .35s cubic-bezier(.2,.8,.2,1), opacity .25s; transform-origin:bottom right; }
#c7phone[hidden] { display:none; }
#c7phone .frame { position:absolute; inset:0; border-radius:46px; background:linear-gradient(145deg,#2a2e35,#0b0c0f); box-shadow:0 24px 60px #000c, inset 0 0 0 2px #3b4048, inset 0 0 0 6px #0a0b0d; padding:12px; }
#c7phone .scr { position:relative; width:100%; height:100%; border-radius:36px; overflow:hidden; background:#060a12; color:#eef3f8; font-size:13px; display:flex; flex-direction:column; }
#c7phone .notch { position:absolute; top:8px; left:50%; transform:translateX(-50%); width:96px; height:24px; border-radius:14px; background:#000; z-index:5; }
#c7phone .sbar { display:flex; justify-content:space-between; padding:10px 22px 4px; font-weight:700; font-size:12px; z-index:4; }
#c7phone .body { flex:1; overflow:auto; position:relative; }
#c7phone .homebar { height:22px; display:grid; place-items:center; cursor:pointer; }
#c7phone .homebar i { width:110px; height:5px; border-radius:3px; background:#ffffffaa; }
#c7phone .lock { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; padding-top:70px; gap:6px; background:radial-gradient(ellipse at 50% 20%, #1b4f97, #07101f 70%); cursor:pointer; z-index:3; }
#c7phone .lock .clk { font-size:64px; font-weight:300; letter-spacing:-.02em; }
#c7phone .lock .ntf { width:88%; display:flex; flex-direction:column; gap:6px; margin-top:16px; }
#c7phone .lock .ntf div, .c7ntf { background:#ffffff1c; backdrop-filter:blur(8px); border-radius:14px; padding:8px 10px; font-size:12px; }
#c7phone .lock .hint { position:absolute; bottom:24px; opacity:.7; font-size:12px; }
#c7phone .apps { display:grid; grid-template-columns:repeat(4,1fr); gap:16px 6px; padding:18px 14px; }
#c7phone .app { display:flex; flex-direction:column; align-items:center; gap:4px; border:0; background:none; color:#fff; font:inherit; font-size:11px; cursor:pointer; }
#c7phone .app i { width:54px; height:54px; border-radius:14px; display:grid; place-items:center; font-style:normal; font-size:26px; box-shadow:0 4px 10px #0006; }
#c7phone .apphead { display:flex; align-items:center; gap:8px; padding:6px 12px 8px; border-bottom:1px solid #ffffff14; }
#c7phone .apphead button { border:0; background:none; color:#7fb2ff; font:inherit; cursor:pointer; padding:2px 4px; }
#c7phone .apphead b { flex:1; text-align:center; }
#c7phone .pad { padding:10px 12px; display:flex; flex-direction:column; gap:10px; }
#c7phone .card { background:#ffffff0e; border:1px solid #ffffff16; border-radius:14px; padding:10px 12px; }
#c7phone .row { display:flex; gap:8px; align-items:center; }
#c7phone .row > .sp { flex:1; }
#c7phone .tabs { display:flex; gap:4px; overflow-x:auto; padding:6px 10px; }
#c7phone .tabs button { flex:0 0 auto; }
#c7phone .btn2 { border:0; border-radius:10px; padding:8px 10px; background:#12509E; color:#fff; font:inherit; font-weight:700; cursor:pointer; }
#c7phone .btn2.g { background:#00A65A; } #c7phone .btn2.y { background:#FFD520; color:#111; } #c7phone .btn2.k { background:#ffffff18; }
#c7phone .btn2:disabled { opacity:.4; cursor:default; }
#c7phone table { width:100%; border-collapse:collapse; font-size:11px; }
#c7phone td, #c7phone th { padding:4px 3px; border-bottom:1px solid #ffffff12; text-align:left; }
#c7phone input, #c7phone select, #c7phone textarea { width:100%; background:#ffffff12; border:1px solid #ffffff22; color:#fff; border-radius:8px; padding:7px; font:inherit; }
#c7phone .banner { background:#b45309; color:#fff; padding:6px 10px; font-weight:700; font-size:12px; text-align:center; }
#c7phone .mock { font-size:10px; opacity:.65; text-align:center; padding:4px 8px 6px; border-top:1px solid #ffffff10; }
#c7phone .big { font-size:26px; font-weight:800; }
#c7phone .stars button { font-size:26px; background:none; border:0; color:#FFD520; cursor:pointer; }
#c7phone .c7grid { grid-template-columns:repeat(2,1fr); }
#c7phone .c7tile img { width:64px; height:64px; }
#c7phone canvas.mini { width:100%; border-radius:10px; background:#0a1424; }
#c7phone.fl .scr { background:#f4f6f9; color:#13233d; }
#c7phone.fl .card { background:#fff; border-color:#dde3ec; color:#13233d; }
#c7phone.fl .apphead { border-color:#dde3ec; } #c7phone.fl .apphead button { color:#12509E; }
#c7phone.fl td, #c7phone.fl th { border-color:#e3e8ef; }
#c7phone.fl input, #c7phone.fl select { background:#fff; color:#13233d; border-color:#cfd7e3; }
#c7phone.fl .mock { color:#3b4a63; }
#c7phone .scan { position:relative; height:190px; border-radius:14px; overflow:hidden; background:#000; }
#c7phone .scan i { position:absolute; left:10%; right:10%; height:2px; background:#00ff9c; box-shadow:0 0 10px #00ff9c; animation:c7scan 1.4s ease-in-out infinite alternate; }
@keyframes c7scan { from { top:12%; } to { top:86%; } }
#c7comp { position:absolute; right:14px; top:58px; width:190px; padding:10px; border-radius:14px; background:rgba(10,16,28,.88); border:1px solid #ffffff22; text-align:center; font-size:12px; pointer-events:auto; }
#c7comp canvas { width:160px; height:160px; background:#fff; border-radius:6px; image-rendering:pixelated; }
`;

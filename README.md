# PSO Future Forecourt V2 — Hyderabad Flagship

A walkable, drivable and flyable 3D simulation of a futuristic Pakistan State Oil flagship service station on a
commercial road in Hyderabad, Sindh — the exhibition centrepiece of the BBA capstone
*Enhancing Customer Experience & Restructuring Fuel Retail Experience at Pakistan State Oil Through Digital
Marketing Frameworks* (Group 7A, SZABIST University Hyderabad Campus; supervisor Dr. Mehwish Jaweed;
client Pakistan State Oil, client representative Mr. Tahir Nawaz).

> Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product.
> Prices and data marked SIMULATED are illustrative.

## Run it

Open `dist/PSO_Future_Forecourt_V2.html` in Chrome or Edge — it is one offline file, no install, no network.
Use `dist/PSO_Future_Forecourt_V2_Lite.html` on weak laptops. For the exhibition use Options → Graphics →
**Exhibition** and see `docs/PRESENTER_GUIDE.md`.

## Develop

```bash
npm install
```
```bash
npm run dev        # rebuilds on change, serves http://localhost:5173/?autostart=walk
```
```bash
npm test           # unit tests for every pure simulation module
```
```bash
npm run build      # → dist/PSO_Future_Forecourt_V2.html and _Lite.html
```
```bash
npm run e2e        # headless acceptance run (add -- --quick for a short one)
```
```bash
npm run exhibit    # LAN server for the companion-phone demo
```

URL options: `?seed=<text>` (reproducible world), `?tier=low|medium|exhibition|high|ultra`, `?autostart=walk|drive|exhibition`.

## Where things are

`src/main.js` boots every module listed in `src/modules.js`; `docs/ARCHITECTURE.md` is the contract between them.
The site plan is `src/data/site.js`; every survey figure comes from `src/data/capstone.json` (verified verbatim
against the report by `test/capstone.test.js`). Progress and milestone state: `PROGRESS.md`. Results: `docs/TEST_REPORT.md`.

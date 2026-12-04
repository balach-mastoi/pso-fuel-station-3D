/* Capstone statistic formatting. EVERY survey/report number shown by the UI
   and exhibit layer goes through here, read from ctx.capstone.stats — never
   typed by hand (tools/trace.mjs checks this and writes docs/CAPSTONE_TRACE.md).
   Simulated numbers are rendered with simTag(). Pure (no DOM, no THREE). */

export function makeFmt(capstone) {
  const S = capstone.stats || {};
  const has = (k) => !!S[k];
  /* the bare value with its unit: "43 %", "β = 0.353", "p = .039", "3.68 / 5" */
  function val(k) {
    const s = S[k]; if (!s) return '—';
    const v = s.value, u = s.unit || '';
    if (u === '%') return `${v} %`;
    if (u.startsWith('% (valid)')) return `${v} %`;
    if (u === 'β') return `β = ${v.toFixed(3)}`;
    if (u === 'p') return `p = ${v.toFixed(3).replace(/^0/, '')}`;
    if (u.startsWith('mean')) return `${v.toFixed(2)} / 5`;
    if (u === 'PKR bn') return `PKR ${v} bn`;
    if (u === 's') return `${v} s`;
    if (u === 'MW') return `${v} MW`;
    return `${v.toLocaleString('en-US')} ${u}`.trim();
  }
  /* the plain number only (for count-up animations): 3.68, 62 */
  const num = (k) => (S[k] ? S[k].value : 0);
  /* the kind of evidence, derived from the unit */
  function test(k) {
    const s = S[k]; if (!s) return '';
    const u = s.unit || '';
    if (u === 'β') return 'Path coefficient (structural model)';
    if (u === 'p') return 'Significance test';
    if (u.startsWith('mean')) return 'Likert-scale mean (1 = low, 5 = high)';
    if (u.startsWith('% (valid)')) return 'Valid per cent of respondents';
    if (u === '%') return 'Per cent of respondents';
    return 'Report fact';
  }
  /* "§4.3 · N = 100" */
  function src(k) {
    const s = S[k]; if (!s) return '';
    return `§${s.section}` + (s.n ? ` · N = ${s.n}` : '');
  }
  /* one-line citation: "43 % visit the store rarely or never (§4.3, N = 100)" */
  function line(k) { const s = S[k]; if (!s) return ''; return `${val(k)} ${s.label} (${src(k)})`; }
  const label = (k) => S[k]?.label || '';
  const section = (k) => S[k]?.section || '';
  const rec = (letter) => capstone.recommendations?.[letter] || null;
  return { has, val, num, test, src, line, label, section, rec, stats: S, report: capstone.report || {} };
}

/* the SIMULATED tag (HTML) */
export const SIM = '<span class="sim-tag" title="Simulated by this model — illustrative, not a survey finding">SIMULATED</span>';

/* escape for innerHTML */
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

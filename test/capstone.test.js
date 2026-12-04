import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const cap = JSON.parse(readFileSync(new URL('../src/data/capstone.json', import.meta.url)));
const txt = readFileSync(new URL('../reference/capstone/report_extracted.txt', import.meta.url), 'utf8');
test('every capstone stat has section, label and a quote found verbatim in the report', () => {
  for (const [k, s] of Object.entries(cap.stats)) {
    assert.ok(s.section && s.label, k);
    assert.equal(typeof s.value, 'number', k);
    assert.ok(txt.includes(s.quote), `quote for ${k} not found: ${s.quote}`);
  }
});
test('every recommendation quote exists and capex is Low/Medium/High', () => {
  for (const [k, r] of Object.entries(cap.recommendations)) {
    assert.ok(txt.includes(r.quote), k);
    assert.ok(['Low', 'Medium', 'High'].includes(r.capex), k);
  }
});

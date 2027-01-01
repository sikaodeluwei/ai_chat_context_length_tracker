const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = process.env.CONTEXT_METER_ROOT || path.resolve(__dirname, '..');
const source = readFileSync(path.join(root, 'pricing.js'), 'utf8');
const pricing = id => vm.runInNewContext(source + '\nPricing', { Site: { id } });

test('the entire hypothetical request switches tiers only above each threshold', () => {
  for (const [site, model, ceiling, input, output, longInput, longOutput] of [
    ['chatgpt', 'GPT-6.2 Sol', 272000, 2, 10, 4, 15],
    ['claude', 'Claude Haiku 5.5', 100000, 0.10, 0.50, 0.50, 2.50],
    ['gemini', 'Gemini 3.1 Pro Preview', 200000, 2, 12, 4, 18],
  ]) {
    const table = pricing(site);
    const below = table.quote(model, ceiling);
    const above = table.quote(model, ceiling + 1);
    assert.equal(below.output, output);
    assert.equal(below.cost, ceiling * input / 1e6);
    assert.equal(above.output, longOutput);
    assert.equal(above.cost, (ceiling + 1) * longInput / 1e6);
  }
});

test('ambiguous controls, unknown variants and other providers must not inherit prices', () => {
  const table = pricing('chatgpt');
  for (const labels of [['GPT-5.4 experimental'], ['GPT-5.5', 'GPT-6.2 Sol'], ['Auto'], ['Pro'], ['Claude Opus 5']]) {
    assert.equal(table.detect(labels).model, null);
  }
  assert.equal(table.detect(['GPT-5.4 Pro']).model, 'GPT-5.4 Pro');
  assert.equal(table.detect(['6.2 Sol Pro']).model, 'GPT-6.2 Sol');
  assert.equal(table.detect(['6.2 Sol Pro']).effort, 'pro');
  assert.equal(table.detect(['model selector: GPT‑6.2 Sol High']).effort, 'high');
  assert.equal(pricing('gemini').detect(['3.5 Flash']).model, null);
});

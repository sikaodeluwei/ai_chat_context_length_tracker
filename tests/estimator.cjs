// Real layout and mutation behavior with local markup. Tokenization is
// independent of attachment detection, so use fixed counts for the examples.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { chromium } = require('playwright');

let browser;
before(async () => { browser = await chromium.launch({ channel: 'chromium' }); });
after(async () => { await browser?.close(); });

async function fixture(t, id, html = '') {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(html);
  await page.evaluate(id => {
    window.Site = { id, text: () => 'hello world', turn: '[data-testid="user-message"]' };
    window.Tokens = { [id]: text => id === 'claude' ? { tokens: 4, claude46: 2 } : text ? 2 : 0 };
  }, id);
  await page.addScriptTag({ path: path.join(process.env.CONTEXT_METER_ROOT || path.resolve(__dirname, '..'), 'estimator.js') });
  return page;
}

const measure = page => page.evaluate(() => Meter.measure(document.querySelector('article')));

test('ChatGPT skips controls and hidden duplicates and counts nested metadata once', async t => {
  const page = await fixture(t, 'chatgpt', '<article>' +
    '<div data-testid="attachment"><span data-file-name="log.txt" data-file-size="1100"></span></div>' +
    '<div data-testid="attachment" data-file-name="log.txt final.zip">1,234 bytes</div>' +
    '<button data-testid="add-attachment-button">add file</button>' +
    '<div hidden data-testid="attachment"></div>' +
    '<div aria-hidden="true"><span data-testid="file-preview"></span></div>' +
    '<div id="extra" style="display:none" data-testid="file-preview" title="empty.md 0 B"></div>' +
    '<div data-testid="tool-call"><div data-testid="tool-result"></div></div>' +
    '<button data-testid="tool-call-button">run</button></article>');
  const first = await measure(page);
  assert.deepEqual(first, { tokens: 2, bytes: 11, files: 2, sized: 2, fileBytes: 2334, plain: 1, plainBytes: 1100, estimatedFiles: 1, tools: 1 });
  await page.locator('#extra').evaluate(el => { el.style.display = 'block'; });
  const updated = await measure(page);
  assert.equal(updated.sized, 3);
  assert.equal(updated.fileBytes, first.fileBytes);
  const sum = await page.evaluate(turn => Meter.summarize({ turn }), updated);
  assert.equal(sum.estimatedFiles, 2);
  assert.equal(sum.unestimatedFiles, 1);
  assert.deepEqual(sum.scenario, [136, 426]);
});

test('file-only chats use per-format byte rates, independently of surrounding text', async t => {
  const page = await fixture(t, 'chatgpt', '<article>' +
    '<div data-file-name="file.py" data-file-size="3900"></div>' +
    '<div data-file-name="rows.csv" data-file-size="3100"></div>' +
    '<div data-file-name="prose.txt" data-file-size="4100"></div>' +
    '<div data-file-name="unknown.md"></div>' +
    '<div data-file-name="deck.pptx" data-file-size="1234567"></div></article>');
  const [alone, mixed] = await page.evaluate(() => {
    Site.text = () => '';
    const file = Meter.measure(document.querySelector('article'));
    return [Meter.summarize({file}), Meter.summarize({file, chat: {tokens: 11, bytes: 13, low: 2, high: 10, measured: 1}})];
  });
  assert.equal(alone.tokens, 0);
  assert.equal(alone.fileTokens, 3000);
  assert.equal(alone.estimatedFiles, 3);
  assert.equal(alone.unestimatedFiles, 2);
  assert.equal(mixed.fileTokens, alone.fileTokens);
  assert.deepEqual(mixed.scenario, [alone.fileLow + 13, alone.fileHigh + 21]);
});

test('legacy known text size uses the selected Claude reference, unsupported manual files stay unknown', async t => {
  const page = await fixture(t, 'claude');
  const result = await page.evaluate(() => {
    const old = { file: { tokens: 0, bytes: 0, plain: 1, sized: 1, plainBytes: 3300, files: 1 } };
    return [Meter.summarize(old, '4.6').fileTokens, Meter.summarize(old, '4.7+').fileTokens,
      Meter.fileEstimate(1000, 'pdf'), Meter.fileEstimate(-1, 'code')];
  });
  assert.deepEqual(result, [1000, 1179, null, null]);
});

test('Gemini reads nested labels and split extensions without guessing a size from a filename', async t => {
  const page = await fixture(t, 'gemini', '<article>' +
    '<user-query-file-preview><button aria-label="notes.md">1,5 MiB</button></user-query-file-preview>' +
    '<user-query-file-preview><span class="new-file-type">CSV</span> 1\u202f024 字节</user-query-file-preview>' +
    '<user-query-file-preview><button aria-label="2MB.txt"></button></user-query-file-preview>' +
    '<user-query-file-preview title="image.jpg"></user-query-file-preview></article>');
  const first = await measure(page);
  assert.equal(first.files, 3);
  assert.equal(first.plain, 3);
  assert.equal(first.sized, 2);
  assert.equal(first.plainBytes, 1.5 * 1024 ** 2 + 1024);
  assert.equal(first.images, 1);
  assert.equal(first.measured, undefined);
});

test('Claude counts a sibling thumbnail only for its own turn and responds to changes', async t => {
  const page = await fixture(t, 'claude', '<div data-turn-key="a">' +
    '<div data-testid="file-thumbnail" title="notes.md 110 bytes"></div>' +
    '<article data-testid="user-message"></article></div>' +
    '<div data-turn-key="b"><span data-testid="file-thumbnail"></span></div>');
  const first = await measure(page);
  assert.equal(first.files, 1);
  assert.equal(first.plainBytes, 110);
  await page.locator('[title]').evaluate(el => { el.title = 'document.pdf 2 MiB'; });
  const next = await measure(page);
  assert.equal(next.fileBytes, 2097152);
  assert.equal(next.plain, undefined);
  assert.equal(await page.evaluate(turn => Meter.summarize({ turn }).scenario, next), undefined);
});

test('a single low outlier stops dominating after three observations in a group', async t => {
  const page = await fixture(t, 'chatgpt');
  const results = await page.evaluate(() => {
    const samples = {};
    const check = () => Meter.comparison({ tokens: 100, tools: 5 }, true, 'plus', 'thinking', samples, 'now');
    const group = check().group;
    const results = [check()];
    samples.now = { group, tokens: 30, tools: 3 };
    samples.other = { group: 'other', tokens: 5, tools: 3 };
    for (const [tokens, tools] of [[10, 1], [2000, 20], [1800, 30], [1600, 12]]) {
      samples[tokens] = { group, tokens, tools };
      const { textBaseline, toolBaseline, ratio } = check();
      results.push([textBaseline, toolBaseline, ratio]);
    }
    return results;
  });
  assert.equal(results[0].textBaseline, 0);
  assert.equal(results[0].toolBaseline, 0);
  assert.deepEqual(results.slice(1), [[10, 1, 10], [10, 1, 10], [1800, 20, 0.25], [1700, 16, 5 / 16]]);
});

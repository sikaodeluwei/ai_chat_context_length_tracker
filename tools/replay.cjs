// Run node tools/replay.cjs data [extension-root] after setting up docs/accuracy.md
// and Playwright. Repetition measures scaling, not additional independent samples.
// Each document is served locally. A fresh Chromium profile blocks service workers.
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const root = process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(__dirname, '..');
const [dialogue, entries] = JSON.parse(execFileSync(process.env.PYTHON || 'python',
  [path.join(__dirname, 'replay.py'), process.argv[2] || 'data'], { encoding: 'utf8' }));
const pages = {
  chatgpt: 'https://chatgpt.com/c/replay',
  claude: 'https://claude.ai/chat/replay',
  gemini: 'https://gemini.google.com/app/replay',
};

function render(site, { text }, i) {
  const user = i % 2 === 0;
  const body = '<pre>' + text.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</pre>';
  if (site === 'chatgpt') return `<article data-turn-key="q${i}"><div data-message-author-role="${user ? 'user' : 'assistant'}">${body}</div><button aria-label="Copy"></button></article>`;
  if (site === 'claude') return `<div data-turn-key="q${i}"><div data-testid="${user ? 'user' : 'assistant'}-message">${body}<div data-testid="message-actions">Copy</div></div></div>`;
  return `<div class="conversation-container" id="q${i}">${user
    ? '<user-query><div class="query-text">' + body + '</div></user-query>'
    : '<model-response><message-content>' + body + '</message-content><button>Copy</button></model-response>'}</div>`;
}

async function run() {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', locale: 'en-US', serviceWorkers: 'block',
    args: ['--disable-extensions-except=' + root, '--load-extension=' + root],
  });
  try {
    const page = context.pages()[0];
    page.setDefaultTimeout(20000);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    async function metrics() {
      const { metrics } = await cdp.send('Performance.getMetrics');
      return Object.fromEntries(metrics.map(m => [m.name, m.value]));
    }
    let html;
    await context.route('**/*', route => route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      : route.abort());
    for (const [site, url] of Object.entries(pages)) {
      let once;
      for (const turns of [dialogue, entries, Array(64).fill(entries).flat()]) {
        html = '<!doctype html><meta charset="utf-8"><header id="page-header"><button>Thinking</button></header><main>' +
          turns.map((entry, i) => render(site, entry, i)).join('') + '</main>';
        const reference = turns.reduce((sum, entry) => sum + entry[site], 0) || null;
        const start = performance.now();
        await page.goto(url + turns.length);
        await page.getByText('Details', { exact: true }).click();
        const label = await page.getByText(/^Counted text [\d,]+ tokens/).textContent();
        const loadToDetailsMs = Math.round(performance.now() - start);
        const total = Number(label.match(/[\d,]+/)[0].replaceAll(',', ''));
        const error = reference ? Math.abs(total / reference - 1) : null;
        if (!total || error > 0.15) process.exitCode = 1;
        const result = { site, turns: turns.length, total, reference, loadToDetailsMs };
        if (reference) result.error = (100 * error).toFixed(2) + '%';
        if (turns === entries) once = total;
        if (turns.length > entries.length) {
          if (total !== 64 * once) throw Error(site + ' long replay dropped or duplicated tokens');
          const before = await metrics();
          await page.waitForTimeout(3200);
          const after = await metrics();
          result.idleScriptMsPerSecond = +(1000 * (after.ScriptDuration - before.ScriptDuration) / (after.Timestamp - before.Timestamp)).toFixed(2);
        }
        console.log(JSON.stringify(result));
      }
    }
  } finally {
    await context.close();
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });

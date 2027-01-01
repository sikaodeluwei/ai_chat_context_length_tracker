// Assert the exact message bodies before tokenization, using real browser layout.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { chromium } = require('playwright');

let browser;
before(async () => { browser = await chromium.launch({ channel: 'chromium' }); });
after(async () => { await browser?.close(); });

async function readTurns(t, url, html) {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(url);
  for (const file of ['limits.js', 'sites.js']) {
    await page.addScriptTag({ path: path.join(process.env.CONTEXT_METER_ROOT || path.resolve(__dirname, '..'), file) });
  }
  return page.evaluate(() => Site.elements().map(el => [Site.key(el), Site.text(el)]));
}

test('ChatGPT counts all message bodies once without controls, inactive branches or author labels', async t => {
  const turns = await readTurns(t, 'https://chatgpt.com/c/demo', `
    <article data-turn-key="a">
      <h5 class="sr-only">You said</h5>
      <div data-message-author-role="user" data-message-id="nested">Copy that exactly</div>
      <button>Copy</button>
    </article>
    <article data-turn-key="b">
      <div data-message-author-role="assistant">Copy that
        exactly<button>Copy</button></div>
      <div data-message-author-role="assistant"><pre>foo\n  bar</pre></div>
      <div role="toolbar">Regenerate</div>
    </article>
    <article hidden data-turn-key="c">hidden</article>
    <div style="display:none"><article data-turn-key="d">previous version</article></div>
    <div data-message-author-role="user" data-message-id="next">Visible <b>words</b></div>
    <aside><article data-turn-key="preview">sidebar</article></aside>`);
  assert.deepEqual(turns, [['a', 'Copy that exactly'], ['b', 'Copy that exactly\nfoo\n  bar'], ['next', 'Visible words']]);
});

test('Claude keeps both sides of a shared turn and removes controls by position', async t => {
  const turns = await readTurns(t, 'https://claude.ai/chat/demo', `
    <section data-turn-key="one">
      <div data-testid="user-message"><span class="font-user-message">Copy this</span></div>
      <div data-testid="assistant-message">
        <span class="sr-only">Claude replied</span>
        <div class="font-claude-response">Copy this<br>and <em>this</em></div>
        <div data-testid="message-actions">Copy</div>
      </div>
    </section>`);
  assert.deepEqual(turns, [['user-one', 'Copy this'], ['reply-one', 'Copy this\nand this']]);
});

test('Gemini counts visible prompt lines when a separate copy is provided for screen readers', async t => {
  const turns = await readTurns(t, 'https://gemini.google.com/share/sample', `
    <user-query><div class="query-text">
      <h5 class="cdk-visually-hidden">You said First line Second line</h5>
      <p class="query-text-line" aria-hidden="true">First line</p><p class="query-text-line" aria-hidden="true">Second line</p>
      <span aria-hidden="true">Decoration</span>
    </div></user-query>`);
  assert.deepEqual(turns, [[null, 'First line\nSecond line']]);
});

test('Gemini combines separate response blocks and never treats the app root as a turn ID', async t => {
  const turns = await readTurns(t, 'https://gemini.google.com/app/demo', `
    <div id="root">
      <section data-test-id="user-query"><span data-test-id="user-prompt-content">First</span><button>Edit</button></section>
      <section data-test-id="model-response">
        <div class="model-response-text"><message-content>First<button>Copy</button></message-content></div>
        <div class="model-response-text"><message-content><span class="cdk-visually-hidden">Gemini said</span>Second</message-content></div>
        <div data-test-id="chat-response-action-bar">Share</div>
      </section>
      <div class="conversation-container" id="p2"><user-query><div class="query-text">Third</div></user-query>
        <model-response><message-content>Fourth</message-content><button>Feedback</button></model-response></div>
    </div>`);
  assert.deepEqual(turns, [[null, 'First'], [null, 'First\nSecond'], ['user-p2', 'Third'], ['reply-p2', 'Fourth']]);
});

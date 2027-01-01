// Run the unpacked extension against local fixtures without signing in.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

async function openChat(t, text, url = 'https://chatgpt.com/c/first', fixture) {
  const root = process.env.CONTEXT_METER_ROOT || path.resolve(__dirname, '..');
  const context = await chromium.launchPersistentContext('', {
    channel: process.env.METER_BROWSER || 'chromium', locale: 'en-US', serviceWorkers: 'block',
    args: ['--disable-extensions-except=' + root, '--load-extension=' + root],
  });
  t.after(() => context.close());
  const page = context.pages()[0];
  page.setDefaultTimeout(12000);
  await context.route('**/*', (route) => route.fulfill({
    contentType: 'text/html',
    body: fixture || `<header id="page-header"><button>6.2 Sol High</button></header>
      <article data-turn-key="a" style="height:80px;overflow:hidden">${text}</article>
      <form style="position:fixed;bottom:10px;left:20%"><textarea id="prompt-textarea">Draft</textarea></form>`,
  }));
  await page.goto(url);
  return page;
}

test('Claude counts nested turns once, ignores project links and keeps window choices separate', async (t) => {
  const fixture = `<a href="/project/test"><div class="font-claude-response">Ignored project</div></a>
    <div data-turn-key="q"><div data-testid="user-message">hello world</div></div>
    <div data-turn-key="a" data-testid="assistant-message">
      <h3 class="sr-only">Claude responded</h3><span class="font-claude-response">hello world</span>
      <div data-testid="message-actions">Copy</div>
    </div><div class="ProseMirror" contenteditable="true">Draft</div>`;
  const page = await openChat(t, '', 'https://claude.ai/chat/first', fixture);
  await page.getByText('Window size varies').waitFor();
  await page.getByText('Text ≈ 8 tokens').waitFor();
  await page.getByText('Handoff prompt').click();
  assert.match(await page.locator('.ProseMirror').innerText(), /^Draft\s+Write a handoff/);
  await page.locator('select').first().selectOption('500K');
  await page.getByText('Count whole chat').click();
  await page.getByText('Recount').waitFor();
  await page.getByText('Details', {exact:true}).click();
  await page.getByText('Reference window 500,000').waitFor();
  await page.locator('select').nth(1).selectOption('4.6');
  await page.getByText('Counted text 4 tokens').waitFor();
  await page.goto('https://gemini.google.com/app/first');
  await page.getByText('No messages detected').waitFor();
  assert.equal(await page.locator('select').first().inputValue(), 'Free');
  await page.goto('https://claude.ai/chat/first');
  await page.getByText('Recount').waitFor();
  assert.equal(await page.locator('select').first().inputValue(), '500K');
});

test('Gemini handles both page layouts and replaces unkeyed snapshots without inflating counts', async (t) => {
  const page = await openChat(t, '', 'https://gemini.google.com/u/0/app/first', `
    <user-query><div class="query-text"><span class="cdk-visually-hidden">You said</span>hello world</div></user-query>
    <model-response><message-content>hello world</message-content><button>Copy</button></model-response>
    <rich-textarea><div class="ql-editor" contenteditable="true"></div></rich-textarea>`);
  await page.getByText(/Loaded messages only/).waitFor();
  await page.getByText('Details', {exact:true}).click();
  await page.getByText('Counted text 4 tokens').waitFor();
  await page.locator('select').first().selectOption('AI Plus');
  await page.getByText('Reference window 128,000').waitFor();
  await page.evaluate(() => {
    document.querySelector('user-query').remove();
    document.querySelector('model-response').outerHTML = `
      <section data-test-id="user-query"><span data-test-id="user-prompt-content">hello world</span><button>Copy</button></section>
      <section data-test-id="model-response">hello world hello world<div data-test-id="chat-response-action-bar">Share</div></section>`;
  });
  await page.getByText('Counted text 6 tokens').waitFor();
  await page.locator('section').last().evaluate(el => {
    el.insertAdjacentHTML('afterend', '<section data-test-id="user-query"></section>');
  });
  await page.getByText('Text ≈ 6 tokens · Loaded messages only 2/3').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Mark chat as full' }).isEnabled(), false);
  await page.locator('section').last().evaluate(el => { el.textContent = 'hello world'; });
  await page.getByText('Counted text 8 tokens').waitFor();
  await page.getByText('Text ≈ <1% · Loaded messages only').waitFor();
  await page.getByRole('checkbox').check();
  await page.getByText('Handoff prompt').click();
  assert.match(await page.locator('.ql-editor').innerText(), /^Write a handoff/);
});

test('text estimates, unknown usage and handoff in an isolated Chrome profile', async (t) => {
  const page = await openChat(t, 'abc '.repeat(56000));
  const mixed = page.getByRole('checkbox', { name: 'Files or apps' });
  const handoff = page.getByRole('button', { name: 'Handoff prompt' });
  const unknown = page.getByText('Total usage unknown');
  await page.getByText('Text ≈ 22% · partial').waitFor();
  assert.equal(await handoff.isVisible(), false);
  await mixed.check();
  await unknown.waitFor();
  assert.equal(await page.getByText(/22%/).count(), 0);
  await page.getByText('Text ≈ 56,000 tokens').waitFor();
  await page.getByText('Count whole chat').click();
  await page.getByText('Recount').waitFor();
  await unknown.waitFor();
  await page.locator('textarea').selectText();
  await handoff.click();
  assert.match(await page.locator('textarea').inputValue(), /^Draft\n\nWrite a handoff/);
  await page.reload();
  await unknown.waitFor();
  assert.equal(await mixed.isChecked(), true);

  // Navigate in place as ChatGPT does. A filename mentioned in prose is just text.
  await page.evaluate(() => {
    history.pushState({}, '', '/c/second');
    document.querySelector('article').outerHTML = '<article data-turn-key="b">Discuss report.pdf</article>';
  });
  await page.getByText('Text ≈ <1% · partial').waitFor();
  assert.equal(await mixed.isChecked(), false);
  await page.locator('select').first().selectOption('free');
  await page.getByText('Window size varies').waitFor();
  await handoff.waitFor();
  await page.locator('select').first().selectOption('plus');
  await page.evaluate(() => {
    document.querySelector('article').innerHTML = '<div data-testid="tool-call">Edited slides</div>';
  });
  await unknown.waitFor();
  await page.getByRole('combobox', {name:'Language'}).selectOption('zh');
  await page.getByText('总用量未知').waitFor();
  await page.getByRole('button', { name: '生成交接提示' }).waitFor();

  // Check text-only thresholds and an attachment with no visible message text.
  await page.evaluate(() => {
    history.pushState({}, '', '/c/third');
    document.querySelector('article').outerHTML = '<article data-turn-key="c" style="height:80px;overflow:hidden"></article>';
    document.querySelector('article').textContent = 'abc '.repeat(32400);
  });
  await page.locator('select').nth(1).selectOption('instant');
  await page.getByText('文字约 60% · 仅部分').waitFor();
  await page.getByRole('button', { name: '生成交接提示' }).waitFor();
  await page.evaluate(() => { document.querySelector('article').textContent = 'abc '.repeat(43200); });
  const danger = page.getByText('文字约 80% · 仅部分');
  await danger.waitFor();
  assert.equal(await danger.evaluate((el) => getComputedStyle(el).color), 'rgb(239, 68, 68)');
  await page.evaluate(() => {
    history.pushState({}, '', '/c/fourth');
    document.querySelector('article').outerHTML = '<article data-turn-key="d"><div data-testid="file-preview"></div></article>';
  });
  await page.getByText('总用量未知').waitFor();
  await page.getByText('文字约 0 tokens').waitFor();
});

test('tokenizer agrees with tiktoken and the same turn can shrink or acquire uploads', async (t) => {
  const page = await openChat(t, 'hello world');
  await page.getByText('Details', { exact: true }).click();
  // Reference: tiktoken 0.14.0, get_encoding('o200k_base').encode_ordinary().
  for (const [text, tokens] of [
    ['hello world', 2], ['你好，世界！', 4], ['<|endoftext|>', 7], ['Cafe\u0301 🦊 数据', 6],
  ]) {
    await page.locator('article').evaluate((el, value) => { el.textContent = value; }, text);
    await page.getByText('Counted text ' + tokens + ' tokens').waitFor();
  }
  await page.evaluate(() => {
    document.querySelector('article').innerHTML = `hello world
      <div data-testid="attachment" data-file-name="notes.md" data-file-size="11000">
        <span data-testid="file-preview"></span>
      </div>
      <div data-testid="attachment" aria-label="archive.txt.zip 2 KiB"></div>
      <div data-testid="tool-call"><div data-testid="tool-result"></div></div>
      <img data-testid="uploaded-image" width="32" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221024%22 height=%221024%22/%3E">`;
  });
  await page.getByText('Total usage unknown').waitFor();
  await page.getByText('Files 2 · Plain text 1 · Known sizes 2/2 ≈ 13,048 B').waitFor();
  await page.getByText(/read in full ≈ 2,683 tokens/).waitFor();
  await page.getByText('Files without an estimate 1/2').waitFor();
  await page.getByText('Tool indicators 1').waitFor();
  await page.getByText('308 / 1,229 tokens').waitFor();
  await page.getByText('Text plus these estimates ≈ 1,651–5,462 tokens').waitFor();
  await page.getByText('Count whole chat').click();
  await page.getByText('Recount').waitFor();
  await page.getByText('Tool indicators 1').waitFor();
  await page.getByText('Images 1').waitFor();
  const warning = page.getByText(/Consider handoff if these uploads were included/);
  assert.equal(await warning.isVisible(), false);
  await page.locator('[data-file-name]').evaluate((el) => { el.dataset.fileSize = '1100000'; });
  await warning.waitFor();
  assert.equal(await page.getByText(/Text ≈ \d+%/).count(), 0);
});

test('past tool activity can trigger handoff even with very little visible text', async (t) => {
  const tool = '<div data-testid="tool-call"></div>';
  const page = await openChat(t, 'abc '.repeat(500) + tool.repeat(5));
  await page.getByText('Count whole chat').click();
  await page.getByText('Details', { exact: true }).click();
  await page.getByText('Mark chat as full').click();
  await page.getByText('Undo full mark').waitFor();
  await page.evaluate((tool) => {
    history.pushState({}, '', '/c/second');
    document.querySelector('article').outerHTML = '<article data-turn-key="b">Short' + tool.repeat(2) + '</article>';
  }, tool);
  await page.getByText('Details', { exact: true }).click();
  await page.getByText('Similar full chats 1').waitFor();
  const reminder = page.getByText(/Consider handoff.*tool activity/);
  assert.equal(await reminder.isVisible(), false);
  await page.locator('article').evaluate((el, tool) => el.insertAdjacentHTML('beforeend', tool), tool);
  await reminder.waitFor();
});

test('only confirmed full chats in the same group trigger earlier handoff', async (t) => {
  const page = await openChat(t, 'abc '.repeat(1000));
  const mark = page.getByRole('button', { name: 'Mark chat as full' });
  const reminder = page.getByText(/Consider handoff/);
  await page.getByText('Details', { exact: true }).click();
  assert.equal(await mark.isDisabled(), true);
  await page.getByText('Count whole chat').click();
  await mark.click();
  await page.getByText('Undo full mark').waitFor();
  assert.equal(await reminder.isVisible(), false);
  await page.reload();
  await page.getByText('Recount').waitFor();
  await page.evaluate(() => {
    history.pushState({}, '', '/c/comparison');
    document.querySelector('article').outerHTML = '<article data-turn-key="b">' + 'abc '.repeat(600) + '</article>';
  });
  await reminder.waitFor();
  await page.getByRole('button', { name: 'Handoff prompt' }).waitFor();
  await page.locator('select').nth(1).selectOption('instant');
  await reminder.waitFor({ state: 'hidden' });
  await page.locator('select').nth(1).selectOption('thinking');
  await reminder.waitFor();
  await page.getByRole('checkbox').check();
  await reminder.waitFor({ state: 'hidden' });
  await page.goto('https://chatgpt.com/c/first');
  await page.getByText('Details', { exact: true }).click();
  await page.getByText('Undo full mark').click();
  await page.goto('https://chatgpt.com/c/third');
  await page.getByText('Details', { exact: true }).click();
  await page.getByText('No comparable full chats recorded.').waitFor();
});

test('automatic Claude selection follows the active model and avoids ambiguous paid limits', async t => {
  const page = await openChat(t, '', 'https://claude.ai/chat/auto', `
    <button data-testid="model-selector">Claude Sonnet 4.6</button>
    <div data-turn-key="1" data-testid="user-message">hello world</div>
    <div data-turn-key="2" data-testid="assistant-message">hello world</div>`);
  await page.locator('select').first().selectOption('paid');
  await page.getByText('Details', {exact: true}).click();
  await page.getByText(/Counted text 4 tokens .*Reference window 500,000/).waitFor();
  const changeModel = name => page.locator('[data-testid="model-selector"]').evaluate((el, text) => { el.textContent = text; }, name);
  await changeModel('Claude Opus 5.5');
  await page.getByText(/Counted text 8 tokens .*Reference window 1,000,000/).waitFor();
  await changeModel('Sonnet 5.5');
  await page.getByText('Choose plan or window').waitFor();
  assert.equal(await page.getByText(/Reference window/).count(), 0);
  await page.locator('select').first().selectOption('500K');
  await page.locator('select').nth(1).selectOption('4.6');
  await changeModel('Claude Opus 4.8');
  await page.getByText(/Counted text 4 tokens .*Reference window 500,000/).waitFor();
});

test('Gemini Auto ignores model names, upgrade offers and plan badges in chat content', async t => {
  const page = await openChat(t, '', 'https://gemini.google.com/app/plans', `
    <header><button>Pro</button><span data-test-id="plan-badge">Get Google AI Pro</span></header>
    <user-query><div data-test-id="plan-badge">Google AI Ultra</div></user-query>`);
  await page.locator('select').first().selectOption('auto');
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Choose plan or window').waitFor();
  await page.locator('header span').evaluate(el => { el.textContent = 'Google AI Plus'; });
  await page.getByText('Reference window 128,000').waitFor();
  await page.locator('header span').evaluate(el => { el.hidden = true; });
  await page.getByText('Choose plan or window').waitFor();
});

test('draft preview stays separate from the transcript and compact view survives reload', async t => {
  const page = await openChat(t, 'hello world');
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Estimate draft').click();
  await page.locator('#prompt-textarea').fill('hello world');
  await page.getByText('Draft ≈ 2 tokens · Text with draft ≈ 4 tokens').waitFor();
  await page.getByText('Counted text 2 tokens').waitFor();
  await page.locator('#prompt-textarea').fill('');
  await page.getByText('Draft ≈ 0 tokens · Text with draft ≈ 2 tokens').waitFor();
  await page.getByRole('button', { name: 'Minimize' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Expand' }).click();
  await page.setViewportSize({width: 375, height: 440});
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Draft ≈ 1 token ·').waitFor();
  const bounds = await page.getByRole('region', { name: 'Context Meter' }).boundingBox();
  assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.y + bounds.height <= 440 && bounds.x + bounds.width <= 375);
});

test('different tabs retain their own scans and file choices after interleaved saves', async t => {
  const page = await openChat(t, 'hello world');
  // Start both tabs with their own loaded cache before interleaving changes.
  await page.getByText('Count whole chat').waitFor();
  const other = await page.context().newPage();
  other.setDefaultTimeout(12000);
  await other.goto('https://chatgpt.com/c/second');
  await other.getByText('Count whole chat').waitFor();
  await page.bringToFront();
  await page.getByText('Count whole chat').click();
  await page.getByText('Recount').waitFor();
  await other.bringToFront();
  await other.getByRole('checkbox').check();
  await other.getByText('Total usage unknown').waitFor();
  await page.bringToFront();
  await page.reload();
  await page.getByText('Recount').waitFor();
  assert.equal(await page.getByRole('checkbox').isChecked(), false);
  await page.getByText('Recount').click();
  await other.bringToFront();
  await other.reload();
  await other.getByText('Total usage unknown').waitFor();
});

test('canceling a recount keeps previously counted turns and does not mark a partial scan full', async t => {
  const page = await openChat(t, 'hello world');
  await page.getByText('Count whole chat').click();
  await page.getByText('Recount').waitFor();
  await page.evaluate(() => {
    document.querySelector('article').insertAdjacentHTML('afterend', '<div style="height:2000px"></div>');
  });
  await page.getByText('Recount').click();
  await page.getByRole('button', {name: /Cancel/}).click();
  await page.getByText('Recount').waitFor();
  await page.getByText('Details', {exact:true}).click();
  await page.getByText('Counted text 2 tokens').waitFor();
});

test('a feedback dialog cannot receive a handoff or contribute to draft counts', async t => {
  const page = await openChat(t, 'hello world');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog"><textarea>Separate feedback editor</textarea></div>');
  });
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Estimate draft').click();
  await page.getByText('Draft ≈ 1 token ·').waitFor();
  await page.getByText('Handoff prompt').click();
  assert.match(await page.locator('#prompt-textarea').inputValue(), /^Draft\n\nWrite a handoff/);
  assert.equal(await page.getByRole('dialog').locator('textarea').inputValue(), 'Separate feedback editor');
});

test('upgrading preserves manual choices and excludes chat text, drafts and file names from disk', async t => {
  const page = await openChat(t, 'PRIVATE_MESSAGE <div data-testid="attachment" data-file-name="PRIVATE_FILE.txt"></div>');
  await page.getByText('Total usage unknown').waitFor();
  // Inspect the extension's own local storage in this isolated test profile.
  const client = await page.context().newCDPSession(page);
  let world;
  client.on('Runtime.executionContextCreated', ({ context }) => {
    if (context.origin.startsWith('chrome-extension://')) world = context.id;
  });
  await client.send('Runtime.enable');
  async function storage(expression) {
    assert.ok(world, 'extension execution context missing');
    const { result, exceptionDetails } = await client.send('Runtime.evaluate', {
      contextId: world, expression: 'chrome.storage.local.' + expression, awaitPromise: true, returnByValue: true,
    });
    assert.equal(exceptionDetails, undefined);
    return result.value;
  }
  await storage('clear()');
  await storage(`set({
    chats: { first: { version: 1, mixed: false, turns: { old: { tokens: 98765 } }, full: true } },
    observations: { example: { group: 'plus/thinking/text', tokens: 300, tools: 0 } },
    'gemini.settings': { plan: 'AI Plus' }
  })`);
  await page.reload();
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Similar full chats 1').waitFor();
  assert.equal(await page.getByRole('checkbox').isChecked(), false);
  await page.locator('#prompt-textarea').fill('PRIVATE_DRAFT');
  await page.getByText('Estimate draft').click();
  await page.getByText(/Draft ≈/).waitFor();
  const saved = await storage('get(null)');
  assert.equal(saved['chat:first'].version, 2);
  assert.equal(saved['chat:first'].full, false);
  assert.equal(saved['full:example'].tokens, 300);
  assert.equal(saved['gemini.settings'].plan, 'AI Plus');
  assert.doesNotMatch(JSON.stringify(saved), /PRIVATE_|98765/);
});

test('estimates a text upload with no surrounding chat and uses only a visible model for pricing', async t => {
  const page = await openChat(t, '', 'https://chatgpt.com/c/files', `
    <header id="page-header"><button>6.2 Sol High</button><button hidden>GPT-6.3 Astra</button></header>
    <article data-turn-key="m"><div data-testid="attachment" data-file-name="notes.md" data-file-size="11000"></div></article>`);
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Counted text 0 tokens').waitFor();
  await page.getByText('2,683 tokens (1,341–4,231)').waitFor();
  await page.getByText('Detected GPT-6.2 Sol · Reasoning effort high').waitFor();
  await page.getByText('Input $2 / Output $10 USD per 1M tokens').waitFor();
  await page.getByText('as one input ≈ $0.002682–$0.008462').waitFor();
  await page.getByText('File and reasoning calculator').click();
  await page.getByLabel('Example reasoning tokens').fill('5000');
  await page.getByText('Extra output cost ≈ $0.05').waitFor();
  await page.getByLabel('Try a file size').fill('11');
  await page.getByText('≈ 2,683 tokens (1,341–4,231)', { exact: true }).waitFor();
  await page.getByText('Counted text 0 tokens').waitFor();
  await page.locator('#page-header button').first().evaluate(el => { el.textContent = 'GPT-6.3 Astra'; });
  await page.getByText('Extra output cost ≈ $0.2').waitFor();
  await page.evaluate(() => {
    document.querySelector('#page-header').remove();
    document.querySelector('article').innerHTML = '<button data-testid="model-selector">GPT-6.2 Sol</button>hello world';
  });
  await page.getByText('Choose an exact model').waitFor();
  assert.equal(await page.getByLabel('Example reasoning tokens').isDisabled(), true);
  await page.getByLabel('Pricing model').selectOption('GPT-6.2 Sol');
  await page.getByText('Manual pricing GPT-6.2 Sol').waitFor();
  await page.getByText('Extra output cost ≈ $0.05').waitFor();
  await page.evaluate(() => {
    history.pushState({}, '', '/c/another');
    document.querySelector('article').outerHTML = '<article data-turn-key="new">hello world</article>';
  });
  await page.getByText('Details', {exact:true}).click();
  await page.getByText('Choose an exact model').waitFor();
  await page.getByText('File and reasoning calculator').click();
  assert.equal(await page.getByLabel('Example reasoning tokens').inputValue(), '1000');
  assert.equal(await page.getByLabel('Try a file size').inputValue(), '');
});

test('rates respond to the model independently of the chosen window and to long prompts', async t => {
  const page = await openChat(t, '', 'https://claude.ai/chat/test', `
    <button data-testid="model-selector">Claude Haiku 5.5</button>
    <div data-testid="user-message" data-turn-key="one">hello world</div>`);
  await page.locator('select').first().selectOption('500K');
  await page.locator('select').nth(1).selectOption('4.7+');
  await page.getByText('Details', {exact:true}).click();
  await page.getByText('Input $0.1 / Output $0.5 USD per 1M tokens').waitFor();
  await page.locator('[data-turn-key]').evaluate(el => { el.textContent = 'abc '.repeat(70000); });
  await page.getByText('Input $0.5 / Output $2.5 USD per 1M tokens · Long input rates').waitFor();
  await page.locator('[data-testid="model-selector"]').evaluate(el => { el.textContent = 'Opus 5.6'; });
  await page.getByText('Input $4 / Output $20 USD per 1M tokens').waitFor();
  await page.getByText('Reference window 500,000').waitFor();
});

test('a Gemini subscription badge cannot select an API price', async t => {
  const page = await openChat(t, '', 'https://gemini.google.com/app/test', `
    <header><button data-test-id="bard-mode-menu-button">Pro</button><span data-test-id="plan-badge">AI Pro</span></header>
    <user-query>Gemini Carbon</user-query>`);
  await page.getByText('Details', {exact: true}).click();
  await page.getByText('Choose an exact model').waitFor();
  await page.locator('header button').evaluate(el => { el.textContent = 'Gemini Neon Medium'; });
  await page.getByText('Detected Gemini Neon · Reasoning effort medium').waitFor();
  await page.getByText('Input $3 / Output $15 USD per 1M tokens').waitFor();
  await page.getByRole('combobox', {name: 'Language'}).selectOption('zh');
  await page.getByText('实际推理用量未知').waitFor();
  await page.getByText('试算文件和推理费用').click();
  await page.getByLabel('假设推理 token 数').fill('2000');
  await page.getByText('这部分输出费用约 $0.03').waitFor();
});

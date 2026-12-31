// Isolate the page-specific selectors and storage keys. Do not use internal APIs.
const Site = (() => {
  const sites = {
    'chatgpt.com': {
      id: 'chatgpt', name: 'ChatGPT', reference: 'o200k_base',
      plans: { free: 'Free', plus: 'Go / Plus', pro: 'Pro' }, plan: 'plus',
      route: /\/c\/([\w-]+)/,
      turn: '[data-turn-key]',
      composer: '#prompt-textarea, [contenteditable="true"], textarea',
    },
    'claude.ai': {
      id: 'claude', name: 'Claude', reference: 'Claude ≈',
      windows: CLAUDE_WINDOWS, plan: 'unknown', route: /^\/(?:chat|share)\/([\w-]+)/,
      turn: '[data-testid="user-message"], [data-testid="human-message"], .font-user-message, ' +
        '[data-testid="assistant-message"], [data-testid="ai-message"], [data-testid="message-assistant"], .font-claude-response, .font-claude-message',
      composer: '[data-testid="chat-input"][contenteditable="true"], .ProseMirror[contenteditable="true"], [contenteditable="true"][role="textbox"], textarea',
    },
    'gemini.google.com': {
      id: 'gemini', name: 'Gemini', reference: 'Gemma 4 ≈',
      windows: GEMINI_WINDOWS, plan: 'Free', route: /^\/(?:u\/\d+\/)?(?:app|share)\/([\w-]+)/,
      turn: 'user-query, model-response, [data-test-id="user-query"], [data-test-id="model-response"], .model-response, share-turn-viewer response-container',
      composer: 'rich-textarea [contenteditable="true"], .ql-editor[contenteditable="true"], textarea',
    },
  };
  const site = sites[location.hostname];
  const gpt = site.id === 'chatgpt';
  const storage = (key) => gpt ? key : site.id + '.' + key;
  const chatId = () => location.pathname.match(site.route)?.[1] || null;
  const active = () => gpt || !!chatId() || (site.id === 'claude'
    ? /^\/(new)?\/?$/.test(location.pathname) : /^\/(u\/\d+\/)?(app)?\/?$/.test(location.pathname));

  function elements() {
    return [...document.querySelectorAll(site.turn)]
      .filter(el => !el.parentElement.closest(site.turn) && !el.closest('nav, aside, a[href^="/project/"], [aria-hidden="true"]'));
  }
  function key(el) {
    if (gpt) return el.getAttribute('data-turn-key');
    const key = el.closest('[data-turn-key]')?.dataset.turnKey;
    if (key) return key;
    const parent = el.closest('[data-message-id], [data-turn-id], [data-test-message-id]');
    const role = el.matches('user-query, [data-test-id="user-query"], .font-user-message, [data-testid="human-message"], [data-testid="user-message"]') ? 'user' : 'reply';
    const id = parent?.dataset.messageId || parent?.dataset.turnId || parent?.dataset.testMessageId;
    const stable = id || el.closest('share-turn-viewer[id], .conversation-container[id]')?.id ||
      (el.matches('section[data-test-id]') && el.closest('div[id]')?.id);
    return stable ? role + '-' + stable : null;
  }
  function text(el) {
    if (gpt) return el.innerText || '';
    const body = site.id === 'gemini' ? el.querySelector('[data-test-id="user-prompt-content"], .query-text, .model-response-text') || el : el;
    if (site.id === 'gemini') {
      const parts = [...body.querySelectorAll('message-content')];
      if (parts.length) return parts.map(p => p.innerText.trim()).join('\n');
    }
    let value = body.innerText || '';
    for (const control of body.querySelectorAll('.sr-only, .cdk-visually-hidden, [data-testid="message-actions"], [data-test-id="chat-response-action-bar"], [data-test-id="user-turn-actions"]')) {
      const label = control.innerText?.trim();
      if (label) value = value.replace(label, '');
    }
    return value.trim();
  }
  return { ...site, gpt, storage, chatId, active, elements, key, text };
})();

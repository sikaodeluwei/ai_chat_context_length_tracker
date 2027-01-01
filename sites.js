// Isolate the page-specific selectors and storage keys. Do not use internal APIs.
const Site = (() => {
  const sites = {
    'chatgpt.com': {
      id: 'chatgpt', name: 'ChatGPT', reference: 'o200k_base',
      plans: { free: 'Free', plus: 'Go / Plus', pro: 'Pro' }, plan: 'plus',
      route: /\/c\/([\w-]+)/,
      turn: '[data-turn-key], [data-message-author-role="user"], [data-message-author-role="assistant"]',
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

  // innerText falls back to textContent for display:none, including hidden
  // branches. A display:contents wrapper can still have rendered children.
  const rendered = el => el.checkVisibility({ visibilityProperty: true }) || getComputedStyle(el).display === 'contents';
  function elements() {
    return [...document.querySelectorAll(site.turn)]
      .filter(el => !el.parentElement.closest(site.turn) &&
        !el.closest('nav, aside, a[href^="/project/"], [aria-hidden="true"], [hidden]') && rendered(el));
  }
  function key(el) {
    if (gpt) return el.dataset.turnKey || el.dataset.messageId || null;
    const key = el.closest('[data-turn-key]')?.dataset.turnKey;
    const parent = el.closest('[data-message-id], [data-turn-id], [data-test-message-id]');
    const role = el.matches('user-query, [data-test-id="user-query"], .font-user-message, [data-testid="human-message"], [data-testid="user-message"]') ? 'user' : 'reply';
    const id = parent?.dataset.messageId || parent?.dataset.turnId || parent?.dataset.testMessageId;
    // An arbitrary ancestor ID can belong to the app shell, shared by every turn.
    const stable = key || id || el.closest('share-turn-viewer[id], .conversation-container[id]')?.id;
    return stable ? role + '-' + stable : null;
  }
  // Gemini sometimes gives the screen reader its own copy of a prompt and
  // marks the visible lines aria-hidden. Keep the rendered copy exactly once.
  const ariaHidden = site.id === 'gemini' ? '[aria-hidden="true"]:not(.query-text-line)' : '[aria-hidden="true"]';
  const controls = ariaHidden + ', .sr-only, .cdk-visually-hidden, [hidden], button, [role="button"], [role="toolbar"], ' +
    '[data-testid="message-actions"], [data-test-id="chat-response-action-bar"], [data-test-id="user-turn-actions"]';

  // Skip control nodes by position. Replacing their labels in innerText can
  // delete real words in the reply. Leave layout and code whitespace to the
  // browser for every subtree that doesn't contain UI.
  function read(body, skip) {
    if (!body.querySelector(skip)) return body.innerText || '';
    const collapse = getComputedStyle(body).whiteSpaceCollapse === 'collapse';
    let value = '';
    for (const child of body.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        // Ignore markup indentation between blocks without flattening code.
        const data = collapse ? child.data.replace(/[\t\n\r ]+/g, ' ') : child.data;
        value += collapse && value.endsWith('\n') ? data.trimStart() : data;
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.matches(skip) && rendered(child)) {
        if (child.tagName === 'BR') {
          value += '\n';
          continue;
        }
        const block = /^(block|flex|grid|list-item|table)$/.test(getComputedStyle(child).display);
        const part = read(child, skip);
        if (block && value && !value.endsWith('\n')) value += '\n';
        value += part;
        if (block) value += '\n';
      }
    }
    return value;
  }

  function text(el, fileSelector) {
    const skip = fileSelector ? controls + ', ' + fileSelector : controls;
    const selector = gpt ? '[data-message-author-role="user"], [data-message-author-role="assistant"]'
      : site.id === 'gemini' ? '[data-test-id="user-prompt-content"], .query-text, .model-response-text, message-content' : null;
    const parts = selector && !el.matches(selector) ? [...el.querySelectorAll(selector)]
      .filter(p => !p.parentElement.closest(selector) && !p.closest(skip) && rendered(p)) : [];
    return (parts.length ? parts : [el]).map(p => read(p, skip).trim()).filter(Boolean).join('\n');
  }
  return { ...site, gpt, storage, chatId, active, elements, key, text };
})();

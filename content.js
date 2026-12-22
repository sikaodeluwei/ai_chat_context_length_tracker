// Context Meter for ChatGPT. Reads the page, stores only numbers, sends nothing.
(() => {
  const TEXT = {
    zh: { about: '约', least: '至少', count: '统计整个对话', recount: '重新统计', stuck: '无法滚动此对话，统计未完成', counting: '统计中…', cancel: '取消',
        handoff: '生成交接提示', auto: '自动', instant: '即时', thinking: '思考', guess: '（模式未知，按即时计算）',
        copied: '无法写入输入框，已复制到剪贴板', files: '不含文件、图片和隐藏内容' },
    en: { about: 'approx.', least: 'at least', count: 'Count whole chat', recount: 'Recount', stuck: 'Could not scroll this chat, count not finished', counting: 'Counting…', cancel: 'Cancel',
        handoff: 'Handoff prompt', auto: 'Auto', instant: 'Instant', thinking: 'Thinking', guess: '(mode unknown, using Instant)',
        copied: 'Could not fill the box, so it was copied', files: 'Files, images and hidden content not counted' },
  };
  const PROMPTS = {
    zh: '请为新对话写一份交接摘要，让另一个助手无需看到本对话也能继续。包括：目标、已做的决定及原因、当前进度、重要的事实/文件/代码、我的偏好、待解决的问题和下一步。简洁但不要遗漏细节，使用我们一直在用的语言，放在一个代码块里方便复制。',
    en: 'Write a handoff summary for a new chat, so another assistant can continue without seeing this one. Include: the goal, decisions made and why, current progress, important facts/files/code, my preferences, open questions and next steps. Be concise but keep the details that matter, use the language we have been using, and put it in one code block so I can copy it.',
  };
  let T, HANDOFF; // set by applyLanguage()

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const estimate = (text) => {
    const cjk = (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
    return Math.ceil(cjk + (text.length - cjk) / 4);
  };
  const chatId = () =>
    (location.pathname.match(/\/c\/([\w-]+)/) || [])[1] || (location.pathname === '/' ? null : location.pathname);

  let settings = { plan: 'plus', mode: 'auto', lang: 'auto' };
  let chats = {}; // chat id -> { turns: {key: tokens}, full, last, used }
  let id = chatId();
  let rec = { turns: {}, full: false, last: null };
  let stale = new Set(); // turns of the previous chat still on screen after a switch
  let checked = false; // saved record compared with the page yet?
  let since = Date.now();
  let scanning = null;
  let problem = null; // why the last count failed

  const save = () => {
    if (!id || !Object.keys(rec.turns).length) return;
    rec.used = Date.now();
    chats[id] = rec;
    const ids = Object.keys(chats);
    if (ids.length > 200) delete chats[ids.sort((a, b) => chats[a].used - chats[b].used)[0]];
    chrome.storage.local.set({ chats });
  };

  const turnsOnPage = () =>
    [...document.querySelectorAll('[data-turn-key]')]
      .map((el) => ({ el, key: el.getAttribute('data-turn-key'), text: el.innerText || '' }))
      .filter((t) => t.text && !stale.has(t.key));

  const switchIfNeeded = () => {
    const now = chatId();
    if (now === id) return;
    // A brand-new chat gets its id after the first message: keep what we have.
    const wasNew = id === null;
    stale = wasNew ? new Set() : new Set([...stale, ...Object.keys(rec.turns)]);
    const carried = wasNew ? rec : null;
    id = now;
    if (id && chats[id]) Object.keys(chats[id].turns).forEach((k) => stale.delete(k));
    rec = (id && chats[id]) || carried || { turns: {}, full: false, last: null };
    checked = !(id && chats[id]);
    since = Date.now();
    scanning = null;
    problem = null;
  };

  const collect = () => {
    switchIfNeeded();
    const turns = turnsOnPage();
    if (!turns.length) return;
    if (!checked) {
      if (Date.now() - since < 2000) return; // let the page finish loading
      const known = turns.filter((t) => t.key in rec.turns).length;
      if (!known) rec = { turns: {}, full: false, last: null }; // nothing matches: start over
      else if (known < turns.length && !turns.some((t) => t.key === rec.last)) rec.full = false; // gap
      checked = true;
    }
    let changed = false;
    turns.forEach((t) => {
      const n = estimate(t.text);
      if (!(t.key in rec.turns) || n > rec.turns[t.key]) {
        // A new turn at the bottom becomes the last one.
        if (!(t.key in rec.turns) && t === turns[turns.length - 1] && !scanning) rec.last = t.key;
        rec.turns[t.key] = n;
        changed = true;
      }
    });
    if (changed) save();
  };

  // ---- Count whole chat: scroll to the top, then back down ----
  // Jump at once, even if the page asks for smooth scrolling.
  const jump = (box, top) => box.scrollBy({ top, behavior: 'instant' });

  // Elements around the messages that have more content than they show.
  const scrollCandidates = () => {
    const found = new Set();
    turnsOnPage().forEach(({ el }) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (p.scrollHeight > p.clientHeight + 5) found.add(p);
      }
    });
    return [...found].sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
  };

  // Try each one and keep the first that really moves.
  const moves = (box) => {
    const start = box.scrollTop;
    for (const step of [-100, 100]) {
      jump(box, step);
      if (box.scrollTop !== start) {
        jump(box, start - box.scrollTop);
        return true;
      }
    }
    return false;
  };

  const sweep = async (box, direction, job) => {
    let still = 0;
    while (still < 5 && !job.cancelled && scanning === job) {
      const before = box.scrollTop;
      jump(box, direction * Math.max(200, box.clientHeight * 0.6));
      await sleep(box.scrollTop === before ? 600 : 350); // wait longer at an edge, more may load
      collect();
      still = box.scrollTop === before ? still + 1 : 0;
    }
  };

  const countAll = async () => {
    if (scanning || !turnsOnPage().length) return;
    problem = null;
    const candidates = scrollCandidates();
    const box = candidates.find(moves);
    if (!box && candidates.length) {
      // There is more to see but nothing scrolls: never call this a full count.
      rec.full = false;
      problem = 'stuck';
      save();
      render();
      return;
    }
    const job = (scanning = { cancelled: false });
    rec = { turns: {}, full: false, last: null }; // fresh count drops edited or deleted replies
    checked = true;
    if (!box) {
      collect();
      rec.full = true;
      scanning = null;
      save();
      render();
      return;
    }
    const stop = () => (job.cancelled = true);
    box.addEventListener('wheel', stop, { passive: true });
    box.addEventListener('touchstart', stop, { passive: true });
    await sweep(box, -1, job);
    await sweep(box, 1, job);
    box.removeEventListener('wheel', stop);
    box.removeEventListener('touchstart', stop);
    if (scanning !== job) return; // the chat was switched
    if (!job.cancelled) {
      rec.full = true;
      const turns = turnsOnPage();
      if (turns.length) rec.last = turns[turns.length - 1].key;
      save();
    }
    scanning = null;
    render();
  };

  // ---- Mode (Instant or Thinking) ----
  const detectMode = () => {
    const buttons = document.querySelectorAll(
      '[data-testid*="model"], #page-header button, main header button, form button[aria-haspopup]');
    for (const b of buttons) {
      if (b.closest('nav, aside')) continue;
      const label = (b.innerText || '').trim();
      if (/instant|即时|即時/i.test(label)) return 'instant';
      if (/thinking|reasoning|思考|\d(\.\d)?\b.*(medium|high|pro|中|高)/i.test(label)) return 'thinking';
    }
    return null;
  };

  // ---- Handoff prompt: fill the message box; you press send ----
  // The message box: never an editor inside a message (such as a writing block).
  const composer = () =>
    [...document.querySelectorAll('#prompt-textarea, [contenteditable="true"], textarea')]
      .filter((el) => !el.closest('[data-turn-key]') && el.getBoundingClientRect().width > 0)
      .pop();

  const handoff = async () => {
    const input = composer();
    if (input) {
      input.focus();
      if (input.tagName !== 'TEXTAREA') {
        const sel = getSelection();
        sel.selectAllChildren(input);
        sel.collapseToEnd(); // add after anything already typed
      }
      if (document.execCommand && document.execCommand('insertText', false, HANDOFF)) return;
    }
    await navigator.clipboard.writeText(HANDOFF);
    note.textContent = T.copied;
  };

  // ---- The bar ----
  const make = (tag, css, text) => {
    const el = document.createElement(tag);
    el.style.cssText = css || '';
    if (text) el.textContent = text;
    return el;
  };
  const control = 'font:12px sans-serif;color:#000;background:#fff;border:1px solid #999;border-radius:6px;padding:2px 6px;cursor:pointer;';
  const bar = make('div', 'position:fixed;z-index:2147483647;background:#222;color:#fff;font:12px sans-serif;' +
    'border-radius:8px;padding:6px 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:620px;');
  const track = make('div', 'width:90px;height:6px;background:#555;border-radius:3px;overflow:hidden;');
  const fill = make('div', 'height:100%;width:0;');
  track.append(fill);
  const label = make('span', 'font-weight:bold;');
  const note = make('span', 'color:#bbb;');
  const countBtn = make('button', control);
  const handBtn = make('button', control);
  const langSel = make('select', control);
  const planSel = make('select', control);
  const modeSel = make('select', control);
  [['free', 'Free'], ['plus', 'Go / Plus'], ['pro', 'Pro']].forEach(([v, t]) => {
    const o = make('option', '', t); o.value = v; planSel.append(o);
  });
  ['auto', 'instant', 'thinking'].forEach((v) => {
    const o = make('option'); o.value = v; modeSel.append(o);
  });
  [['auto', ''], ['zh', '中文'], ['en', 'English']].forEach(([v, t]) => {
    const o = make('option', '', t); o.value = v; langSel.append(o);
  });
  bar.append(track, label, countBtn, handBtn, planSel, modeSel, langSel, note);

  // "Auto" follows the browser's language.
  const applyLanguage = () => {
    const lang = settings.lang === 'auto' ? (/^zh/i.test(navigator.language) ? 'zh' : 'en') : settings.lang;
    T = TEXT[lang];
    HANDOFF = PROMPTS[lang];
    [...modeSel.options].forEach((o) => (o.textContent = T[o.value]));
    langSel.options[0].textContent = '中/EN ' + T.auto;
    handBtn.textContent = T.handoff;
    bar.title = T.files;
  };

  const changeSettings = () => {
    settings = { plan: planSel.value, mode: modeSel.value, lang: langSel.value };
    chrome.storage.local.set({ settings });
    applyLanguage();
    render();
  };
  planSel.addEventListener('change', changeSettings);
  modeSel.addEventListener('change', changeSettings);
  langSel.addEventListener('change', changeSettings);
  countBtn.addEventListener('click', () => {
    if (scanning) scanning.cancelled = true;
    else countAll();
    render();
  });
  handBtn.addEventListener('click', handoff);

  const render = () => {
    const found = settings.mode === 'auto' ? detectMode() : settings.mode;
    const limit = LIMITS[settings.plan][found || 'instant'];
    const total = Object.values(rec.turns).reduce((a, b) => a + b, 0);
    const percent = Math.round((total / limit) * 100);
    const colour = percent >= DANGER_AT ? '#ef4444' : percent >= WARN_AT ? '#eab308' : '#22c55e';
    fill.style.width = Math.min(percent, 100) + '%';
    fill.style.background = colour;
    label.style.color = percent >= WARN_AT ? colour : '#fff';
    label.textContent = (rec.full ? T.about : T.least) + ' ' + percent + '%';
    countBtn.textContent = scanning ? T.counting + ' ' + T.cancel : rec.full ? T.recount : T.count;
    countBtn.style.display = scanning || total ? '' : 'none';
    handBtn.style.display = percent >= WARN_AT ? '' : 'none';
    note.textContent = problem ? T[problem] : found ? '' : T.guess;
    // Sit just above the message box; fall back to the bottom-right corner.
    const input = composer();
    const r = input && (input.closest('form') || input).getBoundingClientRect();
    if (r && r.width && r.top > 80 && r.top <= window.innerHeight) {
      Object.assign(bar.style, { left: Math.max(8, Math.min(r.left, window.innerWidth - 320)) + 'px', right: 'auto', bottom: window.innerHeight - r.top + 8 + 'px' });
    } else {
      Object.assign(bar.style, { left: 'auto', right: '12px', bottom: '90px' });
    }
    if (!bar.isConnected) document.body.append(bar); // the page may redraw and drop it
  };

  chrome.storage.local.get(['settings', 'chats'], (saved) => {
    settings = { ...settings, ...saved.settings };
    chats = saved.chats || {};
    if (id && chats[id]) rec = chats[id];
    else checked = true;
    planSel.value = settings.plan;
    modeSel.value = settings.mode;
    langSel.value = settings.lang;
    applyLanguage();
    document.body.append(bar);
    const tick = () => {
      try {
        collect();
        render();
      } catch (e) {
        note.textContent = 'Error: ' + e.message; // show problems instead of failing silently
      }
    };
    tick();
    setInterval(tick, 1000);
  });
})();

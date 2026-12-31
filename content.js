// Context Meter. No message text leaves the page or goes into storage.
(() => {
  const TEXT = {
    zh: { text: '文字约', partial: '仅部分', mixed: '有文件或应用操作', unknown: '总用量未知', variable: '上限未知', choose: '选择窗口', view: '仅统计已加载的消息', missing: '未识别到消息',
        count: '统计整个对话', recount: '重新统计', stuck: '无法滚动此对话，统计未完成', counting: '统计中…', cancel: '取消',
        handoff: '生成交接提示', auto: '自动', instant: '即时', thinking: '思考', guess: '（模式未知，按即时计算）',
        copied: '无法写入输入框，已复制到剪贴板', files: '百分比仅计已显示的文字', details: '明细', hide: '收起',
        visible: '已统计文字', window: '参考窗口', uploads: '文件', plain: '纯文本', knownSize: '已知大小',
        whole: '已知大小的纯文本若全部读入，按本对话估算', images: '图片', pixels: '已知尺寸', scenarios: '按图片尺寸估算（低 / 高精度）',
        tools: '工具活动标记', hidden: '无法测量隐藏内容和工具返回的数据。',
        scenario: '文字加上述估算值', caution: '仅供参考，实际用量可能超出此范围。', uploadWarn: '若读入这些内容，建议提前交接',
        record: '标记已达对话上限', undo: '撤销标记', only: '仅在 ChatGPT 提示本对话已达长度上限时标记。',
        scan: '请先统计整个对话并确认模式。', past: '相似的已满对话', none: '暂无可对比的已满对话。',
        earlier: '根据以往对话，建议提前交接', textSignal: '文字量', toolSignal: '工具活动', reference: '历史记录仅供参考。' },
    en: { text: 'Text ≈', partial: 'partial', mixed: 'Files or apps', unknown: 'Total usage unknown', variable: 'Window size varies', choose: 'Window size', view: 'Loaded messages only', missing: 'No messages detected',
        count: 'Count whole chat', recount: 'Recount', stuck: 'Could not scroll this chat, count not finished', counting: 'Counting…', cancel: 'Cancel',
        handoff: 'Handoff prompt', auto: 'Auto', instant: 'Instant', thinking: 'Thinking', guess: '(mode unknown, using Instant)',
        copied: 'Could not fill the box, so it was copied', files: 'Percentages count visible text only', details: 'Details', hide: 'Hide',
        visible: 'Counted text', window: 'Reference window', uploads: 'Files', plain: 'Plain text', knownSize: 'Known sizes',
        whole: 'Text files with known sizes, if read in full', images: 'Images', pixels: 'Dimensions known', scenarios: 'Image examples (low / high detail)',
        tools: 'Tool indicators', hidden: 'Hidden instructions and data returned by apps cannot be measured.',
        scenario: 'Text plus these estimates', caution: 'Actual usage can fall outside this estimate.', uploadWarn: 'Consider handoff if these uploads were included',
        record: 'Mark chat as full', undo: 'Undo full mark', only: 'Only mark a chat if ChatGPT reported its length limit.',
        scan: 'Count the whole chat and confirm the mode first.', past: 'Similar full chats', none: 'No comparable full chats recorded.',
        earlier: 'Consider handoff based on previous chats', textSignal: 'text', toolSignal: 'tool activity', reference: 'Past results are only a guide.' },
  };
  const PROMPTS = {
    zh: '请为新对话写一份交接摘要，让另一个助手无需看到本对话也能继续。包括：目标、已做的决定及原因、当前进度、重要的事实/文件/代码、我的偏好、待解决的问题和下一步。简洁但不要遗漏细节，使用我们一直在用的语言，放在一个代码块里方便复制。',
    en: 'Write a handoff summary for a new chat, so another assistant can continue without seeing this one. Include: the goal, decisions made and why, current progress, important facts/files/code, my preferences, open questions and next steps. Be concise but keep the details that matter, use the language we have been using, and put it in one code block so I can copy it.',
  };
  let T, HANDOFF; // set by applyLanguage()

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chatId = Site.chatId;
  const storage = Site.storage;

  const claude = Site.id === 'claude';
  let settings = { plan: Site.plan, mode: claude ? '4.7+' : 'auto', lang: 'auto' };
  let chats = {};
  let observations = {};
  const fresh = (mixed) => ({ version: 1, turns: {}, full: false, last: null, mixed });
  let id = chatId();
  let rec = fresh();
  let stale = new Set(); // turns of the previous chat still on screen after a switch
  let checked = false; // saved record compared with the page yet?
  let since = Date.now();
  let scanning = null;
  let problem = null; // why the last count failed
  let slots = 0;
  let copiedUntil = 0;

  const save = () => {
    if (!id || (!Object.keys(rec.turns).length && rec.mixed == null)) return;
    rec.used = Date.now();
    chats[id] = rec;
    const ids = Object.keys(chats);
    if (ids.length > 200) delete chats[ids.sort((a, b) => chats[a].used - chats[b].used)[0]];
    chrome.storage.local.set({ [storage('chats')]: chats });
  };

  // Without persistent message IDs the loaded list is a snapshot. Rebuild it
  // instead of adding positions across scrolls, which would double-count turns.
  const turnsOnPage = () => {
    const elements = Site.elements();
    slots = Site.id === 'gemini' ? elements.length : 0;
    const turns = elements.map(el => ({ el, key: Site.key(el), reading: Meter.measure(el) }))
      .filter(t => t.reading && !stale.has(t.key));
    const unique = new Set(turns.map(t => t.key));
    if (unique.has(null) || unique.size !== turns.length) {
      turns.forEach((t, i) => { t.key = 'view-' + i; t.snapshot = true; });
    }
    return turns;
  };

  const switchIfNeeded = () => {
    const now = chatId();
    if (now === id) return;
    // A brand-new chat gets its id after the first message: keep what we have.
    const wasNew = id === null;
    stale = wasNew ? new Set() : new Set([...stale, ...Object.keys(rec.turns)]);
    const carried = wasNew ? rec : null;
    id = now;
    if (id && chats[id]) Object.keys(chats[id].turns).forEach((k) => stale.delete(k));
    rec = (id && chats[id]) || carried || fresh();
    checked = !(id && chats[id]);
    since = Date.now();
    slots = 0;
    scanning = null;
    problem = null;
    copiedUntil = 0;
    panel.hidden = true;
  };

  const collect = () => {
    switchIfNeeded();
    const turns = turnsOnPage();
    if (!turns.length) {
      if (rec.snapshot) rec = fresh(rec.mixed);
      return;
    }
    if (turns[0].snapshot) {
      const next = Object.fromEntries(turns.map(t => [t.key, t.reading]));
      const previous = rec.turns;
      if (JSON.stringify(previous) !== JSON.stringify(next) || !rec.snapshot) {
        rec = { ...fresh(rec.mixed), turns: next, snapshot: true };
        save();
      }
      checked = true;
      return;
    }
    if (rec.snapshot) rec = fresh(rec.mixed);
    if (!checked) {
      if (Date.now() - since < 2000) return; // let the page finish loading
      const known = turns.filter((t) => t.key in rec.turns).length;
      if (!known) rec = fresh(rec.mixed);
      else if (known < turns.length && !turns.some((t) => t.key === rec.last)) rec.full = false; // gap
      checked = true;
    }
    let changed = false;
    turns.forEach((t) => {
      if (JSON.stringify(t.reading) !== JSON.stringify(rec.turns[t.key])) {
        // A new turn at the bottom becomes the last one.
        if (!(t.key in rec.turns) && t === turns[turns.length - 1] && !scanning) rec.last = t.key;
        rec.turns[t.key] = t.reading;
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
    switchIfNeeded();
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
    rec = fresh(rec.mixed);
    checked = true;
    if (!box) {
      collect();
      rec.full = !rec.snapshot && Object.keys(rec.turns).length >= slots;
      rec.last = turnsOnPage().at(-1)?.key;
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
      const turns = turnsOnPage();
      rec.full = !rec.snapshot && Object.keys(rec.turns).length >= slots;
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
      const label = [b.innerText, b.getAttribute('aria-label')].join(' ').trim();
      if (/instant|即时|即時/i.test(label)) return 'instant';
      if (/thinking|reasoning|思考|\d(\.\d)?\b.*(medium|high|pro|中|高)/i.test(label)) return 'thinking';
    }
    return null;
  };

  // ---- Handoff prompt: fill the message box; you press send ----
  // The message box: never an editor inside a message (such as a writing block).
  const composer = () =>
    [...document.querySelectorAll(Site.composer)]
      .filter((el) => !el.closest(Site.turn + ', nav, aside') && el.getBoundingClientRect().width > 0)
      .pop();

  const handoff = async () => {
    const input = composer();
    if (input) {
      input.focus();
      const textarea = input.tagName === 'TEXTAREA';
      const draft = textarea ? input.value : input.innerText;
      if (textarea) {
        input.setSelectionRange(draft.length, draft.length);
      } else {
        const sel = getSelection();
        sel.selectAllChildren(input);
        sel.collapseToEnd(); // add after anything already typed
      }
      const prompt = draft.trim() ? '\n\n' + HANDOFF : HANDOFF;
      if (document.execCommand && document.execCommand('insertText', false, prompt)) return;
    }
    await navigator.clipboard.writeText(HANDOFF);
    copiedUntil = Date.now() + 3000;
    render();
  };

  // ---- The bar ----
  const make = (tag, css, text) => {
    const el = document.createElement(tag);
    el.style.cssText = css || '';
    if (text) el.textContent = text;
    return el;
  };
  const control = 'font:12px sans-serif;color:#000;background:#fff;border:1px solid #999;border-radius:6px;padding:2px 6px;cursor:pointer;';
  const row = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;';
  const bar = make('div', 'position:fixed;z-index:2147483647;background:#202124;color:#fff;font:12px/1.5 sans-serif;' +
    'border-radius:9px;padding:7px 10px;width:max-content;max-width:min(800px, 100vw - 16px);box-sizing:border-box;');
  const toolbar = make('div', row);
  const detailsBtn = make('button', control);
  const panel = make('div', 'margin-top:7px;padding-top:6px;border-top:1px solid #52555a;max-height:40vh;overflow:auto;');
  panel.hidden = true;
  const breakdown = make('div', 'white-space:pre-line;color:#e4e7eb;font-variant-numeric:tabular-nums;line-height:1.65;');
  const recordBtn = make('button', control);
  const guidance = make('span', 'color:#c7cbd1;');
  const actions = make('div', row + 'margin-top:6px;');
  actions.append(recordBtn, guidance);
  panel.append(breakdown, actions);
  const track = make('div', 'width:64px;height:6px;background:#555;border-radius:3px;overflow:hidden;');
  const fill = make('div', 'height:100%;width:0;');
  track.append(fill);
  const label = make('span', 'font-weight:bold;');
  const note = make('span', 'color:#bbb;');
  const countBtn = make('button', control);
  const handBtn = make('button', control);
  const mixedLabel = make('label', 'display:flex;align-items:center;gap:4px;cursor:pointer;');
  const mixedBox = make('input', 'margin:0;accent-color:#eab308;');
  mixedBox.type = 'checkbox';
  const mixedText = make('span');
  mixedLabel.append(mixedBox, mixedText);
  const langSel = make('select', control);
  const planSel = make('select', control);
  const modeSel = make('select', control);
  Object.keys(Site.plans || Site.windows).forEach((v) => {
    const o = make('option', '', Site.plans?.[v] || v); o.value = v; planSel.append(o);
  });
  const modes = claude ? ['4.7+', '4.6'] : ['auto', 'instant', 'thinking'];
  modes.forEach((v) => {
    const o = make('option'); o.value = v; modeSel.append(o);
  });
  [['auto', ''], ['zh', '中文'], ['en', 'English']].forEach(([v, t]) => {
    const o = make('option', '', t); o.value = v; langSel.append(o);
  });
  const options = make('div', row);
  options.append(planSel);
  if (Site.gpt || claude) options.append(modeSel);
  options.append(langSel);
  toolbar.append(track, label, countBtn, handBtn, mixedLabel, options, detailsBtn, note);
  bar.append(toolbar, panel);

  // "Auto" follows the browser's language.
  const applyLanguage = () => {
    const lang = settings.lang === 'auto' ? (/^zh/i.test(navigator.language) ? 'zh' : 'en') : settings.lang;
    T = TEXT[lang];
    HANDOFF = PROMPTS[lang];
    [...modeSel.options].forEach((o) => (o.textContent = claude ? 'Claude ' + o.value : T[o.value]));
    langSel.options[0].textContent = '中/EN ' + T.auto;
    handBtn.textContent = T.handoff;
    if (Site.id === 'claude') planSel.options[0].textContent = T.choose;
    planSel.setAttribute('aria-label', Site.name + ' · ' + T.window);
    mixedText.textContent = T.mixed;
    bar.title = T.files;
  };

  const changeSettings = () => {
    settings = { plan: planSel.value, mode: modeSel.value, lang: langSel.value };
    chrome.storage.local.set({ [storage('settings')]: settings });
    applyLanguage();
    render();
  };
  planSel.addEventListener('change', changeSettings);
  modeSel.addEventListener('change', changeSettings);
  langSel.addEventListener('change', changeSettings);
  mixedBox.addEventListener('change', () => {
    switchIfNeeded();
    rec.mixed = mixedBox.checked;
    save();
    render();
  });
  countBtn.addEventListener('click', () => {
    if (scanning) scanning.cancelled = true;
    else countAll();
    render();
  });
  handBtn.addEventListener('click', handoff);

  const state = () => {
    const found = Site.gpt ? (settings.mode === 'auto' ? detectMode() : settings.mode) : claude ? settings.mode : Site.id;
    const limit = Site.gpt ? LIMITS[settings.plan][found || 'instant'] : Site.windows[settings.plan];
    const sum = Meter.summarize(rec.turns, found);
    const mixed = rec.mixed ?? !!(sum.files || sum.images || sum.tools);
    const past = Meter.comparison(sum, mixed, settings.plan, found, observations, id);
    const seen = Object.keys(rec.turns).length;
    const gaps = seen < slots;
    const canMark = id && rec.full && !gaps && !rec.snapshot && !scanning && checked && sum.tokens > 0 && !!found;
    return { found, limit, sum, mixed, past, canMark, gaps, seen };
  };

  detailsBtn.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    render();
  });
  recordBtn.addEventListener('click', () => {
    if (!id || chatId() !== id) return;
    if (observations[id]) delete observations[id];
    else {
      const { canMark, past, sum } = state();
      if (!canMark) return;
      observations[id] = { group: past.group, tokens: sum.tokens, tools: sum.tools };
      const ids = Object.keys(observations);
      if (ids.length > 200) delete observations[ids[0]];
    }
    chrome.storage.local.set({ [storage('observations')]: observations });
    render();
  });

  const number = (n) => n.toLocaleString();
  const range = (values) => {
    const min = Math.min(...values), max = Math.max(...values);
    return min === max ? number(min) : number(min) + '–' + number(max);
  };
  const showDetails = ({ sum, limit, past, canMark }) => {
    const lines = [
      T.visible + ' ' + number(sum.tokens) + ' tokens (' + Site.reference + ')' + (limit ? '   ·   ' + T.window + ' ' + number(limit) : ''),
    ];
    if (sum.files) {
      const size = sum.sized ? '   ·   ' + T.knownSize + ' ' + sum.sized + '/' + sum.files + ' ≈ ' + number(sum.fileBytes) + ' B' : '';
      lines.push(T.uploads + ' ' + sum.files + '   ·   ' + T.plain + ' ' + (sum.plain || 0) + size);
      if (sum.fileTokens) lines.push(T.whole + ' ≈ ' + number(sum.fileTokens) + ' tokens');
    }
    if (sum.images) {
      lines.push(T.images + ' ' + sum.images + '   ·   ' + T.pixels + ' ' + (sum.measured || 0) + '/' + sum.images);
      if (sum.measured) lines.push(T.scenarios + ' ≈ ' + number(sum.low) + ' / ' + number(sum.high) + ' tokens');
    }
    if (sum.tools) lines.push(T.tools + ' ' + number(sum.tools));
    if (sum.scenario) lines.push(T.scenario + ' ≈ ' + range(sum.scenario) + ' tokens   ·   ' + T.caution);
    lines.push(T.hidden);
    if (past.texts.length) {
      lines.push(T.past + ' ' + past.texts.length + '   ·   ' + range(past.texts) + ' tokens' +
        (past.tools.length ? '   ·   ' + T.tools + ' ' + range(past.tools) : '') + '   ·   ' + T.reference);
    } else lines.push(T.none);
    const content = lines.join('\n');
    if (breakdown.textContent !== content) breakdown.textContent = content;
    const marked = id && observations[id];
    recordBtn.textContent = marked ? T.undo : T.record;
    recordBtn.disabled = !marked && !canMark;
    recordBtn.style.opacity = recordBtn.disabled ? '.55' : '1';
    guidance.textContent = marked ? '' : rec.snapshot ? T.view : canMark ? T.only.replace('ChatGPT', Site.name) : T.scan;
  };

  const render = () => {
    const current = state();
    const { found, limit, sum, mixed, past, gaps, seen } = current;
    const total = sum.tokens;
    const unknown = mixed || !limit || gaps;
    const percent = unknown ? null : Math.round((total / limit) * 100);
    const early = past.ratio * 100 >= WARN_AT;
    const uploadWarn = mixed && sum.scenario && found && limit && sum.scenario[1] >= limit * WARN_AT / 100;
    mixedBox.checked = mixed;
    track.style.display = unknown ? 'none' : '';
    const colour = percent >= DANGER_AT ? '#ef4444' : percent >= WARN_AT || early ? '#eab308' : '#22c55e';
    fill.style.width = Math.min(percent, 100) + '%';
    fill.style.background = colour;
    label.style.color = unknown ? '#facc15' : percent >= WARN_AT || early ? colour : '#fff';
    const value = unknown ? number(total) + ' tokens' : (total && !percent ? '<1' : percent) + '%';
    label.textContent = !seen && id ? T.missing : T.text + ' ' + value +
      (gaps ? ' · ' + T.view + ' ' + seen + '/' + slots : rec.snapshot ? ' · ' + T.view : rec.full || !total ? '' : ' · ' + T.partial);
    countBtn.textContent = scanning ? T.counting + ' ' + T.cancel : rec.full && !gaps ? T.recount : T.count;
    countBtn.style.display = scanning || (!rec.snapshot && Object.keys(rec.turns).length) ? '' : 'none';
    handBtn.style.display = unknown || early || percent >= WARN_AT ? '' : 'none';
    detailsBtn.textContent = panel.hidden ? T.details : T.hide;
    detailsBtn.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) showDetails(current);
    note.style.color = early || uploadWarn ? '#facc15' : '#c7cbd1';
    note.textContent = [Date.now() < copiedUntil && T.copied, problem && T[problem],
      mixed ? T.unknown : !limit ? T.variable : !found && T.guess,
      early ? T.earlier + ' (' + (past.byTools ? T.toolSignal : T.textSignal) + ')' : uploadWarn && T.uploadWarn]
      .filter(Boolean).join(' · ');
    note.style.display = note.textContent ? '' : 'none';
    // Sit just above the message box; fall back to the bottom-right corner.
    const input = composer();
    const r = input && (input.closest('form') || input).getBoundingClientRect();
    if (r && r.width && r.top > bar.offsetHeight + 16 && r.top <= window.innerHeight) {
      Object.assign(bar.style, { left: Math.max(8, Math.min(r.left, window.innerWidth - 808)) + 'px', right: 'auto', bottom: window.innerHeight - r.top + 8 + 'px' });
    } else {
      Object.assign(bar.style, { left: 'auto', right: '12px', bottom: '90px' });
    }
    if (!bar.isConnected) document.body.append(bar); // the page may redraw and drop it
  };

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[storage('observations')]) observations = changes[storage('observations')].newValue || {};
  });
  chrome.storage.local.get(['settings', 'chats', 'observations'].map(storage), (saved) => {
    settings = { ...settings, ...saved[storage('settings')] };
    chats = saved[storage('chats')] || {};
    observations = saved[storage('observations')] || {};
    // Old character estimates can't be combined with tokenizer counts.
    for (const [key, chat] of Object.entries(chats)) {
      if (chat.version !== 1 || chat.snapshot) chats[key] = { ...fresh(chat.mixed), used: chat.used };
    }
    if (id && chats[id]) rec = chats[id];
    else checked = true;
    planSel.value = settings.plan;
    modeSel.value = settings.mode;
    langSel.value = settings.lang;
    applyLanguage();
    document.body.append(bar);
    const tick = () => {
      try {
        bar.style.display = Site.active() ? '' : 'none';
        if (!Site.active()) return;
        collect();
        render();
      } catch (e) {
        note.style.display = '';
        note.textContent = 'Error: ' + e.message; // show problems instead of failing silently
      }
    };
    tick();
    setInterval(tick, 1000);
  });
})();

// Context Meter. No message text leaves the page or goes into storage.
(() => {
  const TEXT = {
    zh: { paid: '付费版 · 自动', family: '模型', lang: '语言', mini: '精简显示', expand: '展开', draft: '估算草稿', draftText: '草稿约', withDraft: '含草稿文字约', unavailable: '未识别到输入框', threshold: '交接提醒参考', local: '无法保存到本地，本次统计仍可用', guessClaude: '未识别模型，按 4.7+ 估算', select: '请选择套餐或窗口', active: '当前参考', noCopy: '无法写入或复制，请在明细中手动复制', text: '文字约', partial: '仅部分', mixed: '有文件或应用操作', unknown: '总用量未知', variable: '上限未知', choose: '选择窗口', view: '仅统计已加载的消息', missing: '未识别到消息',
        count: '统计整个对话', recount: '重新统计', stuck: '无法滚动此对话，统计未完成', counting: '统计中…', cancel: '取消',
        handoff: '生成交接提示', auto: '自动', instant: '即时', thinking: '思考', guess: '（模式未知，按即时计算）',
        copied: '无法写入输入框，已复制到剪贴板', files: '百分比仅计已显示的文字', details: '明细', hide: '收起',
        visible: '已统计文字', window: '参考窗口', uploads: '文件', plain: '纯文本', knownSize: '已知大小',
        whole: '按大小粗估整份文本文件', skipped: '未估算的文件', trySize: '按文件大小试算', size: '文件大小', unit: '单位', kind: '内容类型', prose: '文章', code: '代码', data: '结构化数据',
        standalone: '仅供试算，不计入对话。', compare: 'API 价格参考', chooseRate: '请选择具体模型', rateModel: '计价模型', inputRate: '输入', outputRate: '输出', perM: '美元 / 百万 token', effort: '推理强度',
        ifInput: '已统计文字作为一次输入', ifFiles: '已统计文字与可估算文本文件作为一次输入', unknownReasoning: '实际推理用量未知', reasonExample: '假设推理 token 数', reasonCost: '这部分输出费用约',
        basis: '仅比较标准 API 文本价格，未计缓存、图片和工具，不代表网页账单。', manualRate: '手动计价', autoRate: '识别到', longRate: '长输入费率', more: '试算文件和推理费用', images: '图片', pixels: '已知尺寸', scenarios: '按图片尺寸估算（低 / 高精度）',
        tools: '工具活动标记', hidden: '无法测量隐藏内容和工具返回的数据。',
        scenario: '文字加上述估算值', caution: '仅供参考，实际用量可能超出此范围。', uploadWarn: '若读入这些内容，建议提前交接',
        record: '标记已达对话上限', undo: '撤销标记', only: '仅在 ChatGPT 提示本对话已达长度上限时标记。',
        scan: '请先统计整个对话并确认模式。', past: '相似的已满对话', none: '暂无可对比的已满对话。',
        earlier: '根据以往对话，建议提前交接', textSignal: '文字量', toolSignal: '工具活动', reference: '历史记录仅供参考。' },
    en: { paid: 'Paid · Auto', family: 'Model', lang: 'Language', mini: 'Minimize', expand: 'Expand', draft: 'Estimate draft', draftText: 'Draft ≈', withDraft: 'Text with draft ≈', unavailable: 'No draft box detected', threshold: 'Handoff reminder at', local: 'Could not save locally. The current count is still available.', guessClaude: 'Model unknown, using 4.7+', select: 'Choose plan or window', active: 'Using', noCopy: 'Could not paste or copy. Copy the prompt from Details.', text: 'Text ≈', partial: 'partial', mixed: 'Files or apps', unknown: 'Total usage unknown', variable: 'Window size varies', choose: 'Window size', view: 'Loaded messages only', missing: 'No messages detected',
        count: 'Count whole chat', recount: 'Recount', stuck: 'Could not scroll this chat, count not finished', counting: 'Counting…', cancel: 'Cancel',
        handoff: 'Handoff prompt', auto: 'Auto', instant: 'Instant', thinking: 'Thinking', guess: '(mode unknown, using Instant)',
        copied: 'Could not fill the box, so it was copied', files: 'Percentages count visible text only', details: 'Details', hide: 'Hide',
        visible: 'Counted text', window: 'Reference window', uploads: 'Files', plain: 'Plain text', knownSize: 'Known sizes',
        whole: 'Rough estimate for text files read in full', skipped: 'Files without an estimate', trySize: 'Try a file size', size: 'File size', unit: 'Units', kind: 'Content type', prose: 'Prose', code: 'Code', data: 'Structured data',
        standalone: 'Separate preview. Excluded from the chat count.', compare: 'API reference', chooseRate: 'Choose an exact model', rateModel: 'Pricing model', inputRate: 'Input', outputRate: 'Output', perM: 'USD per 1M tokens', effort: 'Reasoning effort',
        ifInput: 'Counted text as one input', ifFiles: 'Counted text and estimated text files as one input', unknownReasoning: 'Actual reasoning usage unknown', reasonExample: 'Example reasoning tokens', reasonCost: 'Extra output cost ≈',
        basis: 'Standard API text comparison only. Excludes caching, images and tools. Web subscriptions are separate.', manualRate: 'Manual pricing', autoRate: 'Detected', longRate: 'Long input rates', more: 'File and reasoning calculator', images: 'Images', pixels: 'Dimensions known', scenarios: 'Image examples (low / high detail)',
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
  const { chats, observations } = HistoryStore;
  let unsaved = false;
  const failedSave = () => { unsaved = true; render(); };

  const claude = Site.id === 'claude';
  let settings = { plan: Site.plan, mode: 'auto', lang: 'auto', mini: false, draft: false };
  const fresh = (mixed) => ({ version: 2, turns: Object.create(null), full: false, last: null, mixed });
  // A new extraction algorithm and Claude key format require a fresh scan.
  const restore = (value) => value?.version === 2 && !value.snapshot ? value : fresh(value?.mixed);
  let id = chatId();
  let rec = fresh();
  let previousNodes = new WeakMap();
  let stale = new WeakMap();
  let checked = false; // saved record compared with the page yet?
  let since = Date.now();
  let scanning = null;
  let problem = null; // why the last count failed
  let slots = 0;
  let copiedUntil = 0;

  const save = () => {
    if (!id || scanning || (!Object.keys(rec.turns).length && rec.mixed == null)) return;
    // Unkeyed messages cannot be restored reliably. Only remember the user's override.
    if (rec.snapshot && rec.mixed == null && !chats[id]) return;
    HistoryStore.saveChat(id, rec.snapshot ? fresh(rec.mixed) : rec).catch(failedSave);
  };

  // Without persistent message IDs the loaded list is a snapshot. Rebuild it
  // instead of adding positions across scrolls, which would double-count turns.
  const turnsOnPage = () => {
    const elements = Site.elements();
    slots = Site.id === 'gemini' ? elements.length : 0;
    const turns = [];
    previousNodes = new WeakMap();
    for (const el of elements) {
      const key = Site.key(el);
      const reading = Meter.measure(el);
      if (!reading || (stale.get(el)?.key === key && stale.get(el).reading === reading)) continue;
      stale.delete(el);
      const turn = { el, key, reading };
      previousNodes.set(el, { key, reading });
      turns.push(turn);
    }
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
    stale = wasNew ? new WeakMap() : previousNodes;
    previousNodes = new WeakMap();
    const carried = wasNew ? rec : null;
    id = now;
    rec = id && chats[id] ? restore(chats[id]) : carried || fresh();
    checked = !Object.keys(rec.turns).length;
    since = Date.now();
    slots = 0;
    scanning = null;
    problem = null;
    copiedUntil = 0;
    panel.hidden = true;
    manual.hidden = true;
    calculator.open = false;
    priceSel.value = '';
    sizeInput.value = '';
    reasonInput.value = '1000';
    draftInput = null;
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
      if (t.reading !== rec.turns[t.key] && JSON.stringify(t.reading) !== JSON.stringify(rec.turns[t.key])) {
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
      await sleep(box.scrollTop === before ? 400 : 220); // wait longer at an edge, more may load
      if (!box.isConnected) { job.cancelled = true; problem = 'stuck'; }
      if (job.cancelled || scanning !== job) return;
      collect();
      render();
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
    const job = (scanning = { cancelled: false, original: rec });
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
    const start = box.scrollTop;
    const initialHeight = box.scrollHeight;
    const stop = () => (job.cancelled = true);
    box.addEventListener('wheel', stop, { passive: true });
    box.addEventListener('touchstart', stop, { passive: true });
    try {
      await sweep(box, -1, job);
      await sweep(box, 1, job);
    } catch {
      job.cancelled = true;
      problem = 'stuck';
    } finally {
      box.removeEventListener('wheel', stop);
      box.removeEventListener('touchstart', stop);
    }
    if (scanning !== job) return; // the chat was switched
    if (!job.cancelled) {
      const turns = turnsOnPage();
      rec.full = !!turns.length && !rec.snapshot && Object.keys(rec.turns).length >= slots;
      if (turns.length) rec.last = turns.at(-1).key;
      if (box.scrollHeight === initialHeight) jump(box, start - box.scrollTop);
    } else {
      rec = { ...job.original, mixed: rec.mixed };
    }
    scanning = null;
    save();
    render();
  };

  // ---- Handoff prompt: fill the message box; you press send ----
  // The message box: never an editor inside a message (such as a writing block).
  function composer() {
    const candidates = [...document.querySelectorAll(Site.composer)].filter(el =>
      !el.closest(Site.turn + ', nav, aside, dialog, [role="dialog"], [role="search"], [hidden], [aria-hidden="true"]') &&
      !el.matches(':disabled, [readonly], [role="searchbox"]') && el.getBoundingClientRect().width > 0);
    const known = candidates.find(el => el.matches('#prompt-textarea, [data-testid="chat-input"], .ProseMirror, .ql-editor, rich-textarea [contenteditable="true"]'));
    return known || (candidates.length === 1 ? candidates[0] : null);
  }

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
    try {
      await navigator.clipboard.writeText(HANDOFF);
      copiedUntil = Date.now() + 3000;
      setTimeout(render, 3100);
    } catch {
      problem = 'noCopy';
      manual.textContent = HANDOFF;
      manual.hidden = panel.hidden = false;
    }
    render();
  };

  // ---- The bar ----
  const make = (tag, css, text) => {
    const el = document.createElement(tag);
    if (tag === 'button') el.type = 'button';
    el.style.cssText = css || '';
    if (text) el.textContent = text;
    return el;
  };
  const control = 'font:500 12px/18px system-ui,sans-serif;color:#f1f5f9;color-scheme:dark;background:#253244;border:1px solid #455569;border-radius:7px;padding:3px 7px;cursor:pointer;';
  const row = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;';
  const bar = make('div', 'position:fixed;z-index:2147483647;background:#111b29;color:#fff;font:12px/1.5 system-ui,sans-serif;letter-spacing:normal;text-align:left;' +
    'border:1px solid #405063;box-shadow:0 3px 18px #02061730;border-radius:13px;padding:8px 10px;width:max-content;max-width:min(840px, 100vw - 20px);max-height:calc(100vh - 28px);overflow:auto;box-sizing:border-box;');
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Context Meter');
  const toolbar = make('div', row);
  const controls = make('div', row);
  const mini = make('button', control + 'font-weight:bold;min-width:26px;');
  const manual = make('div', 'white-space:pre-wrap;user-select:text;margin-top:6px;max-width:600px');
  manual.hidden = true;
  const detailsBtn = make('button', control);
  const panel = make('div', 'margin-top:7px;padding-top:6px;border-top:1px solid #52555a;max-height:40vh;overflow:auto;');
  panel.hidden = true;
  const breakdown = make('div', 'white-space:pre-line;color:#e4e7eb;font-variant-numeric:tabular-nums;line-height:1.65;');
  const recordBtn = make('button', control);
  const guidance = make('span', 'color:#c7cbd1;');
  const actions = make('div', row + 'margin-top:6px;');
  actions.append(recordBtn, guidance);
  const draftLine = make('span', 'font-variant-numeric:tabular-nums;color:#99f6e4;');
  const draftBtn = make('button', control);
  const draftRow = make('div', row + 'margin-top:8px;');
  draftRow.append(draftBtn, draftLine);
  const priceText = make('div', 'margin-top:5px;white-space:pre-line;font-variant-numeric:tabular-nums;color:#99f6e4;');
  const calculator = make('details', 'margin-top:8px;border-top:1px solid #455569;padding-top:6px;');
  const summary = make('summary', 'cursor:pointer;color:#dbeafe;');
  const priceRow = make('div', row + 'margin-top:8px;');
  const priceSel = make('select', control);
  priceSel.append(new Option('', ''), ...Pricing.models.map(model => new Option(model, model)));
  const sizeRow = make('div', row + 'margin-top:8px;');
  const sizeInput = make('input', control + 'width:92px;');
  sizeInput.type = 'number';
  sizeInput.min = '0';
  sizeInput.step = 'any';
  const units = make('select', control);
  for (const [name, scale] of Object.entries({ B: 1, KB: 1000, MB: 1000000, KiB: 1024, MiB: 1048576 })) {
    units.append(new Option(name, String(scale)));
  }
  units.value = '1000';
  const kindSel = make('select', control);
  for (const kind of ['prose', 'code', 'data']) kindSel.append(new Option('', kind));
  const reasonInput = make('input', control + 'width:98px;');
  reasonInput.type = 'number';
  reasonInput.min = '0';
  reasonInput.value = '1000';
  const reasonLabel = make('label', row);
  const reasonCaption = make('span');
  reasonLabel.append(reasonCaption, reasonInput);
  const modelLabel = make('label', row);
  const modelCaption = make('span');
  modelLabel.append(modelCaption, priceSel);
  const sizeLabel = make('label', row);
  const sizeCaption = make('span');
  sizeLabel.append(sizeCaption, sizeInput);
  const reasonResult = make('span', 'color:#99f6e4;');
  const sizeResult = make('span', 'color:#99f6e4;');
  const disclaimer = make('div', 'color:#c7cbd1;margin-top:5px;');
  priceRow.append(modelLabel, reasonLabel, reasonResult);
  sizeRow.append(sizeLabel, units, kindSel, sizeResult);
  calculator.append(summary, priceRow, sizeRow, disclaimer);
  panel.append(breakdown, priceText, draftRow, actions, calculator, manual);
  calculator.addEventListener('input', () => showPrice(state()));
  calculator.addEventListener('toggle', () => {
    if (calculator.open) {
      position();
      panel.scrollTop = panel.scrollHeight;
    }
  });
  const track = make('div', 'width:64px;height:6px;background:#555;border-radius:3px;overflow:hidden;');
  const fill = make('div', 'height:100%;width:0;');
  track.append(fill);
  const label = make('span', 'font-weight:bold;');
  const note = make('span', 'color:#bbb;');
  const countBtn = make('button', control);
  const handBtn = make('button', control + 'color:#073629;background:#99f6e4;border-color:#99f6e4;');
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
  const modes = claude ? ['auto', '4.7+', '4.6'] : ['auto', 'instant', 'thinking'];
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
  controls.append(mixedLabel, options, detailsBtn);
  toolbar.append(track, label, countBtn, handBtn, controls, mini, note);
  bar.append(toolbar, panel);

  // "Auto" follows the browser's language.
  const applyLanguage = () => {
    const lang = settings.lang === 'auto' ? (/^zh/i.test(navigator.language) ? 'zh' : 'en') : settings.lang;
    T = TEXT[lang];
    HANDOFF = PROMPTS[lang];
    [...modeSel.options].forEach((o) => (o.textContent = claude && o.value !== 'auto' ? 'Claude ' + o.value : T[o.value]));
    langSel.options[0].textContent = '中/EN ' + T.auto;
    handBtn.textContent = T.handoff;
    if (claude) {
      planSel.options[0].textContent = T.choose;
      planSel.options[1].textContent = T.paid;
    }
    if (Site.id === 'gemini') planSel.options[0].textContent = T.auto;
    bar.lang = lang;
    modeSel.setAttribute('aria-label', T.family);
    langSel.setAttribute('aria-label', T.lang);
    draftBtn.textContent = T.draft;
    summary.textContent = T.more;
    priceSel.options[0].textContent = T.auto;
    modelCaption.textContent = T.rateModel;
    reasonCaption.textContent = T.reasonExample;
    sizeCaption.textContent = T.trySize;
    sizeInput.placeholder = T.size;
    units.setAttribute('aria-label', T.unit);
    kindSel.setAttribute('aria-label', T.kind);
    for (const o of kindSel.options) o.textContent = T[o.value];
    disclaimer.textContent = T.standalone + ' ' + T.basis;
    planSel.setAttribute('aria-label', Site.name + ' · ' + T.window);
    mixedText.textContent = T.mixed;
    bar.title = T.files;
  };

  const changeSettings = () => {
    Object.assign(settings, { plan: planSel.value, mode: modeSel.value, lang: langSel.value });
    HistoryStore.configure(settings).catch(failedSave);
    applyLanguage();
    render();
  };
  mini.addEventListener('click', () => {
    settings.mini = !settings.mini;
    panel.hidden = true;
    draftInput = null;
    changeSettings();
  });
  let draftInput = null;
  let draftTimer;
  draftBtn.addEventListener('click', () => {
    settings.draft = !settings.draft;
    draftInput = null;
    changeSettings();
  });
  const showDraft = ({ found, sum, mixed, limit, gaps }) => {
    draftBtn.setAttribute('aria-pressed', String(settings.draft));
    draftBtn.style.background = settings.draft ? '#11675c' : '#253244';
    if (!settings.draft) { draftLine.textContent = ''; return; }
    // Opt-in preview only. Draft text and counts never enter chat history.
    const input = composer();
    if (!input) { draftLine.textContent = T.unavailable; return; }
    const value = input.tagName === 'TEXTAREA' ? input.value : input.innerText;
    if (!draftInput || draftInput.value !== value) {
      draftInput = { value, counts: Tokens[Site.id](value) };
    }
    const counts = draftInput.counts;
    const tokens = claude ? (found === '4.6' ? counts.claude46 : counts.tokens) : counts;
    const total = sum.tokens + tokens;
    const percent = limit && !mixed && !gaps ? ' (' + (100 * total / limit).toFixed(1) + '%)' : '';
    draftLine.textContent = T.draftText + ' ' + tokenLabel(tokens) + ' · ' + T.withDraft + ' ' + tokenLabel(total) + percent;
  };
  document.addEventListener('input', () => {
    if (panel.hidden || !settings.draft) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { if (!panel.hidden) showDraft(state()); }, 220);
  }, true);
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
    const { mode: found, limit, plan, labels } = detectReference(settings);
    const sum = Meter.summarize(rec.turns, found);
    const mixed = rec.mixed ?? !!(sum.files || sum.images || sum.tools);
    const past = Meter.comparison(sum, mixed, plan, found, observations, id);
    const seen = Object.keys(rec.turns).length;
    const gaps = seen < slots;
    const canMark = id && limit && rec.full && !gaps && !rec.snapshot && !scanning && checked && sum.tokens > 0 && !!found;
    return { found, limit, plan, labels, sum, mixed, past, canMark, gaps, seen };
  };

  detailsBtn.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (panel.hidden) draftInput = null;
    render();
  });
  recordBtn.addEventListener('click', () => {
    if (!id || chatId() !== id) return;
    const { canMark, past, sum } = state();
    if (!observations[id] && !canMark) return;
    const sample = observations[id] ? null : { group: past.group, tokens: sum.tokens, tools: sum.tools };
    HistoryStore.mark(id, sample).then(render).catch(failedSave);
  });

  const number = (n) => n.toLocaleString();
  const tokenLabel = n => number(n) + (n === 1 ? ' token' : ' tokens');
  const range = (values) => {
    const min = Math.min(...values), max = Math.max(...values);
    return min === max ? number(min) : number(min) + '–' + number(max);
  };
  // The comparison is one hypothetical, uncached request. Never add assumed
  // reasoning to the measured conversation or mark the example as actual spend.
  const dollars = value => value > 0 && value < 0.000001 ? '<$0.000001' : '$' + Number(value.toFixed(6));
  const moneyRange = (a, b) => dollars(a) === dollars(b) ? dollars(a) : dollars(a) + '–' + dollars(b);
  const showPrice = ({ sum, labels, found, mixed }) => {
    const detected = Pricing.detect(labels);
    const model = priceSel.value || detected.model;
    const effort = detected.effort && !priceSel.value ? ' · ' + T.effort + ' ' + detected.effort : '';
    const lines = [];
    reasonInput.disabled = !model;
    reasonResult.textContent = '';
    if (model) {
      const withFiles = mixed && sum.fileHigh > 0;
      const low = Pricing.quote(model, sum.tokens + (withFiles ? sum.fileLow : 0));
      const high = Pricing.quote(model, sum.tokens + (withFiles ? sum.fileHigh : 0));
      lines.push(T.compare + ' · ' + (priceSel.value ? T.manualRate : T.autoRate) + ' ' + model + effort +
        ' · ' + T.inputRate + ' ' + moneyRange(low.input, high.input) + ' / ' + T.outputRate + ' ' +
        moneyRange(low.output, high.output) + ' ' + T.perM + (high.long ? ' · ' + T.longRate : ''));
      lines.push((withFiles ? T.ifFiles : T.ifInput) + ' ≈ ' + moneyRange(low.cost, high.cost));
      const n = reasonInput.valueAsNumber;
      if (Number.isSafeInteger(n) && n >= 0) {
        reasonResult.textContent = T.reasonCost + ' ' + moneyRange(n * low.output / 1e6, n * high.output / 1e6);
      }
    } else {
      lines.push(T.compare + ' · ' + T.chooseRate + effort);
    }
    lines[lines.length - 1] += ' · ' + T.unknownReasoning;
    priceText.textContent = lines.join('\n');
    const bytes = Math.round(sizeInput.valueAsNumber * Number(units.value));
    const estimate = Meter.fileEstimate(bytes, kindSel.value, found);
    sizeResult.textContent = estimate ? '≈ ' + tokenLabel(estimate.tokens) + ' (' + range([estimate.low, estimate.high]) + ')' : '';
  };

  const showDetails = (current) => {
    const { sum, limit, past, canMark, found, plan } = current;
    showDraft(current);
    showPrice(current);
    const lines = [
      T.visible + ' ' + number(sum.tokens) + ' tokens (' + Site.reference + ')' + (limit ? '   ·   ' + T.window + ' ' + number(limit) : ''),
    ];
    if (Site.gpt || claude) {
      const family = claude ? 'Claude ' + (found || '4.7+') : T[found || 'instant'];
      lines.push(T.active + ' ' + family + (settings.mode === 'auto' ? ' · ' + T.auto : ''));
    } else if (settings.plan === 'auto' && limit) lines.push(T.active + ' ' + plan);
    if (sum.files) {
      const size = sum.sized ? '   ·   ' + T.knownSize + ' ' + sum.sized + '/' + sum.files + ' ≈ ' + number(sum.fileBytes) + ' B' : '';
      lines.push(T.uploads + ' ' + sum.files + '   ·   ' + T.plain + ' ' + (sum.plain || 0) + size);
      if (sum.estimatedFiles) lines.push(T.whole + ' ≈ ' + tokenLabel(sum.fileTokens) +
        ' (' + range([sum.fileLow, sum.fileHigh]) + ')');
      if (sum.unestimatedFiles) lines.push(T.skipped + ' ' + sum.unestimatedFiles + '/' + sum.files);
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
      lines.push(T.threshold + ' ' + number(Math.ceil(past.textBaseline * WARN_AT / 100)) + ' tokens' +
        (past.toolBaseline ? ' · ' + T.tools + ' ' + Math.ceil(past.toolBaseline * WARN_AT / 100) : ''));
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
    const small = settings.mini && !scanning;
    mini.textContent = small ? '+' : '−';
    mini.title = small ? T.expand : T.mini;
    mini.setAttribute('aria-label', mini.title);
    mini.style.display = scanning ? 'none' : '';
    controls.style.display = small ? 'none' : 'flex';
    mixedBox.checked = mixed;
    track.style.display = unknown ? 'none' : '';
    const colour = percent >= DANGER_AT ? '#ef4444' : percent >= WARN_AT || early ? '#eab308' : '#22c55e';
    fill.style.width = Math.min(percent, 100) + '%';
    fill.style.background = colour;
    label.style.color = unknown ? '#facc15' : percent >= WARN_AT || early ? colour : '#fff';
    const value = unknown ? tokenLabel(total) : (total && !percent ? '<1' : percent) + '%';
    label.textContent = !seen && id ? T.missing : T.text + ' ' + value +
      (gaps ? ' · ' + T.view + ' ' + seen + '/' + slots : rec.snapshot ? ' · ' + T.view : rec.full || !total ? '' : ' · ' + T.partial);
    countBtn.textContent = scanning ? T.counting + ' ' + T.cancel : rec.full && !gaps ? T.recount : T.count;
    countBtn.style.display = scanning || (!small && !rec.snapshot && seen) ? '' : 'none';
    handBtn.style.display = !small && (unknown || early || percent >= WARN_AT || !panel.hidden) ? '' : 'none';
    detailsBtn.textContent = panel.hidden ? T.details : T.hide;
    detailsBtn.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) showDetails(current);
    note.style.color = early || uploadWarn ? '#facc15' : '#c7cbd1';
    note.textContent = [Date.now() < copiedUntil && T.copied, problem && T[problem], unsaved && T.local,
      mixed ? T.unknown : !limit ? (['paid', 'auto'].includes(settings.plan) ? T.select : T.variable) : null,
      !found && (claude ? T.guessClaude : T.guess),
      early ? T.earlier + ' (' + (past.byTools ? T.toolSignal : T.textSignal) + ')' : uploadWarn && T.uploadWarn]
      .filter(Boolean).join(' · ');
    note.style.display = note.textContent ? '' : 'none';
    // Sit just above the message box; fall back to the bottom-right corner.
    position();
  };

  const position = () => {
    const input = composer();
    const r = input && (input.closest('form') || input).getBoundingClientRect();
    if (r && r.width && r.top > bar.offsetHeight + 16 && r.top <= window.innerHeight) {
      Object.assign(bar.style, { left: Math.max(8, Math.min(r.left, window.innerWidth - bar.offsetWidth - 10)) + 'px', right: 'auto', bottom: window.innerHeight - r.top + 8 + 'px' });
    } else {
      Object.assign(bar.style, { left: 'auto', right: '12px', bottom: Math.max(8, Math.min(90, window.innerHeight - bar.offsetHeight - 12)) + 'px' });
    }
    if (!bar.isConnected) document.body.append(bar); // the page may redraw and drop it
  };

  // React to transcript changes, coalescing streaming updates. The light timer
  // only checks navigation, late mounts and the initial saved-chat delay.
  let pending = 0;
  let path = '';
  const tick = () => {
    clearTimeout(pending);
    pending = 0;
    try {
      path = location.pathname;
      const active = Site.active();
      bar.style.display = active ? '' : 'none';
      switchIfNeeded();
      if (!active) return;
      collect();
      render();
    } catch (e) {
      note.style.display = '';
      note.textContent = 'Error: ' + e.message;
    }
  };
  const schedule = () => {
    if (!pending) pending = setTimeout(tick, 250);
  };
  const start = (saved) => {
    Object.assign(settings, saved);
    if (id && chats[id]) rec = restore(chats[id]);
    checked = !Object.keys(rec.turns).length;
    planSel.value = settings.plan;
    modeSel.value = settings.mode;
    langSel.value = settings.lang;
    applyLanguage();
    document.body.append(bar);
    tick();
    new MutationObserver(changes => {
      if (changes.some(change => !bar.contains(change.target))) schedule();
    }).observe(document.body, {
      childList: true, characterData: true, subtree: true, attributes: true,
      attributeFilter: ['id', 'class', 'style', 'aria-hidden', 'hidden', 'aria-label', 'title', 'role', 'alt', 'data-testid', 'data-test-id',
        'data-turn-key', 'data-turn-id', 'data-message-id', 'data-message-author-role', 'data-file-name', 'data-file-size', 'src'],
    });
    document.addEventListener('load', event => { if (event.target.tagName === 'IMG') schedule(); }, true);
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
    setInterval(() => {
      if (path !== location.pathname || !bar.isConnected || (!checked && Site.active())) tick();
    }, 1000);
  };
  HistoryStore.load(schedule).catch(() => { unsaved = true; }).then(start);
})();

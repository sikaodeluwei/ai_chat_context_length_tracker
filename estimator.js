// All measurements are local. The persisted record contains numbers only.
const Meter = (() => {
  const utf8 = new TextEncoder();
  const count = Tokens[Site.id];

  // GPT-6 Astra API reference scenarios, not the web app's actual image settings.
  // https://developers.openai.com/api/docs/guides/images-vision
  function imageTokens(width, height, lowDetail) {
    // Reference budgets only. The browser does not expose actual image detail.
    if (Site.id === 'gemini') return lowDetail ? 280 : 1120;
    if (Site.id === 'claude') {
      const scale = Math.min(1, (lowDetail ? 1568 : 2576) / Math.max(width, height));
      return Math.min(lowDetail ? 1568 : 4784, Math.ceil(width * scale / 28) * Math.ceil(height * scale / 28));
    }
    const scale = Math.min(1, (lowDetail ? 512 : 65535) / Math.max(width, height));
    let w = Math.max(1, Math.round(width * scale));
    let h = Math.max(1, Math.round(height * scale));
    const patches = () => Math.ceil(w / 32) * Math.ceil(h / 32);
    if (patches() > 2500) {
      const shrink = Math.sqrt(2500 * 32 ** 2 / (w * h));
      const fit = Math.min(Math.floor(w * shrink / 32) * 32 / w, Math.floor(h * shrink / 32) * 32 / h);
      w = Math.max(1, Math.floor(w * fit));
      h = Math.max(1, Math.floor(h * fit));
    }
    return Math.ceil(patches() * 1.2);
  }

  function fileBytes(card, label) {
    const exact = card.dataset.fileSize || card.querySelector('[data-file-size]')?.dataset.fileSize;
    if (/^\d+$/.test(exact) && Number.isSafeInteger(+exact)) return +exact;
    // Allow decimal commas and grouped bytes. Do not read "2MB" in 2MB.txt
    // as the file size, or the tail of an unsupported number as a new size.
    const size = label.match(/(?:^|[\s(（:：])(\d{1,3}(?:[,\u202f\u00a0 ]\d{3})+|\d+(?:[.,]\d+)?)\s*(bytes?|[KMG]i?B|B|字节)(?=$|[\s)）,，·])/i);
    if (!size) return null;
    const value = size[1].replace(/[\s,](?=\d{3}\b)/g, '').replace(',', '.');
    const power = 'BKMG'.indexOf(size[2][0].toUpperCase());
    const bytes = Math.round(Number(value) * (/iB$/i.test(size[2]) ? 1024 : 1000) ** Math.max(0, power));
    return Number.isSafeInteger(bytes) ? bytes : null;
  }

  const prose = /^(txt|md|mdx|rst|srt|vtt|text|markdown)$/i;
  const code = /^(html?|css|[jt]sx?|[cm]js|py|java|sql|sh|ps1|c|cpp|h|hpp|go|rs|kt|rb|php|swift|cs|lua|r|scala|dart|vue|svelte)$/i;
  const data = /^(csv|tsv|jsonl?|ndjson|log|xml|ya?ml|toml|ini)$/i;
  const picture = /^(png|jpe?g|gif|webp|heic|avif|bmp)$/i;
  const filename = '.truncate.font-semibold:has(+ .truncate.text-token-text-secondary)';
  const cardSelector = '[data-testid="file-thumbnail"], [data-testid="file-preview"], [data-testid="attachment"], ' +
    '[data-testid="file-attachment"], [data-testid="attachment-card"], [data-file-name], [data-test-id="file-preview"], user-query-file-preview, ' + filename;
  const toolSelector = '[data-testid="tool-call"], [data-testid="tool-result"], [data-testid="connector-result"], ' +
    '[data-test-id="tool-call"], [data-test-id="tool-result"], tool-call';
  const visible = node => !node.closest('[hidden], [aria-hidden="true"], .sr-only, .cdk-visually-hidden') &&
    node.checkVisibility({ visibilityProperty: true });

  // Count a nested preview or tool result only once. Do not infer uploads from
  // prose, or count unrelated icons, avatars and linked images in assistant text.
  function inspect(el) {
    const result = {};
    const add = (key, n = 1) => { result[key] = (result[key] || 0) + n; };
    const addImage = (img) => {
      add('images');
      if (!img?.naturalWidth || !img.naturalHeight) return;
      add('measured');
      add('low', imageTokens(img.naturalWidth, img.naturalHeight, true));
      add('high', imageTokens(img.naturalWidth, img.naturalHeight, false));
    };
    for (const tool of el.querySelectorAll(toolSelector)) {
      if (!tool.parentElement.closest(toolSelector) && visible(tool)) add('tools');
    }
    for (const card of el.querySelectorAll(cardSelector)) {
      if (card.parentElement.closest(cardSelector) || !visible(card)) continue;
      const name = card.dataset.fileName || card.querySelector('[data-file-name]')?.dataset.fileName;
      const label = [card.title, card.getAttribute('aria-label'), card.querySelector('button[aria-label]')?.ariaLabel,
        card.innerText, card.matches(filename) ? card.nextElementSibling.innerText : ''].join(' ');
      // Use the final suffix of an explicit name. Gemini can split the name and type.
      const type = card.querySelector('.new-file-type')?.innerText.trim().replace(/^\./, '');
      const ext = name ? name.trim().match(/\.([a-z]\w{0,9})$/i)?.[1] :
        type || label.match(/\.([a-z]\w{0,9})(?=\s|$|[,，)）])/i)?.[1];
      if (card.matches(filename) && !ext) continue;
      const img = card.matches('img') ? card : [...card.querySelectorAll('img')].find(visible);
      if (picture.test(ext) || (!ext && img?.matches('img[src^="blob:"], [data-testid="uploaded-image"]'))) {
        addImage(img);
        continue;
      }
      add('files');
      const bytes = fileBytes(card, label);
      if (bytes !== null) {
        add('sized');
        add('fileBytes', bytes);
      }
      const kind = prose.test(ext) ? 'prose' : code.test(ext) ? 'code' : data.test(ext) ? 'data' : null;
      if (kind) {
        add('plain');
        if (bytes !== null) {
          add('estimatedFiles');
          add('plainBytes', bytes);
          if (kind !== 'prose') add(kind + 'Bytes', bytes);
        }
      }
    }
    for (const img of el.querySelectorAll('img[src^="blob:"], img[data-testid="uploaded-image"]')) {
      if (!img.closest(cardSelector) && visible(img) &&
          (img.dataset.testid === 'uploaded-image' || img.closest('[data-message-author-role="user"], [data-testid="user-message"], user-query, [data-test-id="user-query"]'))) addImage(img);
    }
    return result;
  }

  // Claude thumbnails can be siblings of a user message. Don't search every
  // turn in an unkeyed transcript for each message, or reuse another turn's cards.
  function uploadScope(el) {
    if (Site.id !== 'claude' || !el.matches('[data-testid="user-message"], [data-testid="human-message"], .font-user-message')) return el;
    const wrapper = el.closest('[data-turn-key]');
    if (!wrapper && !el.previousElementSibling?.matches(cardSelector) && !el.nextElementSibling?.matches(cardSelector)) return el;
    const scope = wrapper || el.parentElement;
    return [...scope.querySelectorAll(Site.turn)].some(node => !el.contains(node)) ? el : scope;
  }

  // Reading innerText forces layout on virtualized transcripts. Revisit just the
  // changed turns, including previews that finish loading without a DOM change.
  const cache = new WeakMap();
  function measure(el) {
    let entry = cache.get(el);
    if (entry && !entry.dirty && entry.parent === el.parentElement) return entry.reading;
    const scope = uploadScope(el);
    if (entry?.scope !== scope) {
      entry?.observer.disconnect();
      if (entry) entry.scope.removeEventListener('load', entry.invalidate, true);
      entry = { scope };
      const invalidate = () => { entry.dirty = true; };
      entry.invalidate = invalidate;
      entry.observer = new MutationObserver(invalidate);
      entry.observer.observe(scope, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['src', 'data-file-name', 'data-file-size', 'data-testid', 'data-test-id', 'aria-label', 'hidden',
          'style', 'class', 'title', 'alt', 'aria-hidden', 'role', 'data-message-author-role', 'data-message-id'],
      });
      scope.addEventListener('load', invalidate, true);
      cache.set(el, entry);
    }
    entry.parent = el.parentElement;
    const text = Site.text(el, cardSelector);
    const extra = inspect(entry.scope);
    if (entry.text !== text) {
      entry.counts = Site.id === 'claude' ? count(text) : { tokens: count(text) };
      entry.bytes = utf8.encode(text).length;
      entry.text = text;
    }
    entry.reading = text || Object.keys(extra).length ? { ...entry.counts, bytes: entry.bytes, ...extra } : null;
    entry.dirty = false;
    return entry.reading;
  }

  // UTF-8 bytes per token [minimum, median, maximum] by reference and file
  // type. Reproduce with tools/file-benchmark.py. Observed extremes are
  // scenarios, not guaranteed bounds on unseen files.
  const densities = {
    chatgpt:  { prose: [2.6, 4.1, 8.2], code: [3.5, 3.9, 4.4], data: [1.7, 3.1, 5.1] },
    claude:   { prose: [2.1, 2.8, 5.4], code: [2.0, 2.5, 2.9], data: [1.5, 2.3, 3.7] },
    claude46: { prose: [2.2, 3.3, 5.6], code: [2.7, 3.2, 3.6], data: [1.5, 2.4, 4.2] },
    gemini:   { prose: [2.3, 4.6, 9.9], code: [2.9, 3.2, 3.8], data: [1.0, 2.6, 4.3] },
  };

  function fileEstimate(bytes, kind, mode) {
    const reference = Site.id === 'claude' && mode === '4.6' ? 'claude46' : Site.id;
    const rates = densities[reference][kind];
    if (!Number.isSafeInteger(bytes) || bytes < 0 || !Array.isArray(rates)) return null;
    const [min, median, max] = rates;
    const floor = bytes ? 1 : 0;
    return {
      tokens: Math.max(floor, Math.round(bytes / median)),
      low: Math.max(floor, Math.floor(bytes / max)),
      high: Math.ceil(bytes / min),
    };
  }

  function summarize(turns, mode) {
    const sum = { tokens: 0, bytes: 0, files: 0, images: 0, tools: 0, estimatedFiles: 0, plainBytes: 0 };
    for (const turn of Object.values(turns)) {
      for (const [key, value] of Object.entries(turn)) sum[key] = (sum[key] || 0) + value;
      // Older caches know only combined bytes. At least one text file was
      // sized, but any other unsized cards may be plain or binary.
      if (turn.plainBytes && turn.estimatedFiles == null) {
        sum.estimatedFiles += Math.max(1, (turn.plain || 0) - (turn.files - turn.sized));
      }
    }
    if (mode === '4.6') sum.tokens = sum.claude46 ?? sum.tokens;
    sum.unestimatedFiles = sum.files - sum.estimatedFiles;
    sum.fileTokens = sum.fileLow = sum.fileHigh = 0;
    if (sum.plainBytes) {
      const code = sum.codeBytes || 0, data = sum.dataBytes || 0;
      const sizes = { prose: sum.plainBytes - code - data, code, data };
      for (const [kind, bytes] of Object.entries(sizes)) {
        if (!bytes) continue;
        const estimate = fileEstimate(bytes, kind, mode);
        if (!estimate) continue;
        sum.fileTokens += estimate.tokens;
        sum.fileLow += estimate.low;
        sum.fileHigh += estimate.high;
      }
    }
    if (sum.estimatedFiles || sum.measured) {
      sum.scenario = [sum.tokens + sum.fileLow + (sum.low || 0), sum.tokens + sum.fileHigh + (sum.high || 0)];
    }
    return sum;
  }

  // Only compare like-for-like observations. Never infer a hidden token cost
  // from one exhausted chat or promote a historical range to a confidence interval.
  function comparison(sum, mixed, plan, mode, observations, id) {
    const kind = mixed ? [sum.files && 'files', sum.images && 'images', sum.tools && 'tools'].filter(Boolean).join('+') || 'other' : 'text';
    const group = mode && [plan, mode, kind].join('/');
    const matches = Object.entries(observations)
      .filter(([key, sample]) => key !== id && group && sample.group === group)
      .map(([, sample]) => sample);
    const texts = matches.map((sample) => sample.tokens);
    const tools = matches.map((sample) => sample.tools).filter(Boolean);
    // Prefer an early warning with one or two examples. Once there are
    // enough observations, a single unusual chat should not set the threshold.
    const baseline = values => {
      if (!values.length) return 0;
      if (values.length < 3) return Math.min(...values);
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    };
    const textBaseline = baseline(texts);
    const toolBaseline = baseline(tools);
    const textRatio = textBaseline ? sum.tokens / textBaseline : 0;
    const toolRatio = toolBaseline && mixed ? sum.tools / toolBaseline : 0;
    return { group, texts, tools, textBaseline, toolBaseline, ratio: Math.max(textRatio, toolRatio), byTools: toolRatio > textRatio };
  }

  return { measure, summarize, comparison, fileEstimate };
})();

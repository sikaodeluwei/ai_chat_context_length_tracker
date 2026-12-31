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
    const exact = card.getAttribute('data-file-size');
    if (exact && /^\d+$/.test(exact)) return Number(exact);
    const size = label.match(/\b(\d+(?:\.\d+)?)\s*(B|bytes?|KB|KiB|MB|MiB|GB|GiB)\b/i);
    if (!size) return 0;
    const power = 'BKMG'.indexOf(size[2][0].toUpperCase());
    return Math.round(Number(size[1]) * (/iB$/i.test(size[2]) ? 1024 : 1000) ** power);
  }

  const plain = /^(txt|md|csv|tsv|jsonl?|log|xml|html?|css|[jt]sx?|py|java|sql|ya?ml|sh|c|cpp|go|rs)$/i;
  const picture = /^(png|jpe?g|gif|webp|heic|avif|bmp)$/i;
  const cardSelector = '[data-testid*="file-preview"], [data-testid*="attachment"]:not([data-testid*="list"]), [data-file-name], [data-test-id="file-preview"], user-query-file-preview';
  const toolSelector = '[data-testid*="tool-call"], [data-testid*="tool-result"], [data-testid*="connector-result"], [data-test-id="tool-call"], tool-call';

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
      if (!tool.parentElement.closest(toolSelector)) add('tools');
    }
    const filename = '.truncate.font-semibold:has(+ .truncate.text-token-text-secondary)';
    for (const card of el.querySelectorAll(cardSelector + ', ' + filename)) {
      if (card.parentElement.closest(cardSelector)) continue;
      const name = card.dataset.fileName || card.querySelector('[data-file-name]')?.dataset.fileName;
      const label = [card.title, card.getAttribute('aria-label'), card.innerText].join(' ');
      // Match the last suffix of a filename, so report.txt.zip stays a binary file.
      const ext = (name || label).match(/\.([a-z][\w]{0,9})(?=\s|$|[,，)）])/i)?.[1];
      if (card.matches(filename) && !ext) continue;
      const img = card.matches('img') ? card : card.querySelector('img');
      if (picture.test(ext) || (img && !ext)) {
        addImage(img);
        continue;
      }
      add('files');
      const bytes = fileBytes(card, label);
      if (bytes) {
        add('sized');
        add('fileBytes', bytes);
      }
      if (plain.test(ext)) {
        add('plain');
        if (bytes) add('plainBytes', bytes);
      }
    }
    for (const img of el.querySelectorAll('img[src^="blob:"], img[data-testid*="uploaded-image"]')) {
      if (!img.closest(cardSelector)) addImage(img);
    }
    return result;
  }

  // Reading innerText forces layout on virtualized transcripts. Revisit just the
  // changed turns, including previews that finish loading without a DOM change.
  const cache = new WeakMap();
  function measure(el) {
    let entry = cache.get(el);
    if (!entry) {
      entry = { dirty: true };
      const invalidate = () => { entry.dirty = true; };
      new MutationObserver(invalidate).observe(el, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['src', 'data-file-name', 'data-file-size', 'data-testid', 'data-test-id', 'aria-label', 'hidden'],
      });
      el.addEventListener('load', invalidate, true);
      cache.set(el, entry);
    }
    if (!entry.dirty) return entry.reading;
    const text = Site.text(el);
    const extra = inspect(el);
    if (entry.text !== text) {
      entry.counts = Site.id === 'claude' ? count(text) : { tokens: count(text) };
      entry.bytes = utf8.encode(text).length;
      entry.text = text;
    }
    entry.reading = text || Object.keys(extra).length ? { ...entry.counts, bytes: entry.bytes, ...extra } : null;
    entry.dirty = false;
    return entry.reading;
  }

  function summarize(turns, mode) {
    const sum = { tokens: 0, bytes: 0, files: 0, images: 0, tools: 0 };
    for (const turn of Object.values(turns)) {
      for (const [key, value] of Object.entries(turn)) sum[key] = (sum[key] || 0) + value;
    }
    if (mode === '4.6') sum.tokens = sum.claude46 ?? sum.tokens;
    // Conditional scenario: the whole plain-text file at this chat's UTF-8
    // bytes/token ratio. Binary and compressed file sizes are never converted.
    if (sum.plainBytes && sum.bytes) sum.fileTokens = Math.round(sum.plainBytes * sum.tokens / sum.bytes);
    if (sum.fileTokens || sum.measured) {
      const base = sum.tokens + (sum.fileTokens || 0);
      sum.scenario = [base + (sum.low || 0), base + (sum.high || 0)];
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
    const textRatio = texts.length ? sum.tokens / Math.min(...texts) : 0;
    const toolRatio = tools.length && mixed ? sum.tools / Math.min(...tools) : 0;
    return { group, texts, tools, ratio: Math.max(textRatio, toolRatio), byTools: toolRatio > textRatio };
  }

  return { measure, summarize, comparison };
})();

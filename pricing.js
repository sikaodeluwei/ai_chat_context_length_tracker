// Standard USD per million uncached text input and output tokens, checked 2027-01-01.
// Optional fields are the short-input ceiling followed by both long-input rates.
// These are API comparisons only. The sites do not report a bill or hidden usage.
const Pricing = (() => {
  const gpt = (input, output) => [input, output, 272000, input * 2, output * 1.5];
  const catalog = {
    // https://developers.openai.com/api/docs/pricing and individual /api/docs/models/<id> pages
    chatgpt: {
      'GPT-6.3 Astra': gpt(8, 40), 'GPT-6.2 Astra': gpt(8, 40), 'GPT-6.2 Sol': gpt(2, 10),
      'GPT-6.1 Sol': gpt(2, 10), 'GPT-6.1 Terra': gpt(1, 5),
      'GPT-6 Astra': gpt(10, 50), 'GPT-6 Sol': gpt(2, 10), 'GPT-6 Luna': gpt(0.10, 0.50),
      'GPT-5.5': gpt(5, 30), 'GPT-5.4': gpt(2.5, 15), 'GPT-5.4 Pro': gpt(30, 180),
      'GPT-5.4 mini': [0.75, 4.5], 'GPT-5.4 nano': [0.20, 1.25],
      'GPT-5.2': [1.75, 14], 'GPT-5.1': [1.25, 10], 'GPT-5': [1.25, 10],
      'GPT-5 mini': [0.25, 2], 'GPT-5 nano': [0.05, 0.40],
    },
    // https://platform.claude.com/docs/en/about-claude/pricing
    claude: {
      'Claude Fable 5.2': [8, 40], 'Claude Fable 5.1': [10, 50], 'Claude Fable 5': [10, 50],
      'Claude Opus 5.6': [4, 20], 'Claude Opus 5.5': [4, 20], 'Claude Opus 5': [5, 25],
      'Claude Opus 4.8': [5, 25], 'Claude Opus 4.7': [5, 25], 'Claude Opus 4.6': [5, 25],
      'Claude Opus 4.5': [5, 25], 'Claude Sonnet 5.6': [2, 10], 'Claude Sonnet 5.5': [2, 10],
      'Claude Sonnet 5': [2, 10], 'Claude Sonnet 4.6': [3, 15], 'Claude Sonnet 4.5': [3, 15],
      'Claude Haiku 5.5': [0.10, 0.50, 100000, 0.50, 2.50], 'Claude Haiku 4.5': [1, 5],
    },
    // https://aistudio.google.com/docs/pricing
    gemini: {
      'Gemini Carbon': [4, 20], 'Gemini Neon': [3, 15],
      'Gemini Helium': [1.5, 7.5], 'Gemini Hydrogen': [1.5, 7.5],
      'Gemini 3.8 Flash': [1.5, 7.5], 'Gemini 3.6 Flash': [1.5, 7.5],
      'Gemini 3.5 Flash-Lite': [0.30, 2.50], 'Gemini 3.1 Flash-Lite': [0.25, 1.50],
      'Gemini 3.1 Pro Preview': [2, 12, 200000, 4, 18], 'Gemini 3 Flash Preview': [0.50, 3],
    },
  };
  const rates = catalog[Site.id];
  const models = Object.keys(rates);
  const normalize = value => value.toLowerCase().replace(/[-‐‑–—_:·,，：()（）\s]+/g, ' ').trim();
  const names = new Map();
  for (const model of models) {
    const full = normalize(model);
    names.set(full, model);
    // Version-only controls such as "6.2 Sol" still identify a model.
    const short = full.slice(full.indexOf(' ') + 1);
    if (/[a-z]/.test(short)) names.set(short, model);
    if (Site.id === 'gemini' && !/\d/.test(short)) names.set('gemini 4 ' + short, model);
  }

  // Match whole labels only. A new variant or conflicting labels must not
  // silently inherit the rate of an older or less expensive model.
  function detect(labels) {
    const matches = new Set();
    const levels = new Set();
    for (const raw of labels) {
      let label = normalize(raw).replace(/^(?:model(?: selector)?|selected model|模型|当前模型) /, '');
      // "Pro" on the Sol/Astra selector is an effort setting. GPT-5.4 Pro
      // is a distinct model and Gemini Pro alone gives no price.
      const level = label.match(/(?:^| )(?:(?:reasoning|thinking|effort|推理|思考) )?(extra high|xhigh|high|medium|light|low|minimal|max|最高|高|中|低)$/)
        || (/\b(?:sol|astra) pro$/.test(label) && label.match(/ (pro)$/));
      if (level) {
        label = label.slice(0, level.index);
        if (!label || names.has(label)) levels.add(level[1]);
      }
      label = label.replace(/ (thinking|instant|reasoning|思考|即时|即時)$/, '');
      const model = names.get(label);
      if (model) matches.add(model);
    }
    return {
      model: matches.size === 1 ? [...matches][0] : null,
      effort: levels.size === 1 && matches.size <= 1 ? [...levels][0] : null,
    };
  }

  function quote(model, tokens) {
    if (!Object.hasOwn(rates, model)) return null;
    const [baseIn, baseOut, threshold, longIn, longOut] = rates[model];
    const long = tokens > threshold;
    const input = long ? longIn : baseIn;
    const output = long ? longOut : baseOut;
    return { input, output, long, threshold, cost: input * tokens / 1e6 };
  }
  return { models, detect, quote };
})();

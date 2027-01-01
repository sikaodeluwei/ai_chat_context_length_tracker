// Total windows, not remaining input space. https://chatgpt.com/pricing/
// Checked 2027-01-01. Free reasoning varies, so it has no fixed denominator.
const LIMITS = {
  free: { instant: 27000, thinking: null },
  plus: { instant: 54000, thinking: 256000 }, // Go and Plus
  pro: { instant: 128000, thinking: 400000 },
};
// Paid Claude plans vary by model and whether chat and Cowork are combined.
// https://support.claude.com/en/articles/8606394
const CLAUDE_WINDOWS = { unknown: null, paid: null, '200K': 200000, '500K': 500000, '1M': 1000000 };
// https://support.google.com/gemini/answer/16275805
const GEMINI_WINDOWS = { auto: null, Free: 32000, 'AI Plus': 128000, 'AI Pro / Ultra': 1000000 };
const WARN_AT = 60; // yellow
const DANGER_AT = 80; // red

// Read the selector even when the user has manually chosen a reference window.
// Never interpret an answer, navigation link, menu option or offer as a selection.
function modelLabels() {
  const selectors = '[data-testid*="model-selector"], [data-testid*="model-switcher"], [data-testid="model-picker"], ' +
    '[data-test-id="model-selector"], [data-test-id="bard-mode-menu-button"], [data-test-id="model-switcher"], ' +
    '#page-header button, main header button, form button[aria-haspopup], button[aria-label*="model" i], button[aria-label*="模型"]';
  const labels = [];
  for (const el of document.querySelectorAll(selectors)) {
    if (!visibleControl(el)) continue;
    for (const value of [el.innerText, el.getAttribute('aria-label')]) {
      const label = value?.trim();
      if (label && label.length <= 100 && !labels.includes(label)) labels.push(label);
    }
  }
  return labels;
}

function visibleControl(el) {
  return !el.closest(Site.turn + ', nav, aside, [hidden], [aria-hidden="true"], [role="menu"], [role="dialog"], [role="listbox"]') &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
}

function detectReference(settings) {
  const autoMode = settings.mode === 'auto';
  let mode = autoMode ? null : settings.mode;
  let plan = settings.plan;
  const gemini = Site.id === 'gemini';
  const labels = modelLabels();
  if (gemini) {
    mode = Site.id;
    if (plan === 'auto') {
      const badges = '[data-test-id="plan-badge"], [data-test-id="subscription-badge"], [data-testid="plan-badge"], header [aria-label*="Google AI"]';
      for (const el of document.querySelectorAll(badges)) {
        if (!visibleControl(el)) continue;
        const badge = (el.innerText || el.getAttribute('aria-label') || '').trim().match(/^(?:Google )?AI (Plus|Pro|Ultra)$/i);
        if (badge) { plan = /^plus$/i.test(badge[1]) ? 'AI Plus' : 'AI Pro / Ultra'; break; }
      }
    }
  } else if (autoMode || plan === 'paid') {
    for (const name of labels) {
      if (Site.gpt) {
        if (/\binstant\b|即时|即時/i.test(name)) mode = 'instant';
        else if (/\b(thinking|reasoning)\b|思考|\d(?:\.\d)?\b.*(\bmedium\b|\bhigh\b|\bpro\b|中|高)/i.test(name)) mode = 'thinking';
      } else {
        const match = name.match(/\b(opus|sonnet|haiku|fable)\s+(\d+(?:\.\d+)?)\b/i);
        if (!match) continue;
        const [, family, version] = match;
        if (autoMode && Number(version) >= 4.6) mode = version === '4.6' ? '4.6' : '4.7+';
        if (plan === 'paid') {
          // Sonnet 5.5/5.6 depends on whether chat and Cowork share a window.
          const key = family.toLowerCase() + ' ' + version;
          if (/^(opus 4\.[678]|sonnet 4\.6|fable 5)$/.test(key)) plan = '500K';
          if (/^(opus 5(\.[56])?|sonnet 5|fable 5\.[12]|haiku 5\.5)$/.test(key)) plan = '1M';
          if (key === 'haiku 4.5') plan = '200K';
        }
        break;
      }
      if (mode) break;
    }
  }
  const limit = Site.gpt ? LIMITS[plan][mode || 'instant'] : Site.windows[plan];
  return { mode, plan, limit, labels };
}

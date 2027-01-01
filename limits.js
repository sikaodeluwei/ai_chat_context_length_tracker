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

// Read explicit, visible model controls. Chat text and upgrade offers are not plan signals.
function detectReference(settings) {
  const autoMode = settings.mode === 'auto';
  let mode = autoMode ? null : settings.mode;
  let plan = settings.plan;
  const gemini = Site.id === 'gemini';
  if (gemini) mode = Site.id;
  if ((autoMode && !gemini) || plan === 'paid' || plan === 'auto') {
    const controls = gemini
      ? '[data-test-id="plan-badge"], [data-test-id="subscription-badge"], [data-testid="plan-badge"], header [aria-label*="Google AI"]'
      : '[data-testid*="model-selector"], [data-testid*="model-switcher"], [data-testid="model-picker"], #page-header button, main header button, form button[aria-haspopup], button[aria-label*="model" i]';
    for (const el of document.querySelectorAll(controls)) {
      if (el.closest(Site.turn + ', nav, aside, [hidden], [aria-hidden="true"], [role="menu"], [role="dialog"]') ||
          !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      const name = (el.innerText || el.getAttribute('aria-label') || '').trim();
      if (!name || name.length > 100) continue;
      if (gemini) {
        const badge = name.match(/^(?:Google )?AI (Plus|Pro|Ultra)$/i);
        if (badge) plan = /^plus$/i.test(badge[1]) ? 'AI Plus' : 'AI Pro / Ultra';
      } else if (Site.gpt) {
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
      if (gemini ? plan !== 'auto' : mode) break;
    }
  }
  const limit = Site.gpt ? LIMITS[plan][mode || 'instant'] : Site.windows[plan];
  return { mode, plan, limit };
}

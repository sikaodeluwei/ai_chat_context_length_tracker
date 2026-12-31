// Total windows, not remaining input space. https://chatgpt.com/pricing/
// Checked 2027-01-01. Free reasoning varies, so it has no fixed denominator.
const LIMITS = {
  free: { instant: 27000, thinking: null },
  plus: { instant: 54000, thinking: 256000 }, // Go and Plus
  pro: { instant: 128000, thinking: 400000 },
};
// Paid Claude plans vary by model and whether chat and Cowork are combined.
// https://support.claude.com/en/articles/8606394
const CLAUDE_WINDOWS = { unknown: null, '200K': 200000, '500K': 500000, '1M': 1000000 };
// https://support.google.com/gemini/answer/16275805
const GEMINI_WINDOWS = { Free: 32000, 'AI Plus': 128000, 'AI Pro / Ultra': 1000000 };
const WARN_AT = 60; // yellow
const DANGER_AT = 80; // red

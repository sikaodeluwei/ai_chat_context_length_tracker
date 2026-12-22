// Context limits in tokens. These change often: edit the numbers here.
// Source: third-party guides, December 2026. Not confirmed by OpenAI's own page.
const LIMITS = {
  free: { instant: 27000, thinking: 27000 },
  plus: { instant: 54000, thinking: 256000 }, // Go and Plus
  pro: { instant: 128000, thinking: 400000 },
};
const WARN_AT = 60; // yellow
const DANGER_AT = 80; // red

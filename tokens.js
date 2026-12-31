// These are local references. No service reports its live context here.
const Tokens = (() => {
  const ordinary = { disallowedSpecial: new Set() };
  const openai = (text) => MeterBPE.countTokens(text, ordinary);

  // Empirical proxy for Claude's newer tokenizer. Dense numeric data has
  // different token boundaries from prose. Account for scripts that o200k
  // compresses especially well, including mixed Chinese/English messages.
  function claude(text) {
    const base = openai(text);
    const n = (regex) => text.match(regex)?.length || 0;
    const east = n(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu);
    const indic = n(/\p{Script=Devanagari}/gu);
    const dense = n(/[\d|]/g) > 0.1 * text.length;
    const symbols = n(/[{}[\]:;,=]/g);
    const structured = /^\s*[\[{]/.test(text) && /"\s*:/.test(text);
    const factor = dense || east > text.length * 0.2 ? 1.25 : structured ? 1.38 : 1.5;
    // Long compounds and non-English prose can have many characters per
    // o200k token. Use a separate character floor for those passages.
    const longWords = symbols < text.length * 0.05 && /[À-ÿ]/.test(text) ? n(/\p{Script=Latin}{9,}/gu) : 0;
    const characters = structured ? 0 : text.length * 0.32 + east * 0.8 + indic * 0.46 +
      n(/\p{Script=Hangul}/gu) * 0.15 + longWords * 2;
    const tokens = Math.round(Math.max(base * factor, characters));
    // Older Claude 4.6 uses fewer tokens for Latin prose and code.
    const claude46 = n(/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/gu) > text.length * 0.1
      ? tokens : Math.round(base * (longWords ? 1.32 : 1.2));
    return { tokens, claude46 };
  }

  // Only Gemini pages load this vocabulary. Merge independent neighboring
  // pairs in batches to avoid repeatedly scanning long messages per token.
  const gemmaRanks = new Map();
  if (typeof gemmaPieces !== 'undefined') {
    gemmaPieces.forEach((piece, i) => gemmaRanks.set(piece, i));
    gemmaPieces.length = 0;
  }
  function gemini(text) {
    const pieces = Array.from(text.replaceAll(' ', '▁'));
    const ranks = new Float64Array(pieces.length);
    let size = pieces.length;
    while (size > 1) {
      for (let i = 0; i < size - 1; i++) ranks[i] = gemmaRanks.get(pieces[i] + pieces[i + 1]) ?? Infinity;
      ranks[size - 1] = Infinity;
      let out = 0;
      for (let i = 0; i < size; i++) {
        const merge = ranks[i] < Infinity && (i === 0 || ranks[i] <= ranks[i - 1]) && ranks[i] <= ranks[i + 1];
        pieces[out++] = merge ? pieces[i] + pieces[++i] : pieces[i];
      }
      if (out === size) break;
      size = out;
    }
    let count = size;
    for (let i = 0; i < size; i++) {
      const part = pieces[i];
      if (!gemmaRanks.has(part) && !gemmaAlphabet.has(part)) count += new TextEncoder().encode(part).length - 1;
    }
    return count;
  }
  return { chatgpt: openai, claude, gemini };
})();

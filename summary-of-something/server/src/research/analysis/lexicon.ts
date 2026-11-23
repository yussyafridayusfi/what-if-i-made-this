// Rule-based sentiment for English and Indonesian (including common informal Indonesian).
// Handles negation ("not good", "tidak bagus", "gak enak"), intensifiers ("very", "banget"),
// contrast ("…but…", "…tapi…": the clause after the contrast word weighs more) and emoji.
// It is transparent and fast, but it is a heuristic: sarcasm and context are not understood.

import type { Sentiment } from '@insightly/shared';

const POSITIVE: Record<string, number> = {
  // English
  good: 2, great: 3, excellent: 3, amazing: 3, awesome: 3, fantastic: 3, wonderful: 3, outstanding: 3, superb: 3,
  perfect: 3, love: 3, loved: 3, loving: 2, like: 1, liked: 1, enjoy: 2, enjoyed: 2, enjoyable: 2, nice: 2,
  beautiful: 3, brilliant: 3, best: 3, better: 1, favorite: 2, favourite: 2, recommend: 2, recommended: 2,
  impressive: 3, impressed: 2, solid: 2, smooth: 2, fast: 1, reliable: 2, helpful: 2, useful: 2, easy: 1,
  worth: 2, satisfied: 2, happy: 2, glad: 1, fun: 2, funny: 1, masterpiece: 4, gorgeous: 3, stunning: 3,
  delicious: 3, tasty: 2, friendly: 2, clean: 1, comfortable: 2, affordable: 1, cheap: 1, polished: 2,
  incredible: 3, wow: 2, cool: 1, fine: 1, decent: 1, pleasant: 2, intuitive: 2, stable: 1, addictive: 1,
  // Indonesian
  bagus: 2, baik: 2, mantap: 3, mantab: 3, mantul: 3, keren: 3, hebat: 3, luar_biasa: 3, sempurna: 3, suka: 2,
  senang: 2, seneng: 2, puas: 2, memuaskan: 3, enak: 2, lezat: 3, nyaman: 2, ramah: 2, bersih: 1, murah: 1,
  cepat: 1, cepet: 1, lancar: 2, mudah: 1, gampang: 1, membantu: 2, berguna: 2, rekomen: 2, rekomendasi: 2,
  worth_it: 3, top: 2, juara: 3, terbaik: 3, cakep: 2, cantik: 2, indah: 3, seru: 2, lucu: 1,
  oke: 1, ok: 1, sip: 2, joss: 3, jos: 2, terima_kasih: 1, makasih: 1, cinta: 3, sukses: 2,
  menarik: 2, praktis: 2, stabil: 1, aman: 1, hemat: 2, layak: 2, mewah: 2, rapi: 1, ajib: 3,
};

const NEGATIVE: Record<string, number> = {
  // English
  bad: -2, terrible: -3, awful: -3, horrible: -3, worst: -3, worse: -2, poor: -2, hate: -3, hated: -3,
  disappointing: -3, disappointed: -3, disappointment: -3, boring: -2, bored: -2, slow: -2, laggy: -2, lag: -2,
  buggy: -2, bug: -1, bugs: -2, crash: -2, crashes: -2, crashed: -2, broken: -2, useless: -3, waste: -3,
  expensive: -1, overpriced: -2, annoying: -2, frustrating: -3, ugly: -2, mediocre: -1, meh: -1, weak: -1,
  scam: -4, fraud: -4, rude: -2, dirty: -2, bland: -2, cringe: -2, overrated: -2, problem: -1, problems: -1,
  issue: -1, issues: -1, fail: -2, failed: -2, fails: -2, unusable: -3, garbage: -3, trash: -3, sucks: -3,
  stupid: -2, confusing: -2, refund: -1, ads: -1, glitch: -2, glitches: -2, unstable: -2, pathetic: -3,
  // Indonesian
  jelek: -2, buruk: -2, parah: -3, kecewa: -3, mengecewakan: -3, nyesel: -3, menyesal: -3, kapok: -3,
  lambat: -2, lemot: -2, lelet: -2, lola: -2, mahal: -1, kemahalan: -2, rusak: -2, error: -2, eror: -2,
  ribet: -2, susah: -1, sulit: -1, sampah: -3, zonk: -3, bosan: -2, bosen: -2, benci: -3, gagal: -2,
  tipu: -4, penipu: -4, penipuan: -4, hambar: -2, kotor: -2, jorok: -2, kasar: -2, payah: -2, ngecewain: -3,
  nyebelin: -2, menyebalkan: -2, ngeselin: -2, kesel: -2, kesal: -2, marah: -2, iklan: -1,
  ngelag: -2, ngehang: -2, hang: -2, force_close: -3, telat: -1, terlambat: -1,
  boros: -2, panas: -1, mengganggu: -2, ganggu: -2, aneh: -1, males: -1, malas: -1, rugi: -3, bohong: -3,
};

const EMOJI: Record<string, number> = {
  '😍': 3, '🥰': 3, '❤️': 3, '❤': 3, '😊': 2, '😁': 2, '😄': 2, '👍': 2, '🔥': 2, '💯': 2, '👏': 2, '🙏': 1, '😂': 1, '🤩': 3,
  '😡': -3, '🤬': -3, '👎': -2, '😞': -2, '😢': -2, '😭': -1, '💩': -3, '🤮': -3, '😠': -2, '🙄': -1, '😤': -2,
};

const NEGATORS = new Set([
  'not', 'no', 'never', "don't", 'dont', "doesn't", 'doesnt', "didn't", 'didnt', "isn't", 'isnt', "wasn't", 'wasnt',
  "aren't", 'arent', "won't", 'wont', "can't", 'cant', 'cannot', 'hardly', 'barely', 'without',
  'tidak', 'tak', 'gak', 'ga', 'nggak', 'ngga', 'enggak', 'engga', 'gk', 'tdk', 'bukan', 'belum', 'blm', 'jangan', 'kurang',
]);

const INTENSIFIERS: Record<string, number> = {
  very: 1.5, really: 1.5, so: 1.3, extremely: 2, super: 1.6, totally: 1.4, absolutely: 1.6, incredibly: 1.8, too: 1.3,
  sangat: 1.6, banget: 1.6, bgt: 1.6, sekali: 1.5, amat: 1.5, terlalu: 1.4, paling: 1.5, bener: 1.3, beneran: 1.3, parah: 1.4,
};

const CONTRAST = new Set(['but', 'however', 'though', 'although', 'tapi', 'tp', 'namun', 'tetapi', 'cuma', 'cuman', 'sayangnya']);

// Multi-word expressions are joined with "_" before scoring.
const PHRASES: [RegExp, string][] = [
  [/\bluar biasa\b/g, 'luar_biasa'],
  [/\bworth it\b/g, 'worth_it'],
  [/\bterima kasih\b/g, 'terima_kasih'],
  [/\bforce close\b/g, 'force_close'],
  [/\bwaste of (time|money)\b/g, 'waste'],
  [/\bnot worth\b/g, 'not worth'],
];

export interface SentimentResult {
  sentiment: Sentiment;
  /** −1 … 1 */
  score: number;
  /** Raw summed weight, useful for ranking evidence. */
  raw: number;
  matched: number;
}

export function tokenize(text: string): string[] {
  let t = text.toLowerCase();
  for (const [re, rep] of PHRASES) t = t.replace(re, rep);
  // Split emoji into their own tokens and drop most punctuation.
  return t
    .replace(/([\u{1F300}-\u{1FAFF}☀-➿])/gu, ' $1 ')
    .replace(/[^\p{L}\p{N}_'\u{1F300}-\u{1FAFF}☀-➿️\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^'+|'+$/g, ''))
    // Informal Indonesian repeats letters ("bagusss", "mantappp").
    .map((w) => (w.length > 3 ? w.replace(/(\p{L})\1{2,}/gu, '$1') : w));
}

function lookup(token: string): number {
  if (token in POSITIVE) return POSITIVE[token];
  if (token in NEGATIVE) return NEGATIVE[token];
  if (token in EMOJI) return EMOJI[token];
  // Simple Indonesian suffix handling: "bagusnya", "jeleknya", "kecewain".
  const stem = token.replace(/(nya|lah|kah|in)$/, '');
  if (stem !== token && stem.length > 2) {
    if (stem in POSITIVE) return POSITIVE[stem];
    if (stem in NEGATIVE) return NEGATIVE[stem];
  }
  return 0;
}

export function analyzeSentiment(text: string): SentimentResult {
  const tokens = tokenize(text);
  let sum = 0;
  let matched = 0;
  let clauseWeight = 1;
  const contrastIndex = tokens.findIndex((t) => CONTRAST.has(t));

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (CONTRAST.has(token)) {
      clauseWeight = 1.5;
      continue;
    }
    let weight = lookup(token);
    if (weight === 0) continue;
    matched++;

    // Look back up to 3 tokens for negators and intensifiers.
    let multiplier = 1;
    let negated = false;
    for (let j = Math.max(0, i - 3); j < i; j++) {
      const prev = tokens[j];
      if (NEGATORS.has(prev)) negated = !negated;
      if (prev in INTENSIFIERS) multiplier *= INTENSIFIERS[prev];
    }
    // Indonesian post-intensifiers: "bagus banget", "jelek sekali".
    const next = tokens[i + 1];
    if (next && next in INTENSIFIERS && ['banget', 'bgt', 'sekali', 'parah', 'beneran'].includes(next)) multiplier *= INTENSIFIERS[next];

    if (negated) weight = -weight * 0.8;
    const beforeContrast = contrastIndex >= 0 && i < contrastIndex;
    sum += weight * multiplier * (beforeContrast ? 0.6 : clauseWeight);
  }

  const score = Math.tanh(sum / 4);
  const sentiment: Sentiment = sum >= 1 ? 'positive' : sum <= -1 ? 'negative' : 'neutral';
  return { sentiment, score: Math.round(score * 100) / 100, raw: sum, matched };
}

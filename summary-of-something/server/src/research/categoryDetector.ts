import type { Category, Language } from '@insightly/shared';

// Keyword rules are checked in order; the first match wins. English + Indonesian.
const CATEGORY_RULES: { category: Category; pattern: RegExp }[] = [
  { category: 'youtube', pattern: /\b(youtube|youtuber|vlog|kanal|channel|yt)\b/i },
  { category: 'podcast', pattern: /\b(podcasts?|siniar)\b/i },
  {
    category: 'music',
    pattern: /\b(albums?|songs?|lagu|single|artists?|artis|band|singer|penyanyi|concerts?|konser|music|musik|playlist|ep|tour)\b/i,
  },
  {
    category: 'place',
    pattern:
      /\b(restaurants?|restoran|resto|cafes?|caf[eé]|kafe|coffee ?shops?|kedai|warung|hotels?|resorts?|villa|destinations?|destinasi|wisata|beach|pantai|tempat makan|places?|tempat|museum|mall)\b/i,
  },
  {
    category: 'product',
    pattern:
      /\b(iphone|android|phone|smartphone|hp|ponsel|laptop|macbook|tablet|ipad|headphones?|earbuds?|camera|kamera|products?|produk|gadget|cars?|mobil|motor|skincare|buy|buying|beli|samsung|xiaomi|pixel|console|ps5|watch \d|smartwatch)\b/i,
  },
  {
    category: 'movie_tv',
    pattern:
      /\b(movies?|films?|series|serial|drama|dramas|k-?drama|drakor|anime|shows?|season|episodes?|watch|watching|nonton|ditonton|tonton|sinetron|netflix|cinema|bioskop)\b/i,
  },
];

const INDONESIAN_HINTS =
  /\b(apa|apakah|bagaimana|gimana|tentang|pendapat|orang|bagus|gak|ga|nggak|ngga|enggak|tidak|layak|ditonton|dibeli|bandingkan|dan|yang|yg|ini|itu|keluhan|ulasan|menurut|kalian|banget|bgt|enak|aku|saya|gue|gw|udah|sudah|sangat|tapi|tp|kalau|kalo|juga|aja|sih|dong|nya|untuk|buat|dengan|sama|lagi|bisa|jadi|karena|krn|mau|pakai|pake|aplikasi|sekali|jelek|mantap|kecewa|lambat|lemot|mahal|murah)\b/gi;

/** True when the question explicitly asks about an app. */
export function mentionsApp(question: string): boolean {
  return /\b(app|apps|aplikasi|apk|ios app|android app)\b/i.test(question);
}

/** Extract a YouTube video id from a URL in the question. */
export function extractYoutubeVideoId(question: string): string | null {
  const m = question.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

export function detectCategory(question: string): Category {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(question)) return rule.category;
  }
  return 'general';
}

/** Rough language guess for the question text (EN vs ID). */
const ID_WORDS = new Set(
  ('yang dan di ke dari ini itu untuk dengan tidak tak gak ga nggak ngga enggak gk tdk sudah udah udh belum blm saya aku gue gw kami kita ' +
    'anda kamu dia mereka apa apakah bagaimana gimana kenapa kok sih dong deh nya aja saja juga lagi lg banget bgt sangat sekali bisa ' +
    'mau harus karena krn kalau kalo tapi tp jadi jd sama pakai pake buat bikin lebih kurang masih sekarang skrg cuma cuman emang emg ' +
    'yaa ya kak min tolong mohon diperbaiki perbaiki pesan pesanan bayar driver aplikasi apk bagus jelek mantap kecewa lambat lemot ' +
    'mahal murah enak susah gampang mudah membantu terima kasih makasih semoga terus selalu pernah baru lama kali gini gitu kek ' +
    'adalah akan ada banyak sedikit setelah sebelum waktu hari orang semua').split(' '),
);
const EN_WORDS = new Set(
  ('the a an is are was were be been to of and or but in on at for with this that these those it its i my me we you your they ' +
    'not no very really just so too have has had do does did can could would should will app good great bad love hate like ' +
    'because when what which who how about from after before more most some any all only also than then there here').split(' '),
);

/**
 * Language of a single record (review/comment): compares common Indonesian vs English words.
 * More robust than `detectLanguage` for short, informal texts.
 */
export function detectRecordLanguage(text: string): Language {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  let id = 0;
  let en = 0;
  for (const w of words) {
    if (ID_WORDS.has(w)) id++;
    else if (EN_WORDS.has(w)) en++;
  }
  return id > en ? 'id' : 'en';
}

export function detectLanguage(text: string): Language {
  const matches = text.match(INDONESIAN_HINTS)?.length ?? 0;
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  return matches >= 2 || matches / words >= 0.25 ? 'id' : 'en';
}

const LEADING_PHRASES: RegExp[] = [
  /^(please\s+)?compare\s+(the\s+)?(public\s+)?(opinions?|reviews?|sentiment)?\s*(about|of|on|for|between)?\s*/i,
  /^bandingkan\s+(pendapat|ulasan|review)?\s*(orang|publik)?\s*(tentang|soal|antara)?\s*/i,
  /^what\s+are\s+the\s+(most\s+)?(common|recurring|main|biggest|top)\s+[\w\s]*?\s+(about|of|on|for|with)\s+/i,
  /^what\s+(do|does)\s+(?:[\w-]+\s+){0,3}?(think|say|feel)\s+(about|of)\s+/i,
  /^how\s+(do|does)\s+(?:[\w-]+\s+){0,3}?(react|respond|feel)\s+(to|about)\s+/i,
  /^(apa\s+)?(pendapat|tanggapan|opini)\s+(?:[\w-]+\s+){0,2}?(tentang|soal|mengenai)\s+/i,
  /^(tell me|show me)\s+(about\s+)?(the\s+)?(reviews?|opinions?)\s+(of|about|for)\s+/i,
  /^(apa|bagaimana|gimana)\s+(pendapat|tanggapan|review|ulasan|kata)\s+(orang|publik|netizen|penonton|pengguna)?\s*(tentang|soal|mengenai)?\s*/i,
  /^(apa|apakah)\s+(saja\s+)?(keluhan|kelebihan|kekurangan)\s+[\w\s]*?\s*(tentang|soal|dari|di)\s+/i,
  /^apakah\s+/i,
  /^(is|are|was|were|does|do|should i (watch|buy|visit|try|listen to))\s+/i,
  /^(reviews?|opinions?)\s+(of|about|for)\s+/i,
];

const TRAILING_PHRASES: RegExp[] = [
  /\s+(worth|layak)\s+[\w\s]*$/i,
  /\s+(any|really)?\s*good$/i,
  /\s+(bagus|enak|seru|recommended|rekomen)\s*(gak|nggak|tidak|ga|kah)?$/i,
  /\s+(gak|nggak|ga)$/i,
  /\s+(better|lebih bagus|lebih baik)$/i,
];

function cleanSubject(raw: string): string {
  let s = raw.trim().replace(/[?!.。]+$/g, '').trim();
  for (const pattern of LEADING_PHRASES) s = s.replace(pattern, '');
  for (const pattern of TRAILING_PHRASES) s = s.replace(pattern, '');
  s = s
    .replace(/^(the|this|that|these|those|a|an|ini|itu)\s+/i, '')
    .replace(/\s+(ini|itu)$/i, '')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .trim();
  return s;
}

function titleCaseFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface SubjectInfo {
  subjects: string[];
  isComparison: boolean;
}

const COMPARISON_TRIGGER = /\b(compare|comparison|versus|vs\.?|bandingkan|perbandingan|or|atau|better)\b/i;
const SPLITTER = /\s+(?:vs\.?|versus|and|dan|or|atau|with|dengan|than|daripada)\s+/i;

/** Extract one or more subjects (e.g. "Queen of Tears") from a natural-language question. */
export function extractSubjects(question: string): SubjectInfo {
  const quoted = [...question.matchAll(/["“]([^"”]{2,80})["”]/g)].map((m) => m[1].trim());
  const comparisonHint = COMPARISON_TRIGGER.test(question);

  if (quoted.length >= 2) return { subjects: quoted.slice(0, 2), isComparison: true };
  if (quoted.length === 1 && !comparisonHint) return { subjects: quoted, isComparison: false };

  const cleaned = cleanSubject(question);

  if (comparisonHint) {
    const stripped = cleaned.replace(/^(between|antara)\s+/i, '');
    const parts = stripped
      .split(SPLITTER)
      .map((p) => cleanSubject(p))
      .filter((p) => p.length > 0);
    if (parts.length >= 2) {
      return { subjects: parts.slice(0, 2).map(titleCaseFirst), isComparison: true };
    }
    // e.g. "Compare public opinions about two restaurants" → "Restaurant A" / "Restaurant B"
    const generic = stripped.match(/^(two|2|dua)\s+(.+)$/i);
    if (generic) {
      const base = titleCaseFirst(generic[2].replace(/s$/i, '').trim());
      return { subjects: [`${base} A`, `${base} B`], isComparison: true };
    }
  }

  let subject = cleaned;
  if (!subject || subject.length > 80) {
    subject = question.replace(/[?!.]+$/g, '').trim().slice(0, 60);
  }
  return { subjects: [titleCaseFirst(subject)], isComparison: false };
}

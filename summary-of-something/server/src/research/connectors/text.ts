// Text helpers for normalizing source content.

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#39;': "'",
  '&#x2F;': '/',
  '&nbsp;': ' ',
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m] ?? m);
}

/** Convert simple HTML (HN comments, YouTube text) to plain text, keeping paragraph breaks. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<\s*(p|br)\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Lowercase, collapse whitespace, strip punctuation: used for matching and de-duplication. */
export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when `text` mentions `subject`. Multi-word subjects must appear as a phrase (in order,
 * adjacent; "pixel 9" also matches "pixel9"), so "Pixel 9" does not match "9 pixels wide".
 */
export function mentionsSubject(text: string, subject: string): boolean {
  const haystack = ` ${normalizeForMatch(text)} `;
  const words = normalizeForMatch(subject).split(' ').filter(Boolean);
  // Trim generic words at the edges ("the latest Pixel 9 app" → "pixel 9").
  while (words.length && STOPWORDS.has(words[0])) words.shift();
  while (words.length && STOPWORDS.has(words[words.length - 1])) words.pop();
  if (words.length === 0) return true;
  const phrase = words.join(' ');
  return (
    haystack.includes(` ${phrase} `) ||
    haystack.includes(` ${phrase}s `) ||
    (words.length > 1 && haystack.includes(` ${words.join('')} `))
  );
}

/**
 * True when most letters are Latin script. Insightly analyzes English and Indonesian only, so
 * records written mainly in other scripts (Japanese, Korean, Thai, …) are skipped, not misread.
 */
export function isMostlyLatin(text: string): boolean {
  const letters = text.replace(/https?:\/\/\S+/g, '').match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const latin = letters.filter((ch) => /\p{Script=Latin}/u.test(ch)).length;
  return latin / letters.length >= 0.7;
}

const STOPWORDS = new Set(['the', 'a', 'an', 'of', 'app', 'aplikasi', 'latest', 'new', 'baru', 'terbaru']);

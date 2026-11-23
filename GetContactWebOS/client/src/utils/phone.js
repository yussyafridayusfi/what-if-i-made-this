import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const COUNTRIES = [
  { code: 'ID', label: 'Indonesia', dial: '+62', placeholder: '0812 3456 7890' },
  { code: 'MY', label: 'Malaysia', dial: '+60', placeholder: '+60 12 345 6789' },
  { code: 'SG', label: 'Singapore', dial: '+65', placeholder: '+65 8123 4567' },
  { code: 'AU', label: 'Australia', dial: '+61', placeholder: '+61 412 345 678' },
  { code: 'US', label: 'United States', dial: '+1', placeholder: '+1 415 555 0132' },
  { code: 'GB', label: 'United Kingdom', dial: '+44', placeholder: '+44 7700 900123' },
  { code: 'IN', label: 'India', dial: '+91', placeholder: '+91 98765 43210' },
  { code: 'AE', label: 'United Arab Emirates', dial: '+971', placeholder: '+971 50 123 4567' },
  { code: 'SA', label: 'Saudi Arabia', dial: '+966', placeholder: '+966 50 123 4567' },
  { code: 'JP', label: 'Japan', dial: '+81', placeholder: '+81 90 1234 5678' },
  { code: 'KR', label: 'South Korea', dial: '+82', placeholder: '+82 10 1234 5678' },
];

export function normalizePhone(input, country = 'ID') {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, error: 'Enter a phone number.' };
  }
  const compact = input.trim().replace(/[\s().-]/g, '');
  if (compact.length > 24) {
    return { ok: false, error: 'That phone number is too long.' };
  }
  let candidate = compact.startsWith('00') ? `+${compact.slice(2)}` : compact;
  if (!candidate.startsWith('+')) {
    if (country === 'ID' && candidate.startsWith('0')) {
      candidate = `+62${candidate.slice(1)}`;
    } else if (country === 'ID' && candidate.startsWith('62')) {
      candidate = `+${candidate}`;
    } else {
      return {
        ok: false,
        error: 'Use international format beginning with + and the country code.',
      };
    }
  }
  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    return { ok: false, error: 'That does not look like a valid international number.' };
  }
  const parsed = parsePhoneNumberFromString(candidate);
  if (!parsed || !parsed.isValid()) {
    return { ok: false, error: 'The number failed validation. Check the country code and digits.' };
  }
  return { ok: true, phone: parsed.number };
}

export function flagForCountry(code) {
  return [...String(code || '')]
    .map((character) => String.fromCodePoint(127397 + character.charCodeAt(0)))
    .join('');
}

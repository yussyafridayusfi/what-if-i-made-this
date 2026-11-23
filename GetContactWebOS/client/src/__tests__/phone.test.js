import { describe, expect, it } from 'vitest';

import { flagForCountry, normalizePhone, COUNTRIES } from '../utils/phone.js';

describe('normalizePhone (client)', () => {
  it('normalizes Indonesian local 08 numbers to +62', () => {
    expect(normalizePhone('08123456789')).toEqual({ ok: true, phone: '+628123456789' });
    expect(normalizePhone('0812 345 6789')).toEqual({ ok: true, phone: '+628123456789' });
  });

  it('accepts international input and 00 prefixes', () => {
    expect(normalizePhone('+628123456789')).toEqual({ ok: true, phone: '+628123456789' });
    expect(normalizePhone('+6581234567', 'SG')).toEqual({ ok: true, phone: '+6581234567' });
    expect(normalizePhone('00628123456789')).toEqual({ ok: true, phone: '+628123456789' });
  });

  it('refuses to guess a country for local numbers outside Indonesia', () => {
    const result = normalizePhone('0123456789', 'MY');
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/international format/i);
  });

  it('rejects empty and invalid input with a friendly error', () => {
    expect(normalizePhone('')).toMatchObject({ ok: false });
    expect(normalizePhone('abc')).toMatchObject({ ok: false });
    expect(normalizePhone('0'.repeat(30))).toMatchObject({ ok: false });
  });
});

describe('flagForCountry', () => {
  it('builds regional indicator flags', () => {
    expect(flagForCountry('ID')).toBe('🇮🇩');
    expect(flagForCountry('US')).toBe('🇺🇸');
  });
});

describe('COUNTRIES', () => {
  it('includes Indonesia with the +62 dial prefix first', () => {
    expect(COUNTRIES[0]).toMatchObject({ code: 'ID', dial: '+62' });
  });
});

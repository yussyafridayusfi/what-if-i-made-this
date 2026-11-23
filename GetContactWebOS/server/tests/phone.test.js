import { describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';

import { normalizePhone, maskPhone, assertE164 } from '../src/utils/phone.js';
import { ApiError } from '../src/utils/ApiError.js';

describe('normalizePhone', () => {
  it('normalizes Indonesian 08 numbers to +62', () => {
    expect(normalizePhone('08123456789')).toBe('+628123456789');
    expect(normalizePhone('0812 345 6789')).toBe('+628123456789');
  });

  it('accepts already-international input', () => {
    expect(normalizePhone('+628123456789')).toBe('+628123456789');
    expect(normalizePhone('628123456789', 'ID')).toBe('+628123456789');
    expect(normalizePhone('00628123456789', 'ID')).toBe('+628123456789');
  });

  it('accepts valid numbers for other supported countries in + format', () => {
    expect(normalizePhone('+6581234567', 'SG')).toBe('+6581234567');
    expect(normalizePhone('+14155550132', 'US')).toBe('+14155550132');
  });

  it('rejects local format outside Indonesia instead of guessing a country', () => {
    try {
      normalizePhone('0123456789', 'MY');
      expect.fail('normalizePhone should have rejected a local Malaysian number');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error.code).toBe('INVALID_PHONE');
    }
  });

  it('rejects numbers with digits that pass the length check but fail national validation', () => {
    // Australian numbers do not start with 1, so this passes the generic
    // E.164 length check but fails libphonenumber validation.
    expect(() => normalizePhone('+61123456789', 'AU')).toThrow(/failed validation/i);
    expect(() => normalizePhone('+1234')).toThrow(/international phone number/i);
  });

  it('rejects empty and oversized input', () => {
    expect(() => normalizePhone('')).toThrow(/enter a phone/i);
    expect(() => normalizePhone('1'.repeat(25))).toThrow(/too long/i);
  });

  it('rejects unsupported country codes with the country error', () => {
    try {
      normalizePhone('+33123456789', 'FR');
      expect.fail('should have rejected unsupported country');
    } catch (error) {
      expect(error.code).toBe('INVALID_COUNTRY');
    }
  });
});

describe('maskPhone', () => {
  it('keeps the international prefix (including the country digits) and last two digits', () => {
    expect(maskPhone('+628123456789')).toBe('+628****89');
  });

  it('returns null for empty values', () => {
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone('')).toBeNull();
  });

  it('masks short numbers entirely', () => {
    expect(maskPhone('123456')).toBe('******');
  });
});

describe('assertE164', () => {
  it('accepts valid E.164 numbers unchanged', () => {
    expect(assertE164('+628123456789')).toBe('+628123456789');
  });

  it('rejects anything that is not E.164', () => {
    expect(() => assertE164('08123456789')).toThrow(/E\.164/i);
    expect(() => assertE164(null)).toThrow(/E\.164/i);
  });
});

import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { ApiError } from './ApiError.js';

const SUPPORTED_COUNTRIES = new Set(['ID', 'MY', 'SG', 'AU', 'US', 'GB', 'IN', 'AE', 'SA', 'JP', 'KR']);

export function normalizePhone(input, country = 'ID') {
  if (typeof input !== 'string') {
    throw ApiError.badRequest('INVALID_PHONE', 'Enter a phone number.');
  }
  const countryCode = String(country || 'ID').toUpperCase();
  if (!SUPPORTED_COUNTRIES.has(countryCode)) {
    throw ApiError.badRequest('INVALID_COUNTRY', 'That country is not enabled in this local build.');
  }

  const compact = input.trim().replace(/[\s().-]/g, '');
  if (!compact) {
    throw ApiError.badRequest('INVALID_PHONE', 'Enter a phone number.');
  }
  if (compact.length > 24) {
    throw ApiError.badRequest('INVALID_PHONE', 'That phone number is too long.');
  }

  let candidate = compact;
  if (candidate.startsWith('00')) {
    candidate = `+${candidate.slice(2)}`;
  }

  // The upstream CLI assumes Indonesia for 08... input. For other countries,
  // require an explicit international prefix so we never guess the wrong region.
  if (!candidate.startsWith('+')) {
    if (countryCode === 'ID' && candidate.startsWith('0')) {
      candidate = `+62${candidate.slice(1)}`;
    } else if (countryCode === 'ID' && candidate.startsWith('62')) {
      candidate = `+${candidate}`;
    } else {
      throw ApiError.badRequest(
        'INVALID_PHONE',
        'Use international format beginning with + and the country code (for example +628123456789).',
      );
    }
  }

  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    throw ApiError.badRequest('INVALID_PHONE', 'That does not look like a valid international phone number.');
  }

  const parsed = parsePhoneNumberFromString(candidate);
  if (!parsed || !parsed.isValid()) {
    throw ApiError.badRequest(
      'INVALID_PHONE',
      'The phone number failed validation. Check the country code and number of digits.',
    );
  }

  return parsed.number;
}

export function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 6) return '*'.repeat(digits.length || 0);
  const prefix = phone.startsWith('+') ? phone.slice(0, 4) : phone.slice(0, 3);
  return `${prefix}****${digits.slice(-2)}`;
}

export function assertE164(phone) {
  if (typeof phone !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw ApiError.badRequest('INVALID_PHONE', 'Phone number must be in E.164 format.');
  }
  return phone;
}

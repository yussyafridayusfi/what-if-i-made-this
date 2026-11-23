import { describe, expect, it } from 'vitest';

import {
  formatBytes,
  formatDateTime,
  formatRelative,
  maskPhone,
  pluralize,
  titleCase,
} from '../utils/format.js';

describe('maskPhone', () => {
  it('hides the middle of the number', () => {
    expect(maskPhone('+628123456789')).toBe('+628••••89');
  });

  it('returns a placeholder for missing values', () => {
    expect(maskPhone(null)).toBe('—');
    expect(maskPhone('')).toBe('—');
  });
});

describe('pluralize', () => {
  it('picks singular and plural forms', () => {
    expect(pluralize(1, 'row')).toBe('1 row');
    expect(pluralize(3, 'row')).toBe('3 rows');
    expect(pluralize(2, 'entry', 'entries')).toBe('2 entries');
  });
});

describe('titleCase', () => {
  it('splits snake_case and dashes', () => {
    expect(titleCase('phone_lookup')).toBe('Phone Lookup');
    expect(titleCase('batch')).toBe('Batch');
  });
});

describe('formatBytes', () => {
  it('formats the common upload sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
  });
});

describe('date formatting', () => {
  it('never throws for null or malformed input', () => {
    expect(formatDateTime(null)).toBe('Not available');
    expect(formatRelative('not-a-date')).toBe('not-a-date');
  });
});

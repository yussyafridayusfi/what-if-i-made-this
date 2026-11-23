import { describe, expect, it } from 'vitest';

import { parsePhoneCsv, publicCsvPreview, resultsToCsv } from '../src/utils/csv.js';
import { ApiError } from '../src/utils/ApiError.js';

const DEFAULTS = { maxRows: 100, maxBytes: 1024 * 1024 };

function buffer(text) {
  return Buffer.from(text, 'utf8');
}

describe('parsePhoneCsv', () => {
  it('uses the detected phone column and skips the header row', () => {
    const parsed = parsePhoneCsv(
      buffer('name,phone,notes\nAlice,08123456789,friend\nBob,08123456780,other\n'),
      DEFAULTS,
    );
    expect(parsed.hasHeader).toBe(true);
    expect(parsed.phoneColumn).toBe(1);
    expect(parsed.totalRows).toBe(2);
    expect(parsed.validRows).toBe(2);
    expect(parsed.rows[0].phone).toBe('+628123456789');
    expect(parsed.rows[0].rowNumber).toBe(2);
  });

  it('supports Indonesian "nomor" headers and phone_number variants', () => {
    const byNomor = parsePhoneCsv(buffer('nomor\n08123456789\n'), DEFAULTS);
    expect(byNomor.validRows).toBe(1);
    const bySnake = parsePhoneCsv(buffer('phone_number\n08123456780\n'), DEFAULTS);
    expect(bySnake.validRows).toBe(1);
    const byJoined = parsePhoneCsv(buffer('PhoneNumber\n08123456781\n'), DEFAULTS);
    expect(byJoined.validRows).toBe(1);
  });

  it('falls back to the first column when no known header exists', () => {
    const parsed = parsePhoneCsv(buffer('08123456789\n08123456780\n'), DEFAULTS);
    expect(parsed.hasHeader).toBe(false);
    expect(parsed.validRows).toBe(2);
    expect(parsed.rows[0].rowNumber).toBe(1);
  });

  it('marks invalid rows as failed without discarding valid rows', () => {
    const parsed = parsePhoneCsv(buffer('phone\n08123456789\nnot-a-number\n08123456780\n'), DEFAULTS);
    expect(parsed.validRows).toBe(2);
    expect(parsed.invalidRows).toBe(1);
    expect(parsed.rows[1].valid).toBe(false);
    expect(parsed.rows[1].error).toBeTruthy();
  });

  it('flags duplicates against the first occurrence', () => {
    const parsed = parsePhoneCsv(buffer('phone\n08123456789\n08123456789\n'), DEFAULTS);
    expect(parsed.duplicateRows).toBe(1);
    expect(parsed.rows[1].duplicateOf).toBe(1);
  });

  it('enforces the row limit with a dedicated error', () => {
    const csv = `phone\n${Array.from({ length: 4 }, (_, i) => `0812345670${i}`).join('\n')}\n`;
    try {
      parsePhoneCsv(buffer(csv), { ...DEFAULTS, maxRows: 3 });
      expect.fail('should reject too many rows');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error.code).toBe('TOO_MANY_ROWS');
    }
  });

  it('enforces the byte limit', () => {
    try {
      parsePhoneCsv(buffer('phone\n08123456789\n'), { ...DEFAULTS, maxBytes: 4 });
      expect.fail('should reject oversized upload');
    } catch (error) {
      expect(error.code).toBe('FILE_TOO_LARGE');
    }
  });

  it('rejects empty uploads and header-only files', () => {
    expect(() => parsePhoneCsv(buffer(''), DEFAULTS)).toThrow(/empty/i);
    expect(() => parsePhoneCsv(buffer('phone\n'), DEFAULTS)).toThrow(/header but no/i);
  });

  it('handles BOM and quoted values', () => {
    const withBom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), buffer('phone,notes\n08123456789,"a,b"\n')]);
    const parsed = parsePhoneCsv(withBom, DEFAULTS);
    expect(parsed.validRows).toBe(1);
  });
});

describe('publicCsvPreview', () => {
  it('truncates long lists and sets truncated=true', () => {
    const csv = `phone\n${Array.from({ length: 15 }, (_, i) => `0812345670${i}`).join('\n')}\n`;
    const preview = publicCsvPreview(parsePhoneCsv(buffer(csv), DEFAULTS), 10);
    expect(preview.rows).toHaveLength(10);
    expect(preview.truncated).toBe(true);
    expect(preview.totalRows).toBe(15);
  });
});

describe('resultsToCsv', () => {
  it('escapes commas, quotes, and newlines', () => {
    const csv = resultsToCsv([
      { phone: '+628123456789', status: 'ok', displayName: 'A, "b"', tags: ['x', 'y'], tagCount: 2 },
      { phone: '+62', status: 'error', error: 'line\nbreak' },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('phone,status,displayName,tagCount,tags,error');
    expect(lines[1]).toBe('+628123456789,ok,"A, ""b""",2,x|y,');
    // The multi-line error must stay quoted within its own CSV record line.
    expect(lines[2]).toBe('+62,error,,,,"line\nbreak"');
    expect(csv.endsWith('\r\n')).toBe(true);
  });
});

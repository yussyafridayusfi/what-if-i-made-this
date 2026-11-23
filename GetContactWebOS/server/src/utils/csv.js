import { parse } from 'csv-parse/sync';
import { ApiError } from './ApiError.js';
import { normalizePhone, maskPhone } from './phone.js';

const PHONE_HEADERS = new Set(['phone', 'phone_number', 'phonenumber', 'nomor']);

export function parsePhoneCsv(buffer, { maxRows, maxBytes, country = 'ID' } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.badRequest('EMPTY_FILE', 'The uploaded CSV is empty.');
  }
  if (maxBytes && buffer.length > maxBytes) {
    throw ApiError.badRequest('FILE_TOO_LARGE', `The CSV exceeds the ${Math.round(maxBytes / 1024)} KB limit.`);
  }

  let records;
  try {
    records = parse(buffer, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      max_record_size: 4096,
    });
  } catch (error) {
    throw ApiError.badRequest('INVALID_CSV', `The CSV could not be parsed: ${error.message}`);
  }

  if (!records.length) {
    throw ApiError.badRequest('EMPTY_FILE', 'The CSV does not contain any rows.');
  }

  const firstRow = records[0].map((value) => String(value ?? '').trim());
  const normalizedHeaders = firstRow.map((value) => value.toLowerCase());
  const headerIndex = normalizedHeaders.findIndex((value) => PHONE_HEADERS.has(value));
  const hasHeader = headerIndex >= 0;
  const phoneColumn = hasHeader ? headerIndex : 0;
  const dataRows = hasHeader ? records.slice(1) : records;

  if (dataRows.length === 0) {
    throw ApiError.badRequest('EMPTY_FILE', 'The CSV has a header but no phone number rows.');
  }
  if (maxRows && dataRows.length > maxRows) {
    throw ApiError.badRequest('TOO_MANY_ROWS', `This build allows at most ${maxRows} rows per batch.`);
  }

  const seen = new Map();
  const rows = dataRows.map((record, index) => {
    const raw = String(record[phoneColumn] ?? '').trim();
    const rowId = String(index + 1);
    if (!raw) {
      return { rowId, rowNumber: index + (hasHeader ? 2 : 1), raw: '', phone: null, masked: null, valid: false, error: 'Phone number is empty.' };
    }
    if (raw.length > 40) {
      return { rowId, rowNumber: index + (hasHeader ? 2 : 1), raw, phone: null, masked: maskPhone(raw), valid: false, error: 'Phone number is too long.' };
    }
    try {
      const phone = normalizePhone(raw, country);
      const duplicateOf = seen.get(phone);
      if (duplicateOf === undefined) seen.set(phone, index + 1);
      return {
        rowId,
        rowNumber: index + (hasHeader ? 2 : 1),
        raw,
        phone,
        masked: maskPhone(phone),
        valid: true,
        duplicateOf: duplicateOf ?? null,
        error: null,
      };
    } catch (error) {
      return {
        rowId,
        rowNumber: index + (hasHeader ? 2 : 1),
        raw,
        phone: null,
        masked: maskPhone(raw),
        valid: false,
        error: error.message || 'Invalid phone number.',
      };
    }
  });

  return {
    headers: firstRow,
    hasHeader,
    phoneColumn,
    totalRows: rows.length,
    validRows: rows.filter((row) => row.valid).length,
    invalidRows: rows.filter((row) => !row.valid).length,
    duplicateRows: rows.filter((row) => row.duplicateOf).length,
    rows,
  };
}

export function publicCsvPreview(parsed, limit = 20) {
  return {
    headers: parsed.headers,
    hasHeader: parsed.hasHeader,
    phoneColumn: parsed.phoneColumn,
    totalRows: parsed.totalRows,
    validRows: parsed.validRows,
    invalidRows: parsed.invalidRows,
    duplicateRows: parsed.duplicateRows,
    rows: parsed.rows.slice(0, limit),
    truncated: parsed.rows.length > limit,
  };
}

export function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  if (/[",\r\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function resultsToCsv(rows) {
  const header = ['phone', 'status', 'displayName', 'tagCount', 'tags', 'error'];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        escapeCsvValue(row.phone || row.raw || ''),
        escapeCsvValue(row.status || ''),
        escapeCsvValue(row.displayName || ''),
        escapeCsvValue(row.tagCount ?? ''),
        escapeCsvValue(Array.isArray(row.tags) ? row.tags.join('|') : row.tags || ''),
        escapeCsvValue(row.error || ''),
      ].join(','),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

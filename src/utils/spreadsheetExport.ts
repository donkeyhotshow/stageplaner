/**
 * Spreadsheet-safe encoders shared by downloadable CSV and clipboard TSV exports.
 * Text values are neutralized before they reach spreadsheet formula parsers.
 */
export function sanitizeSpreadsheetText(value: string): string {
  const normalized = value.replace(/\u0000/g, '');
  return /^[\s\u0000-\u001f]*[=+\-@]/.test(normalized) ? `'${normalized}` : normalized;
}

export function encodeCsvField(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const safe = sanitizeSpreadsheetText(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

export function encodeCsvRow(values: Array<string | number>): string {
  return values.map(encodeCsvField).join(',');
}

export function encodeTsvField(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const safe = sanitizeSpreadsheetText(value);
  return safe.replace(/[\t\r\n]+/g, ' ').replace(/"/g, '""');
}

export function encodeTsvRow(values: Array<string | number>): string {
  return values.map(encodeTsvField).join('\t');
}

export function sanitizeExportFilename(value: string): string {
  const safe = value
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/[. ]+$/g, '')
    .slice(0, 100);
  return safe || 'stagecraft_project';
}

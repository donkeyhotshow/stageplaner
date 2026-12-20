import assert from 'node:assert/strict';
import {
  encodeCsvField,
  encodeCsvRow,
  encodeTsvRow,
  sanitizeExportFilename,
  sanitizeSpreadsheetText,
} from '../utils/spreadsheetExport';

assert.equal(encodeCsvField('plain'), '"plain"');
assert.equal(encodeCsvField('He said "go"'), '"He said ""go"""');
assert.equal(encodeCsvField('line 1\nline 2'), '"line 1\nline 2"');
assert.equal(encodeCsvField('=1+1'), '"\'=1+1"');
assert.equal(encodeCsvField('  @SUM(A1:A2)'), '"\'  @SUM(A1:A2)"');
assert.equal(encodeCsvField('-5'), '"\'-5"');
assert.equal(encodeCsvField(15), '15');
assert.equal(encodeCsvField(Number.NaN), '');
assert.equal(
  encodeCsvRow([1, 'Сцена "А"', 'рядок 1\nрядок 2']),
  '1,"Сцена ""А""","рядок 1\nрядок 2"'
);

assert.equal(encodeTsvRow([1, 'A\tB', 'C\nD', '+cmd']), '1\tA B\tC D\t\'+cmd');
assert.equal(encodeTsvRow(['He said \"go\"']), 'He said \"go\"');
assert.equal(sanitizeSpreadsheetText('=1'), '\'=1');
assert.equal(sanitizeSpreadsheetText('ordinary text'), 'ordinary text');
assert.equal(sanitizeExportFilename('План: вистави/А?'), 'План__вистави_А_');
assert.equal(sanitizeExportFilename('...'), 'stagecraft_project');

console.log('✓ spreadsheetExport tests passed');

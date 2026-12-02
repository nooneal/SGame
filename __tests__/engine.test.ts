import { parseGameFile } from '../src/domain/dataImport';
import { applyInput, indicatorForLevel, selectDataString } from '../src/domain/excitement';
import * as XLSX from 'xlsx';

const source = [
  { input_type: 'SHORT_TAP', min_level: 0, max_level: 25, data_string: 'low exact' },
  { input_type: 'SHORT_TAP', min_level: 26, max_level: 50, data_string: 'moderate exact' },
  { input_type: 'LONG_PRESS', intensity: 'PEAK', data_string: 'peak exact' },
  { input_type: 'SWIPE', min_level: 0, max_level: 100, data_string: 'swipe exact' },
];

test('updates the level by the default gesture rules and clamps it', () => {
  expect(applyInput(20, 'SHORT_TAP')).toBe(23);
  expect(applyInput(45, 'LONG_PRESS')).toBe(53);
  expect(applyInput(2, 'SWIPE')).toBe(0);
  expect(applyInput(98, 'LONG_PRESS')).toBe(100);
});

test('returns the exact text for the input and new level range', () => {
  const rows = parseGameFile('data.json', JSON.stringify(source));
  expect(selectDataString(rows, 'SHORT_TAP', 25)).toBe('low exact');
  expect(selectDataString(rows, 'SHORT_TAP', 26)).toBe('moderate exact');
  expect(selectDataString(rows, 'LONG_PRESS', 100)).toBe('peak exact');
  expect(selectDataString(rows, 'SWIPE', 40)).toBe('swipe exact');
  expect(selectDataString(rows, 'LONG_PRESS', 20)).toBeNull();
});

test('reads CSV with range columns and preserves the phrase string', () => {
  const rows = parseGameFile(
    'sheet.csv',
    'input_type,min_level,max_level,data_string\nSHORT_TAP,26,50,  exact phrase  ',
  );
  expect(selectDataString(rows, 'SHORT_TAP', 40)).toBe('  exact phrase  ');
});

test('parses a real XLSX workbook with the official SheetJS package', () => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['input_type', 'min_level', 'max_level', 'data_string'],
    ['SHORT_TAP', 0, 25, 'Workbook phrase'],
  ]);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  const content = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });

  const rows = parseGameFile('sample.xlsx', content);
  expect(rows).toHaveLength(1);
  expect(selectDataString(rows, 'SHORT_TAP', 10)).toBe('Workbook phrase');
});

test('shows the correct visual intensity bands', () => {
  expect(indicatorForLevel(0)).toContain('[LOW]');
  expect(indicatorForLevel(25)).toContain('[LOW]');
  expect(indicatorForLevel(26)).toContain('[MODERATE]');
  expect(indicatorForLevel(51)).toContain('[INTENSE]');
  expect(indicatorForLevel(76)).toContain('[PEAK]');
});

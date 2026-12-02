import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { GameRow, GestureInput, IntensityBand } from './excitement';

const normalizeKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s\-./]+/g, '_')
    .replace(/[^\p{L}\p{N}_]/gu, '')
    .replace(/^_+|_+$/g, '');

const aliases = {
  input: ['input_type', 'gesture', 'action', 'trigger', 'input', 'type', 'الحركة', 'نوع_الحركة', 'نوع_المدخل', 'المحفز'],
  min: ['min_level', 'level_min', 'from_level', 'minimum', 'min', 'من_مستوى', 'مستوى_ادنى', 'الحد_الادنى'],
  max: ['max_level', 'level_max', 'to_level', 'maximum', 'max', 'الى_مستوى', 'مستوى_اعلى', 'الحد_الاعلى'],
  range: ['level_range', 'range', 'level_band', 'intensity', 'category', 'band', 'الشدة', 'الفئة', 'النطاق', 'المستوى'],
  data: ['data_string', 'result', 'text', 'output', 'content', 'phrase', 'string', 'النتيجة', 'النص', 'العبارة', 'المحتوى'],
} as const;

function valueFor(row: Record<string, unknown>, candidates: readonly string[]) {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const found = entries.find(([key]) => normalizeKey(key) === normalizeKey(candidate));
    if (found) return found[1];
  }
  return undefined;
}

function parseInput(value: unknown): GestureInput | null {
  const key = normalizeKey(String(value ?? '')).replace(/_/g, '');
  if (['shorttap', 'tap', 'singletap', 'نقرة', 'نقرةقصيرة', 'لمسة'].includes(key)) return 'SHORT_TAP';
  if (['longpress', 'presshold', 'hold', 'ضغطمطول', 'لمسمطولة'].includes(key)) return 'LONG_PRESS';
  if (['swipe', 'drag', 'سحب', 'تمرير'].includes(key)) return 'SWIPE';
  return null;
}

function numeric(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(String(value ?? '').trim());
  return Number.isFinite(parsed) && String(value ?? '').trim() !== '' ? parsed : null;
}

function bandBounds(value: unknown): { min: number; max: number; band: IntensityBand } | null {
  const text = String(value ?? '').trim();
  const key = normalizeKey(text).replace(/_/g, '');
  const range = text.match(/^\s*(\d{1,3})\s*[-–—]\s*(\d{1,3})\s*$/);
  if (range) {
    const min = Math.max(0, Math.min(100, Number(range[1])));
    const max = Math.max(min, Math.min(100, Number(range[2])));
    const band: IntensityBand = max <= 25 ? 'LOW' : max <= 50 ? 'MODERATE' : max <= 75 ? 'INTENSE' : 'PEAK';
    return { min, max, band };
  }
  if (['low', 'lowintensity', 'منخفض', 'منخفضة'].includes(key)) return { min: 0, max: 25, band: 'LOW' };
  if (['moderate', 'medium', 'moderateintensity', 'متوسط', 'متوسطة', 'معتدل'].includes(key)) return { min: 26, max: 50, band: 'MODERATE' };
  if (['intense', 'high', 'highintensity', 'شديد', 'شديدة', 'مرتفع', 'مرتفعة'].includes(key)) return { min: 51, max: 75, band: 'INTENSE' };
  if (['peak', 'maximum', 'ذروة', 'اقصى', 'الأقصى'].includes(key)) return { min: 76, max: 100, band: 'PEAK' };
  return null;
}

export function rowsFromObjects(source: Record<string, unknown>[]): GameRow[] {
  const rows: GameRow[] = [];
  for (const item of source) {
    const inputType = parseInput(valueFor(item, aliases.input));
    const data = valueFor(item, aliases.data);
    if (!inputType || data === undefined || data === null || String(data) === '') continue;

    const rawMin = numeric(valueFor(item, aliases.min));
    const rawMax = numeric(valueFor(item, aliases.max));
    const band = bandBounds(valueFor(item, aliases.range));
    const minLevel = Math.max(0, Math.min(100, rawMin ?? band?.min ?? 0));
    const maxLevel = Math.max(minLevel, Math.min(100, rawMax ?? band?.max ?? 100));
    const intensity = band?.band;
    rows.push({ inputType, minLevel, maxLevel, intensity, dataString: String(data) });
  }
  return rows;
}

function rowsFromWorkbook(base64: string): GameRow[] {
  const workbook = XLSX.read(base64, { type: 'base64', cellDates: false });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) throw new Error('ملف Excel لا يحتوي على ورقة عمل.');
  const sheet = workbook.Sheets[firstSheet];
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
    blankrows: false,
  });
  return rowsFromObjects(records);
}

export function parseGameFile(fileName: string, content: string): GameRow[] {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  let rows: GameRow[];
  if (['xlsx', 'xls', 'xlsm', 'xlsb'].includes(extension)) {
    rows = rowsFromWorkbook(content);
  } else if (extension === 'csv' || extension === 'tsv') {
    const parsed = Papa.parse<Record<string, unknown>>(content, {
      header: true,
      skipEmptyLines: 'greedy',
      delimiter: extension === 'tsv' ? '\t' : '',
      transformHeader: header => header.replace(/^\uFEFF/, '').trim(),
    });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(parsed.errors[0].message);
    }
    rows = rowsFromObjects(parsed.data);
  } else if (extension === 'json') {
    const json: unknown = JSON.parse(content);
    const records = Array.isArray(json)
      ? json
      : typeof json === 'object' && json !== null && Array.isArray((json as { rows?: unknown }).rows)
        ? (json as { rows: unknown[] }).rows
        : null;
    if (!records || records.some(item => typeof item !== 'object' || item === null)) {
      throw new Error('يجب أن يحتوي JSON على مصفوفة صفوف أو خاصية rows.');
    }
    rows = rowsFromObjects(records as Record<string, unknown>[]);
  } else {
    throw new Error('الصيغ المدعومة: Excel وCSV وTSV وJSON.');
  }

  if (rows.length === 0) {
    throw new Error('لم أجد صفوفًا صالحة. راجعي أعمدة input_type وdata_string ونطاق المستوى.');
  }
  return rows;
}

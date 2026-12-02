export type GestureInput = 'SHORT_TAP' | 'LONG_PRESS' | 'SWIPE';
export type IntensityBand = 'LOW' | 'MODERATE' | 'INTENSE' | 'PEAK';

export type GameRow = {
  inputType: GestureInput;
  minLevel: number;
  maxLevel: number;
  intensity?: IntensityBand;
  dataString: string;
};

export const DEFAULT_RULES: Record<GestureInput, number> = {
  SHORT_TAP: 3,
  LONG_PRESS: 8,
  SWIPE: -5,
};

export const INPUT_LABELS: Record<GestureInput, string> = {
  SHORT_TAP: 'نقرة قصيرة',
  LONG_PRESS: 'ضغط مطوّل',
  SWIPE: 'سحب',
};

export function intensityForLevel(level: number): IntensityBand {
  if (level <= 25) return 'LOW';
  if (level <= 50) return 'MODERATE';
  if (level <= 75) return 'INTENSE';
  return 'PEAK';
}

export function indicatorForLevel(level: number): string {
  const band = intensityForLevel(level);
  if (band === 'LOW') return '[LEVEL: 0-25] [LOW]';
  if (band === 'MODERATE') return '[LEVEL: 26-50] [MODERATE]';
  if (band === 'INTENSE') return '[LEVEL: 51-75] [INTENSE]';
  return '[LEVEL: 76-100] [PEAK]';
}

export function applyInput(level: number, input: GestureInput): number {
  return Math.max(0, Math.min(100, level + DEFAULT_RULES[input]));
}

export function findMatchingRow(
  rows: GameRow[],
  input: GestureInput,
  level: number,
): GameRow | undefined {
  return rows.find(
    row =>
      row.inputType === input &&
      level >= row.minLevel &&
      level <= row.maxLevel,
  );
}

export function selectDataString(
  rows: GameRow[],
  input: GestureInput,
  level: number,
): string | null {
  return findMatchingRow(rows, input, level)?.dataString ?? null;
}

export const CUSTOM_PRICING_KEYS = {
  unitPriceSqm: 'customUnitPriceSqm',
  durationDays: 'customDurationDays',
  laborHours: 'customLaborHours',
  laborTotal: 'customLaborTotal',
} as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeRateKey(value: string): string {
  return value.trim().toLowerCase();
}

export function readOptionalPositiveNumber(
  diagnostic: Record<string, unknown> | null | undefined,
  key: string,
): number | undefined {
  const value = diagnostic?.[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return value;
}

export function distributeDurationDays(
  totalDays: number,
  stages: Array<{ id: string; durationDays: number | null }>,
): Array<{ id: string; durationDays: number }> {
  if (!stages.length) return [];

  const weights = stages.map((stage) => Math.max(1, stage.durationDays ?? 1));
  const weightSum = weights.reduce((acc, value) => acc + value, 0);
  const totalHundredths = Math.round(Math.max(0, totalDays) * 100);
  const rawShares = weights.map((weight) => (totalHundredths * weight) / weightSum);
  const shares = rawShares.map(Math.floor);
  let remainder = totalHundredths - shares.reduce((sum, value) => sum + value, 0);
  const order = rawShares
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let index = 0; index < order.length && remainder > 0; index += 1, remainder -= 1) {
    shares[order[index]!.index] = shares[order[index]!.index]! + 1;
  }

  return stages.map((stage, index) => ({
    id: stage.id,
    durationDays: shares[index]! / 100,
  }));
}

/** Split a money amount without losing or creating cents. */
export function distributeCurrencyAmount(total: number, count: number): number[] {
  if (count <= 0) return [];
  const totalMinor = Math.round(Math.max(0, total) * 100);
  const baseMinor = Math.floor(totalMinor / count);
  const remainder = totalMinor - baseMinor * count;
  return Array.from({ length: count }, (_, index) => (baseMinor + (index < remainder ? 1 : 0)) / 100);
}

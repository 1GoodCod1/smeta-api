import type { EstimateMeasurementUnit } from '../../../prisma/estimates/estimate-measurement-units';

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function guessUnit(key: string): EstimateMeasurementUnit {
  if (key.endsWith('Cost')) return 'MDL';
  if (key.endsWith('M3') || key.includes('Volume')) return 'm³';
  if (key.endsWith('M2') || key.endsWith('Area') || key.includes('Area')) return 'm²';
  if (key.endsWith('Cm')) return 'cm';
  if (key.endsWith('Km')) return 'km';
  if (key.endsWith('M') || key.includes('Length') || key.includes('LinearM')) return 'm';
  if (key.endsWith('Capacity')) return 'kWh';
  if (key.endsWith('Hours') || key.includes('Hours')) return 'ore';
  if (key.endsWith('Kg') || key.endsWith('kg')) return 'kg';
  return 'buc';
}

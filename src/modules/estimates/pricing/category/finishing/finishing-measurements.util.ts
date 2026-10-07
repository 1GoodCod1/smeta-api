import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';

const FINISHING_QUANTITY_KEYS = [
  'demolitionArea',
  'preparationArea',
  'plasterArea',
  'partitionArea',
  'puttyArea',
  'paintArea',
  'decorativePlasterArea',
  'wallpaperArea',
  'ceilingArea',
  'drywallArea',
  'stretchCeilingArea',
  'waterproofingArea',
  'tileArea',
  'screedArea',
  'flooringArea',
  'parquetArea',
  'baseboardLengthM',
  'doorSlopeLengthM',
  'cleaningArea',
] as const;

/** Every finishing quantity is entered explicitly by the estimator. */
export function deriveFinisajMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  void plan2d;
  void overrides;

  for (const key of FINISHING_QUANTITY_KEYS) {
    measurements[key] = Math.max(0, readNumber(diagnostic, key) ?? 0);
  }

  return measurements;
}

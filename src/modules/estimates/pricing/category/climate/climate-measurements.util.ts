import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';

function nonNegative(
  source: Record<string, unknown> | null | undefined,
  key: string,
): number {
  return Math.max(0, readNumber(source, key) ?? 0);
}

/**
 * Climate quantities are intentionally never derived from rooms, plan points or another
 * field. The estimator measures and enters every commercial quantity explicitly.
 */
export function deriveClimaMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  void plan2d;
  void overrides;

  measurements.inspectionHours = nonNegative(diagnostic, 'inspectionHours');
  measurements.routeLengthM = nonNegative(diagnostic, 'routeLengthM');
  measurements.wallCoreDrillingCount = nonNegative(diagnostic, 'wallCoreDrillingCount');
  measurements.indoorUnitCount = nonNegative(diagnostic, 'indoorUnitCount');
  measurements.outdoorUnitCount = nonNegative(diagnostic, 'outdoorUnitCount');
  measurements.drainLengthM = nonNegative(diagnostic, 'drainLengthM');
  measurements.pumpCount = nonNegative(diagnostic, 'pumpCount');
  measurements.heightWorkHours = nonNegative(diagnostic, 'heightWorkHours');
  measurements.commissioningCount = nonNegative(diagnostic, 'commissioningCount');
  measurements.maintenanceCount = nonNegative(diagnostic, 'maintenanceCount');

  return measurements;
}

import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { readClimateProject } from './climate-project';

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

  const project = readClimateProject(diagnostic?.climateProject);
  if (project) {
    measurements.inspectionHours = project.inspectionHours;
    measurements.travelKm = project.outsideCityKm;
    measurements.routeLengthM = 0;
    measurements.wallCoreDrillingCount = 0;
    measurements.indoorUnitCount = 0;
    measurements.outdoorUnitCount = 0;
    measurements.drainLengthM = 0;
    measurements.pumpCount = 0;
    measurements.heightWorkHours = 0;
    measurements.commissioningCount = 0;
    measurements.maintenanceCount = 0;
    measurements.additionalRefrigerantKg = 0;
    measurements.climateSystemCount = project.systems.length;
    for (const system of project.systems) {
      if (system.installationIncluded) {
        measurements.indoorUnitCount += system.indoorUnitCount;
        measurements.outdoorUnitCount += system.outdoorUnitCount;
      }
      measurements.pumpCount += system.pumpCount;
      measurements.commissioningCount += system.commissioningCount;
      measurements.maintenanceCount += system.maintenanceCount;
      measurements.additionalRefrigerantKg += system.additionalRefrigerantKg;
      for (const route of system.routes) {
        measurements.routeLengthM += route.refrigerantLengthM;
        measurements.drainLengthM += route.drainLengthM;
        measurements.wallCoreDrillingCount += route.wallCoreDrillingCount;
        measurements.heightWorkHours += route.heightWorkHours;
      }
    }
    for (const key of ['inspectionHours','travelKm','routeLengthM','wallCoreDrillingCount','indoorUnitCount','outdoorUnitCount','drainLengthM','pumpCount','heightWorkHours','commissioningCount','maintenanceCount','additionalRefrigerantKg'] as const) {
      measurements[key] = Math.round(measurements[key] * 100) / 100;
    }
    return measurements;
  }

  measurements.inspectionHours = nonNegative(diagnostic, 'inspectionHours');
  measurements.travelKm = nonNegative(diagnostic, 'travelKm');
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

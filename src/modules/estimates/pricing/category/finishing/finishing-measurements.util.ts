import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { FINISHING_WORK_QTY_KEYS, readFinishingProject } from './finishing-project';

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
  'jointTapeLengthM',
  'frameProfileLengthM',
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

  const project = readFinishingProject(diagnostic?.finishingProject);
  if (project) {
    for (const key of FINISHING_QUANTITY_KEYS) measurements[key] = 0;
    for (const work of project.rooms.flatMap((room) => room.works)) {
      measurements[FINISHING_WORK_QTY_KEYS[work.type]] += work.quantity;
    }
    measurements.finishingRoomCount = project.rooms.length;
    measurements.finishingMeasuredWallAreaM2 = project.rooms.reduce((sum, room) => sum + room.wallAreaM2, 0);
    measurements.finishingMeasuredFloorAreaM2 = project.rooms.reduce((sum, room) => sum + room.floorAreaM2, 0);
    measurements.finishingMeasuredCeilingAreaM2 = project.rooms.reduce((sum, room) => sum + room.ceilingAreaM2, 0);
    return measurements;
  }

  for (const key of FINISHING_QUANTITY_KEYS) {
    measurements[key] = Math.max(0, readNumber(diagnostic, key) ?? 0);
  }

  return measurements;
}

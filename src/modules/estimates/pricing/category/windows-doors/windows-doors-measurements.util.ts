import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';

function positiveNumber(
  record: Record<string, unknown> | null | undefined,
  key: string,
): number | undefined {
  const value = readNumber(record, key);
  return value != null && value > 0 ? value : undefined;
}

function enabledModules(record: Record<string, unknown> | null | undefined): ReadonlySet<string> {
  const raw = record?.enabledWorkModules;
  return new Set(Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []);
}

export function deriveOknaDveriMeasurements(
  _plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  _overrides?: unknown,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const modules = enabledModules(diagnostic);

  measurements.measurementQty = modules.has('measurement') ? 1 : 0;
  measurements.oldWindowCount = modules.has('removal')
    ? positiveNumber(diagnostic, 'oldWindowCount') ?? 0
    : 0;
  measurements.oldDoorCount = modules.has('removal')
    ? positiveNumber(diagnostic, 'oldDoorCount') ?? 0
    : 0;
  measurements.disposalQty = modules.has('disposal')
    ? positiveNumber(diagnostic, 'disposalQty') ?? 0
    : 0;

  measurements.windowCount = modules.has('windows')
    ? positiveNumber(diagnostic, 'windowCount') ?? 0
    : 0;
  measurements.doorCount = modules.has('doors')
    ? positiveNumber(diagnostic, 'doorCount') ?? 0
    : 0;

  measurements.sealingLengthM = modules.has('sealing')
    ? positiveNumber(diagnostic, 'sealingLengthM') ?? 0
    : 0;
  measurements.foamTubes = modules.has('sealing')
    ? positiveNumber(diagnostic, 'foamTubes') ?? 0
    : 0;
  measurements.warmTapeLengthM = modules.has('warm_installation')
    ? positiveNumber(diagnostic, 'warmTapeLengthM') ?? 0
    : 0;

  measurements.interiorSillLengthM = modules.has('interior_sills')
    ? positiveNumber(diagnostic, 'interiorSillLengthM') ?? 0
    : 0;
  measurements.exteriorSillLengthM = modules.has('exterior_sills')
    ? positiveNumber(diagnostic, 'exteriorSillLengthM') ?? 0
    : 0;
  measurements.interiorSlopeArea = modules.has('slopes')
    ? positiveNumber(diagnostic, 'interiorSlopeArea') ?? 0
    : 0;
  measurements.mosquitoNetCount = modules.has('nets')
    ? positiveNumber(diagnostic, 'mosquitoNetCount') ?? 0
    : 0;
  measurements.adjustmentUnits = modules.has('adjustment')
    ? positiveNumber(diagnostic, 'adjustmentUnits') ?? 0
    : 0;

  return measurements;
}

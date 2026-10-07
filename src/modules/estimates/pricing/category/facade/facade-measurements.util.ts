import type { Plan2dData } from '../../plan2d.types';
import { round2 } from '../../../estimate.constants';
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

export function deriveFatadeMeasurements(
  _plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  _overrides?: unknown,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const modules = enabledModules(diagnostic);
  const facadeArea = positiveNumber(diagnostic, 'facadeArea') ?? 0;

  measurements.facadeArea = facadeArea;
  measurements.preparationArea = modules.has('preparation') ? facadeArea : 0;

  const scaffoldingArea = modules.has('scaffolding')
    ? positiveNumber(diagnostic, 'scaffoldingArea') ?? 0
    : 0;
  measurements.scaffoldingArea = scaffoldingArea;
  measurements.scaffoldingAssemblyArea = scaffoldingArea;
  measurements.scaffoldingDisassemblyArea = scaffoldingArea;

  measurements.oldPlasterArea = modules.has('facade_demolition')
    ? positiveNumber(diagnostic, 'oldPlasterArea') ?? 0
    : 0;
  measurements.repairArea = modules.has('repairs')
    ? positiveNumber(diagnostic, 'repairArea') ?? 0
    : 0;

  const insulationThicknessCm = positiveNumber(diagnostic, 'insulationThicknessCm') ?? 0;
  measurements.insulationThicknessCm = insulationThicknessCm;
  measurements.insulationArea = modules.has('insulation') ? facadeArea : 0;
  measurements.insulationVolumeM3 = modules.has('insulation')
    ? round2(facadeArea * insulationThicknessCm / 100)
    : 0;
  measurements.dowelQty = modules.has('insulation')
    ? positiveNumber(diagnostic, 'dowelQty') ?? 0
    : 0;

  measurements.meshArea = modules.has('mesh')
    ? positiveNumber(diagnostic, 'meshArea') ?? 0
    : 0;
  measurements.windowSlopeLengthM = modules.has('slopes')
    ? positiveNumber(diagnostic, 'windowSlopeLengthM') ?? 0
    : 0;
  measurements.decorativePlasterArea = modules.has('decorative_plaster')
    ? positiveNumber(diagnostic, 'decorativePlasterArea') ?? 0
    : 0;
  measurements.paintingArea = modules.has('painting')
    ? positiveNumber(diagnostic, 'paintingArea') ?? 0
    : 0;
  measurements.basePlinthArea = modules.has('plinth')
    ? positiveNumber(diagnostic, 'basePlinthArea') ?? 0
    : 0;
  measurements.exteriorSillLengthM = modules.has('window_sills')
    ? positiveNumber(diagnostic, 'exteriorSillLengthM') ?? 0
    : 0;
  measurements.facadeDripEdgeLengthM = modules.has('facade_drip_edge')
    ? positiveNumber(diagnostic, 'facadeDripEdgeLengthM') ?? 0
    : 0;
  measurements.handoverQty = modules.has('handover') ? 1 : 0;

  return measurements;
}

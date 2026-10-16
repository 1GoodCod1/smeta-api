import type { Plan2dData } from '../../plan2d.types';
import { round2 } from '../../../estimate.constants';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import { aggregateFacadeDowelQty, aggregateFacadeWorkQuantity, effectiveFacadeAreas, FACADE_WORK_QTY_KEYS, readFacadeProject } from './facade-project';

const FACADE_QUANTITY_KEYS = [
  'scaffoldingArea', 'oldPlasterArea', 'preparationArea', 'repairArea', 'insulationArea',
  'meshArea', 'windowSlopeLengthM', 'decorativePlasterArea', 'paintingArea', 'basePlinthArea',
  'exteriorSillLengthM', 'facadeDripEdgeLengthM',
] as const;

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
  const project = readFacadeProject(diagnostic?.facadeProject);
  if (project) {
    for (const key of FACADE_QUANTITY_KEYS) measurements[key] = 0;
    measurements.facadeArea = 0;
    measurements.insulationVolumeM3 = 0;
    measurements.dowelQty = 0;

    for (const zone of project.zones) {
      const areas = effectiveFacadeAreas(zone);
      measurements.facadeArea += areas.netAreaM2;
      const insulationArea = zone.works
        .filter((work) => work.type === 'insulation' && work.scope !== 'project')
        .reduce((sum, work) => sum + work.quantity, 0);
      measurements.insulationVolumeM3 += insulationArea * zone.insulationThicknessCm / 100;
    }
    measurements.dowelQty = aggregateFacadeDowelQty(project);
    for (const type of Object.keys(FACADE_WORK_QTY_KEYS) as Array<keyof typeof FACADE_WORK_QTY_KEYS>) {
      measurements[FACADE_WORK_QTY_KEYS[type]] = aggregateFacadeWorkQuantity(project, type);
    }

    for (const key of ['facadeArea', ...FACADE_QUANTITY_KEYS, 'insulationVolumeM3', 'dowelQty'] as const) {
      measurements[key] = round2(measurements[key]);
    }
    const insulationArea = measurements.insulationArea;
    const missingThickness = project.zones.some((zone) => zone.works.some((work) => work.type === 'insulation' && work.quantity > 0) && zone.insulationThicknessCm <= 0);
    measurements.insulationThicknessCm = missingThickness || insulationArea <= 0
      ? 0
      : round2(measurements.insulationVolumeM3 / insulationArea * 100);
    measurements.scaffoldingAssemblyArea = measurements.scaffoldingArea;
    measurements.scaffoldingDisassemblyArea = measurements.scaffoldingArea;
    measurements.handoverQty = project.handoverIncluded ? 1 : 0;
    measurements.facadeZoneCount = project.zones.length;
    return measurements;
  }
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

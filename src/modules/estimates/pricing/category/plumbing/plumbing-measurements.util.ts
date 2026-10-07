import type { Plan2dData } from '../../plan2d.types';
import { readNumber, readBoolean, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';

export function deriveSantehnikaMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  void plan2d;
  void overrides;

  const pipeLengthM = Math.max(0, readNumber(diagnostic, 'pipeLengthM') ?? 0);
  const drainLengthM = Math.max(0, readNumber(diagnostic, 'drainLengthM') ?? 0);
  const replacePipes = readBoolean(diagnostic, 'replacePipes');
  const drainReplacement = readBoolean(diagnostic, 'drainReplacement');
  const isNewConstruction = readBoolean(diagnostic, 'isNewConstruction');
  const wallChasingM = readNumber(diagnostic, 'wallChasingM') ?? 0;

  measurements.pipeLengthM = pipeLengthM;
  measurements.pipeLengthMLabor = pipeLengthM;
  measurements.pipeReplaceLengthM = !isNewConstruction && replacePipes ? pipeLengthM : 0;
  measurements.fittingsQty = Math.ceil(pipeLengthM * 0.8);
  measurements.waterConnectionCount = Math.max(0, readNumber(diagnostic, 'waterConnectionCount') ?? 0);

  measurements.drainLengthM = drainLengthM;
  measurements.drainLengthMLabor = drainLengthM;
  measurements.drainReplaceLengthM = !isNewConstruction && drainReplacement ? drainLengthM : 0;
  measurements.drainConnectionCount = Math.max(0, readNumber(diagnostic, 'drainConnectionCount') ?? 0);
  measurements.riserReplacementCount = Math.max(0, readNumber(diagnostic, 'riserReplacementCount') ?? 0);

  measurements.waterHeaterCount = Math.max(0, readNumber(diagnostic, 'waterHeaterCount') ?? 0);
  measurements.filterSystemCount = Math.max(0, readNumber(diagnostic, 'filterSystemCount') ?? 0);
  measurements.toiletCount = Math.max(0, readNumber(diagnostic, 'toiletCount') ?? 0);
  measurements.basinCount = Math.max(0, readNumber(diagnostic, 'basinCount') ?? 0);
  measurements.showerBathCount = Math.max(0, readNumber(diagnostic, 'showerBathCount') ?? 0);
  measurements.mixerCount = Math.max(0, readNumber(diagnostic, 'mixerCount') ?? 0);
  measurements.applianceConnectionCount = Math.max(0, readNumber(diagnostic, 'applianceConnectionCount') ?? 0);
  measurements.wallChasingM = wallChasingM > 0 ? wallChasingM : 0;
  measurements.plumbingTestCount = 1;

  return measurements;
}

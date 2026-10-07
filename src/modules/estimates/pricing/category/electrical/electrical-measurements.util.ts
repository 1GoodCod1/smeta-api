import type { Plan2dData } from '../../plan2d.types';
import { readNumber, readBoolean, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';

function nonNegative(
  source: Record<string, unknown> | null | undefined,
  key: string,
): number {
  return Math.max(0, readNumber(source, key) ?? 0);
}

export function deriveElektrikaMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  void plan2d;
  void overrides;

  const isNewConstruction = readBoolean(diagnostic, 'isNewConstruction');
  const cableReplace = readBoolean(diagnostic, 'cableReplace');
  const cableLengthM = nonNegative(diagnostic, 'cableLengthM');

  measurements.cableLengthM = cableLengthM;
  measurements.cableLengthMLabor = cableLengthM;
  measurements.cableReplaceLengthM = !isNewConstruction && cableReplace ? cableLengthM : 0;
  measurements.wallChasingM = isNewConstruction ? 0 : nonNegative(diagnostic, 'wallChasingM');
  measurements.coreDrillingCount = nonNegative(diagnostic, 'coreDrillingCount');

  measurements.socketCount = nonNegative(diagnostic, 'socketCount');
  measurements.switchCount = nonNegative(diagnostic, 'switchCount');
  measurements.lightPointCount = nonNegative(diagnostic, 'lightPointCount');
  measurements.junctionBoxCount = nonNegative(diagnostic, 'junctionBoxCount');
  measurements.electricPoints =
    measurements.socketCount + measurements.switchCount + measurements.lightPointCount;

  measurements.dedicatedLinesCount = nonNegative(diagnostic, 'dedicatedLinesCount');
  measurements.lowVoltageLineCount = measurements.dedicatedLinesCount;

  measurements.panelCount = nonNegative(diagnostic, 'panelCount');
  measurements.panelModules = measurements.panelCount > 0
    ? nonNegative(diagnostic, 'panelModules')
    : 0;
  measurements.stabilizerCount = nonNegative(diagnostic, 'stabilizerCount');
  measurements.smartHomeCount = nonNegative(diagnostic, 'smartHomeCount');
  measurements.groundingCount = nonNegative(diagnostic, 'groundingCount');

  // These fixed quantities are activated only by their respective work modules.
  measurements.projectUnits = 1;
  measurements.testingUnits = 1;

  return measurements;
}

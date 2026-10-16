import type { Plan2dData } from '../../plan2d.types';
import { readNumber, readBoolean, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { readElectricalProject } from './electrical-project';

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

  const project = readElectricalProject(diagnostic?.electricalProject);
  if (project) {
    const devices = project.rooms.flatMap((room) => room.devices);
    const count = (type: string) => devices
      .filter((device) => device.type === type && device.includeInstallation)
      .reduce((sum, device) => sum + device.count, 0);
    const circuitsCarryLengths = project.circuits.some((circuit) => circuit.lengthM > 0 || circuit.chasingLengthM > 0 || circuit.demolitionLengthM > 0);
    const cableLength = circuitsCarryLengths
      ? project.circuits.reduce((sum, circuit) => sum + circuit.lengthM, 0)
      : project.measuredCableLengthM;
    const chasingLength = circuitsCarryLengths
      ? project.circuits.reduce((sum, circuit) => sum + circuit.chasingLengthM, 0)
      : project.measuredChasingLengthM;
    const demolitionLength = circuitsCarryLengths
      ? project.circuits.reduce((sum, circuit) => sum + circuit.demolitionLengthM, 0)
      : project.demolitionLengthM;
    const dedicatedDevices = devices
      .filter((device) => device.dedicatedLine)
      .reduce((sum, device) => sum + device.count, 0);
    const dedicatedCircuits = project.circuits.filter((circuit) => circuit.purpose === 'dedicated').length;

    measurements.cableLengthM = cableLength;
    measurements.cableLengthMLabor = cableLength;
    // Structured projects contain measured quantities; do not silently suppress them
    // based on a broad work type selected by the estimator.
    measurements.cableReplaceLengthM = demolitionLength;
    measurements.wallChasingM = chasingLength;
    measurements.coreDrillingCount = project.coreDrillingCount;
    measurements.socketCount = count('socket');
    measurements.switchCount = count('switch');
    measurements.lightPointCount = count('light');
    measurements.junctionBoxCount = count('junction_box');
    measurements.electricPoints = measurements.socketCount + measurements.switchCount + measurements.lightPointCount;
    measurements.dedicatedLinesCount = circuitsCarryLengths ? dedicatedCircuits : dedicatedDevices;
    measurements.lowVoltageLineCount = measurements.dedicatedLinesCount;
    measurements.panelCount = project.panelCount;
    measurements.panelModules = project.panelCount > 0 ? project.panelModules : 0;
    measurements.stabilizerCount = project.stabilizerCount;
    measurements.smartHomeCount = count('internet_tv');
    measurements.groundingCount = project.groundingCount;
    measurements.projectUnits = project.includeDocumentation ? 1 : 0;
    const hasWork = cableLength > 0 || chasingLength > 0 || demolitionLength > 0 || project.coreDrillingCount > 0
      || project.panelCount > 0 || project.panelModules > 0 || project.stabilizerCount > 0 || project.groundingCount > 0
      || devices.some((device) => device.count > 0) || project.circuits.length > 0;
    measurements.testingUnits = project.includeTesting && hasWork ? 1 : 0;
    measurements.electricalDeclaredLoadKw = devices.reduce((sum, device) => sum + device.powerKw * device.count, 0);
    measurements.electricalContractedPowerKw = project.contractedPowerKw;
    return measurements;
  }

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

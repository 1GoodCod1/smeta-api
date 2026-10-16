import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { readSolarProject, solarAcPowerKw, solarBatteryUsableKwh, solarDcPowerKwp } from './solar-project';

const FIELDS_BY_MODULE = {
  survey: ['surveyHours', 'roofInspectionHours'],
  engineering: ['designHours', 'singleLineDiagramCount'],
  permits: ['permitApplicationCount', 'gridFileCount'],
  mounting_structure: ['mountingRailLengthM', 'roofAnchorCount', 'ballastSupportCount'],
  panels: ['panelCount', 'solarPanelSupplyCost'],
  optimizers: ['optimizerCount', 'microinverterCount'],
  inverters: ['stringInverterCount', 'hybridInverterCount', 'inverterSupplyCost'],
  batteries: ['batteryModuleCount', 'batteryCapacityKwh', 'batterySupplyCost'],
  dc_cabling: ['dcCableLengthM', 'connectorPairCount', 'dcStringCount'],
  ac_cabling: ['acCableLengthM'],
  protection: ['dcProtectionPanelCount', 'acProtectionPanelCount', 'surgeProtectionDeviceCount'],
  grounding: ['groundingConductorLengthM', 'groundingElectrodeCount'],
  grid_connection: ['bidirectionalMeterCount', 'gridConnectionCount'],
  monitoring: ['monitoringGatewayCount', 'smartMeterCount'],
  commissioning: ['electricalTestHours', 'commissioningHours'],
  handover: ['documentationSetCount', 'trainingHours'],
  ev_charger: ['evChargerCount', 'evCableLengthM'],
  logistics: ['transportTripCount', 'craneHours', 'liftingEquipmentHours'],
} as const;

function positiveNumber(
  record: Record<string, unknown> | null | undefined,
  key: string,
): number {
  const value = readNumber(record, key);
  return value != null && value > 0 ? value : 0;
}

function enabledModules(record: Record<string, unknown> | null | undefined): ReadonlySet<string> {
  const raw = record?.enabledWorkModules;
  return new Set(Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []);
}

/**
 * Solar quantities are commercial measurements. Nothing is inferred from plan
 * points, panel counts, roof types or another field: the estimator enters every
 * quantity from the project, supplier quote and site survey.
 */
export function derivePanouriSolareMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const project = readSolarProject(diagnostic?.solarProject);
  if (project) {
    measurements.solarProjectZoneCount = project.zones.length;
    measurements.solarProjectPanelCount = project.panels.reduce((sum, item) => sum + item.count, 0);
    measurements.solarProjectInverterCount = project.inverters.reduce((sum, item) => sum + item.count, 0);
    measurements.solarProjectStringCount = project.strings.length;
    measurements.solarProjectDcPowerKwp = solarDcPowerKwp(project);
    measurements.solarProjectAcPowerKw = solarAcPowerKw(project);
    measurements.solarProjectBatteryUsableKwh = solarBatteryUsableKwh(project);
    return measurements;
  }
  const enabled = enabledModules(diagnostic);
  void plan2d;
  void overrides;

  for (const [moduleKey, fieldKeys] of Object.entries(FIELDS_BY_MODULE)) {
    const active = enabled.has(moduleKey);
    for (const fieldKey of fieldKeys) {
      measurements[fieldKey] = active ? positiveNumber(diagnostic, fieldKey) : 0;
    }
  }

  return measurements;
}

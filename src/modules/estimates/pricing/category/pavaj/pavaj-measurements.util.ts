import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { pavingProjectMeasurements, readPavingProject } from './paving-project';

export const PAVING_FIELDS_BY_MODULE = {
  removal: ['oldPavingRemovalAreaM2', 'oldConcreteRemovalAreaM2', 'removalWasteM3'],
  excavation: ['mechanicalExcavationM3', 'manualExcavationM3', 'soilHaulageM3', 'subgradePreparationAreaM2', 'pavingHaulageCost'],
  geotextile: ['geotextileAreaM2'],
  gravel: ['gravelSupplyVolumeM3', 'gravelCompactionVolumeM3'],
  sand: ['beddingSandVolumeM3', 'sandScreedingAreaM2'],
  concrete_base: ['concreteBaseFormworkM2', 'concreteBaseConcreteM3', 'concreteBaseRebarKg'],
  borders: ['borderLengthM', 'borderConcreteM3'],
  paving: ['pavementAreaM2', 'paverSupplyAreaM2', 'paverCutLengthM', 'pavingMaterialQuoteCost'],
  steps: ['stepsLengthM', 'stepFoundationConcreteM3', 'stepCount'],
  drainage: ['drainageChannelLengthM', 'drainOutletCount', 'drainageConcreteM3'],
  manholes: ['manholeAdjustmentCount', 'manholeReplacementCount'],
  compaction: ['jointSandAreaM2', 'finalCompactionAreaM2', 'cleaningAreaM2', 'handoverHours', 'compactionEquipmentCost'],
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
 * Paving quantities are taken from project plans, on-site measurements and supplier offers.
 * When modules are enabled, exact quantities are transferred directly into measurements.
 * Disabled modules evaluate to 0 to prevent stale quantities from entering calculations.
 */
export function derivePavajMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  _overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const project = readPavingProject(diagnostic?.pavingProject);
  if (project) {
    for (const fieldKeys of Object.values(PAVING_FIELDS_BY_MODULE)) {
      for (const fieldKey of fieldKeys) measurements[fieldKey] = 0;
    }
    Object.assign(measurements, pavingProjectMeasurements(project));

    // These legacy lump-sum supplier fields remain readable for saved estimates,
    // but the structured project never derives or invents them.
    const projectModules = new Set(project.zones.flatMap((zone) => zone.enabledModules));
    measurements.pavingHaulageCost = projectModules.has('excavation') ? positiveNumber(diagnostic, 'pavingHaulageCost') : 0;
    measurements.pavingMaterialQuoteCost = projectModules.has('paving') ? positiveNumber(diagnostic, 'pavingMaterialQuoteCost') : 0;
    measurements.compactionEquipmentCost = projectModules.has('compaction') ? positiveNumber(diagnostic, 'compactionEquipmentCost') : 0;
    return measurements;
  }
  const enabled = enabledModules(diagnostic);
  void plan2d;

  for (const [moduleKey, fieldKeys] of Object.entries(PAVING_FIELDS_BY_MODULE)) {
    const active = enabled.has(moduleKey);
    for (const fieldKey of fieldKeys) {
      measurements[fieldKey] = active ? positiveNumber(diagnostic, fieldKey) : 0;
    }
  }

  return measurements;
}

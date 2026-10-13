import type { EstimateBlueprintConfig } from '../../../../../prisma/estimates/estimate-blueprint-config.types';
import { mergeEnabledWorkModulesIntoDiagnostic } from './work-modules.util';

export const GLOBAL_PLAN_DERIVED_QTY_KEYS = new Set<string>([
  'baseArea', 'wallHeight', 'storyCount', 'roofSlope', 'facadeArea', 'scaffoldingArea',
  'totalFloorArea', 'roomCount', 'plumbingPoints', 'electricPoints', 'panelCount',
  'acUnits', 'networkPoints', 'apCount', 'cameraCount', 'rackCount', 'inverterCount',
  'batteryCount', 'windowCount', 'doorCount', 'cabinetCount', 'wardrobeCount',
  'pavementArea', 'borderLengthM',
]);

export function buildSampleDiagnosticAnswers(config: EstimateBlueprintConfig, slug?: string): Record<string, unknown> {
  const diagnostic: Record<string, unknown> = {};
  for (const field of config.customFields ?? []) {
    if (field.type === 'boolean') diagnostic[field.key] = true;
    else if (field.type === 'number') {
      const min = field.validation?.min;
      diagnostic[field.key] = typeof field.defaultValue === 'number' && field.defaultValue > 0
        ? field.defaultValue
        : typeof min === 'number' && min > 0 ? min : 1;
    } else if (field.type === 'select') {
      diagnostic[field.key] = field.options?.[0] ?? field.defaultValue ?? '';
    } else diagnostic[field.key] = field.defaultValue ?? 'sample';
  }
  if (slug === 'santehnika') {
    diagnostic.plumbingProject = {
      version: 1,
      mode: 'professional',
      objectType: 'apartment',
      workType: 'replacement',
      locality: 'Chișinău',
      outsideCityKm: 1,
      waterSource: 'central',
      sewerType: 'central',
      hotWaterSource: 'central',
      includeTesting: true,
      includeFlushing: true,
      zones: [{
        id: 'sample-zone',
        name: 'Baie',
        type: 'bathroom',
        fixtures: [{ id: 'sample-fixture', type: 'basin', count: 1, includeInstallation: true, includeConnections: true, includeMixer: true }],
        routes: [
          { id: 'sample-water', system: 'cold', material: 'ppr', diameterMm: 20, lengthM: 1, demolitionLengthM: 1, fittingsCount: 1, installation: 'concealed', wallMaterial: 'brick' },
          { id: 'sample-drain', system: 'drain', material: 'pvc', diameterMm: 50, lengthM: 1, demolitionLengthM: 1, fittingsCount: 0, installation: 'exposed', wallMaterial: 'none' },
        ],
      }],
    };
  }
  return mergeEnabledWorkModulesIntoDiagnostic(diagnostic, config);
}

export function collectResolvableQtyKeys(
  config: EstimateBlueprintConfig,
  derivedMeasurementKeys: Iterable<string>,
): Set<string> {
  const keys = new Set<string>(derivedMeasurementKeys);
  for (const field of config.customFields ?? []) keys.add(field.key);
  for (const question of config.diagnosticQuestions) {
    keys.add(question.key);
    if (question.affectsKey) keys.add(question.affectsKey);
  }
  for (const module of config.workModules ?? []) {
    for (const key of module.fieldKeys) keys.add(key);
    for (const key of module.requiresQtyKeys ?? []) keys.add(key);
  }
  for (const key of GLOBAL_PLAN_DERIVED_QTY_KEYS) keys.add(key);
  return keys;
}

export function findOrphanPricingQtyKeys(
  _slug: string,
  config: EstimateBlueprintConfig,
  derivedMeasurementKeys: Iterable<string>,
): string[] {
  const resolvable = collectResolvableQtyKeys(config, derivedMeasurementKeys);
  return [...new Set(config.pricingRules.filter((rule) => !resolvable.has(rule.qtyKey)).map((rule) => rule.qtyKey))];
}

export function formatOrphanQtyKeyReport(slug: string, orphans: string[]): string {
  return `Blueprint "${slug}" has orphan qtyKeys: ${orphans.join(', ')}`;
}

export type DerivedMultiplierBridge = { multiplierKey: string; viaQtyKey: string };

export function collectPricingMeasurementKeys(config: EstimateBlueprintConfig): Set<string> {
  const keys = new Set<string>();
  for (const rule of config.pricingRules ?? []) {
    keys.add(rule.qtyKey);
    if (rule.laborUnitPriceMultiplierKey) keys.add(rule.laborUnitPriceMultiplierKey);
    if (rule.materialUnitPriceMultiplierKey) keys.add(rule.materialUnitPriceMultiplierKey);
  }
  return keys;
}

export function findUnusedDerivedMultipliers(
  config: EstimateBlueprintConfig,
  multiplierKeys: string[],
  bridges: DerivedMultiplierBridge[] = [],
): string[] {
  const used = collectPricingMeasurementKeys(config);
  for (const bridge of bridges) if (used.has(bridge.viaQtyKey)) used.add(bridge.multiplierKey);
  return multiplierKeys.filter((key) => !used.has(key));
}

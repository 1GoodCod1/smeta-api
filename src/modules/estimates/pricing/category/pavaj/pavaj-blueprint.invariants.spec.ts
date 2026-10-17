import { pavajBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/pavaj.blueprint';
import { CATEGORY_BLUEPRINTS } from '../../../../../../prisma/estimates/estimate-blueprints/registry';
import { PRICING_MODIFIERS } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';

const MODULE_KEYS = [
  'removal',
  'excavation',
  'geotextile',
  'gravel',
  'sand',
  'concrete_base',
  'borders',
  'paving',
  'steps',
  'drainage',
  'manholes',
  'compaction',
];

describe('pavaj blueprint invariants', () => {
  it('preserves the 12 existing checkbox keys and keeps every checkbox off by default', () => {
    expect(pavajBlueprint.workModules?.map((module) => module.key)).toEqual(MODULE_KEYS);
    expect(pavajBlueprint.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
  });

  it('uses explicit estimator quantities and no unreachable plan configuration', () => {
    expect(pavajBlueprint.planPointTypes).toEqual([]);
    expect(pavajBlueprint.siteFloorApplicable).toBe(false);
    expect(pavajBlueprint.pricingRules.every((rule) => !rule.wastePct)).toBe(true);
    expect(pavajBlueprint.pricingRules.every((rule) => !rule.laborUnitPriceMultiplierKey)).toBe(true);
    expect(pavajBlueprint.pricingRules.every((rule) => !rule.materialUnitPriceMultiplierKey)).toBe(true);
    expect(pavajBlueprint.pricingRules.every((rule) => rule.unitPrice === 0)).toBe(true);
    expect(PRICING_MODIFIERS.some((modifier) => modifier.categorySlug === 'pavaj')).toBe(false);
  });

  it('does not expose obsolete inferred-quantity fields', () => {
    const obsolete = [
      'pavementArea',
      'oldSurfaceRemovalArea',
      'baseLayerCm',
      'gravelLayerCm',
      'sandLayerCm',
      'geotextileRequired',
      'concreteBaseArea',
      'drainageRequired',
      'vehicleLoad',
      'patternComplexity',
      'manholeCount',
    ];
    const keys = new Set(pavajBlueprint.customFields?.map((field) => field.key));

    expect(obsolete.filter((key) => keys.has(key))).toEqual([]);
  });

  it('assigns every quantity and actual cost to its owning checkbox', () => {
    const config = CATEGORY_BLUEPRINTS.pavaj;
    const fields = new Set(config.customFields?.map((field) => field.key));

    for (const module of config.workModules ?? []) {
      expect(module.fieldKeys.every((key) => fields.has(key))).toBe(true);
      expect(module.requiresQtyKeys?.every((key) => module.fieldKeys.includes(key))).toBe(true);
    }

    expect(config.pricingRules.find((rule) => rule.qtyKey === 'pavingMaterialQuoteCost')?.moduleKey).toBe('paving');
    expect(config.pricingRules.find((rule) => rule.qtyKey === 'pavingHaulageCost')?.moduleKey).toBe('excavation');
    expect(config.pricingRules.find((rule) => rule.qtyKey === 'compactionEquipmentCost')?.moduleKey).toBe('compaction');
  });

  it('warns only about measurable inconsistencies, not a guessed perimeter', () => {
    const diagnostic = {
      enabledWorkModules: ['excavation', 'gravel', 'borders', 'paving', 'compaction'],
      materialIncluded: true,
    };
    const warnings = runSanityChecks(
      'pavaj',
      {
        pavementAreaM2: 100,
        paverSupplyAreaM2: 95,
        borderLengthM: 10,
        borderConcreteM3: 0,
        gravelSupplyVolumeM3: 10,
        gravelCompactionVolumeM3: 12,
        subgradePreparationAreaM2: 80,
        finalCompactionAreaM2: 90,
      },
      diagnostic,
      CATEGORY_BLUEPRINTS.pavaj,
    );
    const keys = warnings.map((warning) => warning.key);

    expect(keys).toEqual(expect.arrayContaining([
      'paverSupplyDeficit',
      'bordersMissingConcrete',
      'gravelSupplyBelowCompacted',
      'subgradeAreaBelowPaving',
      'finalCompactionBelowPaving',
    ]));
    expect(keys).not.toContain('bordersTooShort');
  });

  it('flags double material entry and conflicting base layers', () => {
    const warnings = runSanityChecks(
      'pavaj',
      { pavementAreaM2: 40, paverSupplyAreaM2: 42 },
      {
        enabledWorkModules: ['paving', 'concrete_base', 'gravel'],
        materialIncluded: true,
        pavingMaterialQuoteCost: 15000,
        pavingProject: {
          version: 1,
          zones: [{
            id: 'z1',
            name: 'Zona',
            usage: 'car',
            areaSource: 'measurement',
            enabledModules: ['concrete_base', 'gravel', 'paving'],
            quantities: { pavementAreaM2: 40, paverSupplyAreaM2: 42 },
          }],
        },
      },
      CATEGORY_BLUEPRINTS.pavaj,
    );
    const keys = warnings.map((warning) => warning.key);
    expect(keys).toContain('pavingDoubleMaterialRisk');
    expect(keys).toContain('pavingConflictingBaseLayers');
  });
});

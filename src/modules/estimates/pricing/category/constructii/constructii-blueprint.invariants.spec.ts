import { CATEGORY_BLUEPRINTS } from '../../../../../../prisma/estimates/estimate-blueprints/registry';

const config = CATEGORY_BLUEPRINTS.constructii;

describe('constructii blueprint invariants', () => {
  it('starts fully empty and has no room-plan or floor dependency', () => {
    expect(config.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
    expect(config.siteFloorApplicable).toBe(false);
    expect(config.planPointTypes).toEqual([]);
    expect(config.professionalProfile?.usesRoomPlan).toBe(false);
  });

  it('covers the structural workflow with professional depth', () => {
    expect(config.workModules?.length).toBe(24);
    expect((config.customFields ?? []).length).toBeGreaterThanOrEqual(80);
    const modules = new Set((config.workModules ?? []).map((module) => module.key));
    for (const key of [
      'engineering',
      'site_setup',
      'demolition',
      'excavation',
      'foundations',
      'piles',
      'basement',
      'waterproofing',
      'drainage',
      'ground_floor',
      'concrete_frame',
      'slabs',
      'precast',
      'masonry',
      'stairs',
      'retaining_walls',
      'roof_structure',
      'rough_utilities',
      'quality_control',
      'equipment',
      'logistics',
      'handover',
    ]) {
      expect(modules.has(key)).toBe(true);
    }
  });

  it('removes generic area formulas, booleans and hidden multipliers', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'builtArea',
      'storyCount',
      'foundationType',
      'wallMaterial',
      'slabType',
      'excavationVolumeM3',
      'concreteVolumeM3',
      'rebarKg',
      'masonryVolumeM3',
      'roofIncluded',
      'utilitiesIncluded',
      'projectDocumentation',
      'mepSubcontractCost',
    ]) {
      expect(keys.has(key)).toBe(false);
    }
    for (const item of config.pricingRules) {
      expect(item.wastePct).toBeUndefined();
      expect(item.laborUnitPriceMultiplierKey).toBeUndefined();
      expect(item.materialUnitPriceMultiplierKey).toBeUndefined();
      if (!(config.professionalProfile?.supplierCostKeys ?? []).includes(item.qtyKey)) {
        expect(item.unitPrice).toBe(0);
      }
    }
    expect(config.accessDifficultyImpact?.appliesToMaterial).not.toBe(true);
  });

  it('uses semantic units for every professional field', () => {
    for (const field of config.customFields ?? []) {
      if (field.key.endsWith('Cost')) expect(field.unit).toBe('MDL');
      else if (field.key.endsWith('Hours')) expect(field.unit).toBe('ore');
      else if (field.key.endsWith('M2')) expect(field.unit).toBe('m²');
      else if (field.key.endsWith('M3')) expect(field.unit).toBe('m³');
      else if (field.key.endsWith('LengthM')) expect(field.unit).toBe('m');
      else if (field.key.endsWith('Kg')) expect(field.unit).toBe('kg');
      else expect(field.unit).toBe('buc');
    }
  });

  it('assigns each input to exactly one owning module', () => {
    for (const field of config.customFields ?? []) {
      const owners = (config.workModules ?? []).filter((module) => module.fieldKeys.includes(field.key));
      expect(owners.map((module) => module.key)).toHaveLength(1);
    }
  });

  it('separates material and labor for installed structural resources', () => {
    for (const qtyKey of [
      'foundationFormworkAreaM2',
      'foundationConcreteM3',
      'foundationRebarKg',
      'pileLengthM',
      'basementWallConcreteM3',
      'horizontalWaterproofingM2',
      'perimeterDrainLengthM',
      'groundFloorConcreteM3',
      'frameConcreteM3',
      'slabConcreteM3',
      'precastSlabAreaM2',
      'exteriorMasonryM3',
      'stairConcreteM3',
      'retainingWallConcreteM3',
      'roofStructuralSteelKg',
      'siteWaterPipeLengthM',
    ]) {
      const kinds = new Set(
        config.pricingRules.filter((rule) => rule.qtyKey === qtyKey).map((rule) => rule.kind),
      );
      expect(kinds).toEqual(new Set(['material', 'labor']));
    }
  });

  it('keeps actual costs inside the modules that consume them', () => {
    const expectedOwners: Record<string, string> = {
      siteLogisticsCost: 'site_setup',
      constructionEquipmentCost: 'equipment',
      specialistSubcontractCost: 'quality_control',
    };

    for (const [key, owner] of Object.entries(expectedOwners)) {
      const fieldOwner = config.workModules?.find((module) => module.fieldKeys.includes(key));
      const costRule = config.pricingRules.find((item) => item.qtyKey === key);
      expect(fieldOwner?.key).toBe(owner);
      expect(costRule?.moduleKey).toBe(owner);
    }
  });
});

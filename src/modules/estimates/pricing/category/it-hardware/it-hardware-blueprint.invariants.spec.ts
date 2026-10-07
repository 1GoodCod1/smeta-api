import { CATEGORY_BLUEPRINTS } from '../../../../../../prisma/estimates/estimate-blueprints/registry';

const config = CATEGORY_BLUEPRINTS['it-hardware'];

describe('it-hardware blueprint invariants', () => {
  it('starts with every module disabled and no irrelevant floor input', () => {
    expect(config.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
    expect(config.siteFloorApplicable).toBe(false);
  });

  it('contains explicit core PC component quantities', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'cpuCount',
      'motherboardCount',
      'ramModuleCount',
      'gpuCount',
      'nvmeSsdCount',
      'sataSsdCount',
      'hddCount',
      'psuCount',
      'caseCount',
      'cpuCoolerCount',
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  it('removes aggregated and automatically inferred legacy fields', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'deviceCount',
      'deviceType',
      'assemblyCount',
      'upgradeCount',
      'osType',
      'peripheralType',
      'warrantyMonths',
      'dataMediaCost',
    ]) {
      expect(keys.has(key)).toBe(false);
    }
  });

  it('does not use hidden waste or price multipliers', () => {
    for (const item of config.pricingRules) {
      expect(item.wastePct).toBeUndefined();
      expect(item.laborUnitPriceMultiplierKey).toBeUndefined();
      expect(item.materialUnitPriceMultiplierKey).toBeUndefined();
    }
  });

  it('uses count units for equipment and MDL for actual costs', () => {
    for (const item of config.pricingRules) {
      expect(item.unit).toBe(item.qtyKey.endsWith('Cost') ? 'MDL' : 'buc');
    }
  });

  it('keeps every professional cost in its owning module', () => {
    const expectedOwners: Record<string, string> = {
      replacementPartsCost: 'repair',
      softwareLicensesCost: 'software',
      itEquipmentLogisticsCost: 'logistics',
    };

    for (const [key, owner] of Object.entries(expectedOwners)) {
      const fieldOwner = config.workModules?.find((module) => module.fieldKeys.includes(key));
      const costRule = config.pricingRules.find((item) => item.qtyKey === key);
      expect(fieldOwner?.key).toBe(owner);
      expect(costRule?.moduleKey).toBe(owner);
    }
  });
});

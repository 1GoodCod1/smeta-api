import { CATEGORY_BLUEPRINTS } from '../../../../../../prisma/estimates/estimate-blueprints/registry';

const config = CATEGORY_BLUEPRINTS['it-web'];

describe('it-web blueprint invariants', () => {
  it('starts with every module disabled and no floor input', () => {
    expect(config.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
    expect(config.siteFloorApplicable).toBe(false);
  });

  it('models pages, screens, backend and product features explicitly', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'staticPageCount',
      'dynamicScreenCount',
      'uiScreenCount',
      'apiEndpointCount',
      'databaseEntityCount',
      'authFlowCount',
      'contentTypeCount',
      'paymentGatewayCount',
      'externalIntegrationCount',
      'qaHours',
      'environmentCount',
      'supportHours',
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  it('removes generic booleans, shared page fallbacks and complexity multipliers', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'projectScope',
      'pagesCount',
      'designPagesCount',
      'frontendPagesCount',
      'backendComplexity',
      'hasCMS',
      'hasEcommerce',
      'multilingual',
      'customDesign',
      'slaRequired',
    ]) {
      expect(keys.has(key)).toBe(false);
    }
    for (const item of config.pricingRules) {
      expect(item.wastePct).toBeUndefined();
      expect(item.laborUnitPriceMultiplierKey).toBeUndefined();
      expect(item.materialUnitPriceMultiplierKey).toBeUndefined();
    }
  });

  it('uses hours for time and pieces for countable deliverables', () => {
    for (const item of config.pricingRules) {
      if (item.qtyKey.endsWith('Cost')) expect(item.unit).toBe('MDL');
      else if (item.qtyKey.endsWith('Hours')) expect(item.unit).toBe('ore');
      else expect(item.unit).toBe('buc');
    }
  });

  it('keeps professional costs in the module that consumes them', () => {
    const expectedOwners: Record<string, string> = {
      thirdPartyLicensesCost: 'integrations',
      hostingSetupCost: 'deployment',
      contentProductionCost: 'content',
    };

    for (const [key, owner] of Object.entries(expectedOwners)) {
      const fieldOwner = config.workModules?.find((module) => module.fieldKeys.includes(key));
      const costRule = config.pricingRules.find((item) => item.qtyKey === key);
      expect(fieldOwner?.key).toBe(owner);
      expect(costRule?.moduleKey).toBe(owner);
    }
  });
});

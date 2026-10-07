import { oknaDveriBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/okna-dveri.blueprint';

describe('okna-dveri blueprint invariants', () => {
  it('starts with every work module disabled', () => {
    expect(oknaDveriBlueprint.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
  });

  it('does not show a floor field that is superseded by explicit access difficulty', () => {
    expect(oknaDveriBlueprint.siteFloorApplicable).toBe(false);
  });

  it('does not modify estimator prices with hidden installation coefficients', () => {
    const hiddenAdjustments = oknaDveriBlueprint.pricingRules.flatMap((rule) => [
      rule.wastePct,
      rule.laborUnitPriceMultiplierKey,
      rule.materialUnitPriceMultiplierKey,
    ]).filter((value) => value != null);

    expect(hiddenAdjustments).toEqual([]);
    expect(oknaDveriBlueprint.accessDifficultyImpact?.appliesToMaterial).not.toBe(true);
  });

  it('removes obsolete switches and derived-average fields', () => {
    const keys = new Set((oknaDveriBlueprint.customFields ?? []).map((field) => field.key));
    for (const obsolete of ['installationType', 'oldFrameRemoval', 'sillCount']) {
      expect(keys.has(obsolete)).toBe(false);
    }
  });

  it('uses physical units matching every quantity', () => {
    const expectedUnits: Record<string, string> = {
      measurementQty: 'buc',
      oldWindowCount: 'buc',
      oldDoorCount: 'buc',
      disposalQty: 'buc',
      windowCount: 'buc',
      doorCount: 'buc',
      foamTubes: 'buc',
      sealingLengthM: 'm',
      warmTapeLengthM: 'm',
      interiorSillLengthM: 'm',
      exteriorSillLengthM: 'm',
      interiorSlopeArea: 'm²',
      mosquitoNetCount: 'buc',
      adjustmentUnits: 'buc',
    };

    for (const rule of oknaDveriBlueprint.pricingRules) {
      expect(rule.unit).toBe(expectedUnits[rule.qtyKey]);
    }
  });

  it.each([
    ['windows', 'windowCount'],
    ['doors', 'doorCount'],
    ['warm_installation', 'warmTapeLengthM'],
    ['interior_sills', 'interiorSillLengthM'],
    ['exterior_sills', 'exteriorSillLengthM'],
    ['slopes', 'interiorSlopeArea'],
    ['nets', 'mosquitoNetCount'],
  ])('has material and labor for %s / %s', (moduleKey, qtyKey) => {
    const kinds = oknaDveriBlueprint.pricingRules
      .filter((rule) => rule.moduleKey === moduleKey && rule.qtyKey === qtyKey)
      .map((rule) => rule.kind);

    expect(kinds).toContain('material');
    expect(kinds).toContain('labor');
  });
});

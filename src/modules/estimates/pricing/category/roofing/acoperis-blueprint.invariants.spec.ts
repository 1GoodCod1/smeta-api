import { acoperisBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/acoperis.blueprint';

describe('acoperis blueprint invariants', () => {
  it('starts with every roofing work module disabled', () => {
    expect(acoperisBlueprint.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
  });

  it('does not alter estimator prices or quantities with hidden coefficients', () => {
    const hiddenAdjustments = acoperisBlueprint.pricingRules.flatMap((rule) => [
      rule.wastePct,
      rule.laborUnitPriceMultiplierKey,
      rule.materialUnitPriceMultiplierKey,
    ]).filter((value) => value != null);

    expect(hiddenAdjustments).toEqual([]);
  });

  it('does not expose obsolete duplicate switches', () => {
    const keys = new Set((acoperisBlueprint.customFields ?? []).map((field) => field.key));
    expect(keys.has('oldRoofRemoval')).toBe(false);
    expect(keys.has('insulationRequired')).toBe(false);
    expect(keys.has('scaffoldingRequired')).toBe(false);
  });

  it('uses physical units that match every roofing quantity', () => {
    const expectedUnits: Record<string, string> = {
      oldRoofRemovalArea: 'm²',
      wasteRemovalArea: 'm²',
      scaffoldingArea: 'm²',
      timberVolumeM3: 'm³',
      roofArea: 'm²',
      membraneAreaQty: 'm²',
      insulationArea: 'm²',
      insulationVolumeM3: 'm³',
      coveringAreaQty: 'm²',
      ridgeLengthM: 'm',
      valleyLengthM: 'm',
      wallIntersectionLengthM: 'm',
      chimneyCount: 'buc',
      snowGuardTotalM: 'm',
      gutterLengthM: 'm',
      downpipeLengthM: 'm',
      soffitLengthM: 'm',
      skylightCount: 'buc',
      gableArea: 'm²',
      roofDripEdgeLengthM: 'm',
    };

    for (const rule of acoperisBlueprint.pricingRules) {
      expect(rule.unit).toBe(expectedUnits[rule.qtyKey]);
    }
  });

  it.each([
    ['gutters', 'gutterLengthM'],
    ['gutters', 'downpipeLengthM'],
    ['valleys', 'valleyLengthM'],
    ['wall_flashing', 'wallIntersectionLengthM'],
    ['chimneys', 'chimneyCount'],
    ['snow_guards', 'snowGuardTotalM'],
  ])('has both material and labor for %s / %s', (moduleKey, qtyKey) => {
    const kinds = acoperisBlueprint.pricingRules
      .filter((rule) => rule.moduleKey === moduleKey && rule.qtyKey === qtyKey)
      .map((rule) => rule.kind)
      .sort();

    expect(kinds).toContain('labor');
    expect(kinds).toContain('material');
  });
});

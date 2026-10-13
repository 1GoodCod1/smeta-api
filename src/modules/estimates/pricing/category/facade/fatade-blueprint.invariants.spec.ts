import { fatadeBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/fatade.blueprint';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';

describe('fatade blueprint invariants', () => {
  it('starts with every facade work module disabled', () => {
    expect(fatadeBlueprint.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
    expect(fatadeBlueprint.customFields?.find((field) => field.key === 'insulationThicknessCm')?.defaultValue).toBe(0);
  });

  it('does not change estimator prices or quantities with hidden coefficients', () => {
    const hiddenAdjustments = fatadeBlueprint.pricingRules.flatMap((rule) => [
      rule.wastePct,
      rule.laborUnitPriceMultiplierKey,
      rule.materialUnitPriceMultiplierKey,
    ]).filter((value) => value != null);

    expect(hiddenAdjustments).toEqual([]);
  });

  it('removes obsolete fields that duplicated modules or did not affect an honest quantity', () => {
    const keys = new Set((fatadeBlueprint.customFields ?? []).map((field) => field.key));
    for (const obsolete of [
      'buildingHeightM',
      'buildingType',
      'facadeCondition',
      'scaffoldingType',
      'scaffoldingRentalPeriod',
      'scaffoldingRentalDuration',
      'scaffoldingRentalSource',
      'wallMaterial',
    ]) {
      expect(keys.has(obsolete)).toBe(false);
    }
  });

  it('uses physical units matching every facade quantity', () => {
    const expectedUnits: Record<string, string> = {
      scaffoldingArea: 'm²',
      oldPlasterArea: 'm²',
      preparationArea: 'm²',
      repairArea: 'm²',
      insulationArea: 'm²',
      insulationVolumeM3: 'm³',
      dowelQty: 'buc',
      meshArea: 'm²',
      windowSlopeLengthM: 'm',
      decorativePlasterArea: 'm²',
      paintingArea: 'm²',
      basePlinthArea: 'm²',
      exteriorSillLengthM: 'm',
      facadeDripEdgeLengthM: 'm',
      handoverQty: 'buc',
    };

    for (const rule of fatadeBlueprint.pricingRules) {
      expect(rule.unit).toBe(expectedUnits[rule.qtyKey]);
    }
  });

  it.each([
    ['preparation', 'preparationArea'],
    ['repairs', 'repairArea'],
    ['mesh', 'meshArea'],
    ['slopes', 'windowSlopeLengthM'],
    ['decorative_plaster', 'decorativePlasterArea'],
    ['painting', 'paintingArea'],
    ['plinth', 'basePlinthArea'],
    ['window_sills', 'exteriorSillLengthM'],
    ['facade_drip_edge', 'facadeDripEdgeLengthM'],
  ])('has material and labor for %s / %s', (moduleKey, qtyKey) => {
    const kinds = fatadeBlueprint.pricingRules
      .filter((rule) => rule.moduleKey === moduleKey && rule.qtyKey === qtyKey)
      .map((rule) => rule.kind);

    expect(kinds).toContain('material');
    expect(kinds).toContain('labor');
  });

  it('warns about incomplete ETICS and inconsistent measured areas', () => {
    const warnings = runSanityChecks(
      'fatade',
      {
        facadeArea: 100,
        insulationThicknessCm: 0,
        meshArea: 90,
        paintingArea: 120,
        repairArea: 110,
      },
      {
        enabledWorkModules: ['insulation', 'mesh', 'painting', 'repairs'],
      },
      fatadeBlueprint,
    );

    expect(warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining([
      'facadeInsulationThicknessMissing',
      'facadeReinforcementMissing',
      'facadeFinishAreaExceedsFacade',
      'facadeRepairAreaExceedsFacade',
    ]));
  });

  it('audits structured facade zones independently', () => {
    const diagnostic = {
      facadeProject: {
        version: 1, mode: 'professional', objectType: 'house', workType: 'repair', locality: 'Orhei', outsideCityKm: 0, handoverIncluded: false,
        zones: [{ id: '1', name: 'Nord', type: 'north', lengthM: 10, heightM: 3, openingsAreaM2: 35, grossAreaM2: 30, netAreaM2: 32, insulationThicknessCm: 0, dowelQty: 0, works: [
          { id: 'i', type: 'insulation', quantity: 30, note: '' },
          { id: 'm', type: 'mesh', quantity: 20, note: '' },
          { id: 'p', type: 'painting', quantity: 40, note: '' },
          { id: 'z', type: 'repairs', quantity: 0, note: '' },
        ] }],
      },
      enabledWorkModules: ['insulation','mesh','painting','repairs'],
    };
    const warnings = runSanityChecks('fatade', { facadeArea: 32, insulationArea: 30, meshArea: 20, paintingArea: 40 }, diagnostic, fatadeBlueprint);
    expect(warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining([
      'facadeInvalidGeometry', 'facadeWorkWithoutQuantity', 'facadeInsulationThicknessMissing',
      'facadeInsulationFixingsMissing', 'facadeReinforcementMissing', 'facadeFinishAreaExceedsFacade',
    ]));
  });
});

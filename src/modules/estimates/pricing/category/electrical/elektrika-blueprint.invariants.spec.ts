import { deriveElektrikaMeasurements } from './electrical-measurements.util';
import { elektrikaBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/elektrika.blueprint';

describe('elektrika blueprint invariants', () => {
  it('does not alter estimator-entered prices with hidden category multipliers', () => {
    const multiplierKeys = elektrikaBlueprint.pricingRules.flatMap((rule) => [
      rule.laborUnitPriceMultiplierKey,
      rule.materialUnitPriceMultiplierKey,
    ]).filter(Boolean);

    expect(multiplierKeys).toEqual([]);
  });

  it('keeps every important electrical quantity explicit', () => {
    const result = deriveElektrikaMeasurements(null, {
      cableLengthM: 70,
      wallChasingM: 14,
      coreDrillingCount: 2,
      socketCount: 12,
      switchCount: 6,
      lightPointCount: 8,
      junctionBoxCount: 10,
      panelCount: 1,
      panelModules: 24,
      dedicatedLinesCount: 3,
    }, {});

    expect(result).toMatchObject({
      cableLengthM: 70,
      wallChasingM: 14,
      coreDrillingCount: 2,
      socketCount: 12,
      switchCount: 6,
      lightPointCount: 8,
      junctionBoxCount: 10,
      panelCount: 1,
      panelModules: 24,
      lowVoltageLineCount: 3,
    });
  });
});

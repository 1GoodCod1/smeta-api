import { deriveElektrikaMeasurements } from './electrical-measurements.util';
import { elektrikaBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/elektrika.blueprint';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';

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

  it('warns about points without measured cable in a structured project', () => {
    const diagnostic = {
      electricalProject: {
        version: 1, mode: 'simple', objectType: 'apartment', workType: 'repair', scope: 'internal', locality: 'Chișinău', outsideCityKm: 0,
        supplyType: 'unknown', contractedPowerKw: 0, measuredCableLengthM: 0, measuredChasingLengthM: 0, demolitionLengthM: 0, coreDrillingCount: 0,
        panelCount: 0, panelModules: 0, stabilizerCount: 0, groundingCount: 0, includeTesting: true, includeDocumentation: false,
        rooms: [{ id: '1', name: 'Bucătărie', type: 'kitchen', devices: [{ id: '1', type: 'socket', count: 2, includeInstallation: true, dedicatedLine: false, powerKw: 0 }] }], circuits: [],
      },
    };
    const measurements = deriveElektrikaMeasurements(null, diagnostic, {});
    const warnings = runSanityChecks('elektrika', measurements, diagnostic, elektrikaBlueprint);

    expect(warnings.map((warning) => warning.key)).toContain('electricalPointsWithoutCable');
  });
});

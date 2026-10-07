import { EstimatePricingEngine } from '../../pricing-engine.service';
import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { oknaDveriBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/okna-dveri.blueprint';
import { deriveOknaDveriMeasurements } from './windows-doors-measurements.util';

describe('windows/doors measurements (okna-dveri)', () => {
  it('starts empty and never invents quantities from plan points or fixed averages', () => {
    const result = deriveOknaDveriMeasurements(
      {
        rooms: [],
        points: [
          { id: 'w1', type: 'window', x: 0, y: 0 },
          { id: 'd1', type: 'door', x: 0, y: 0 },
        ],
      },
      {},
      {},
    );

    expect(result).toMatchObject({
      measurementQty: 0,
      oldWindowCount: 0,
      oldDoorCount: 0,
      disposalQty: 0,
      windowCount: 0,
      doorCount: 0,
      sealingLengthM: 0,
      foamTubes: 0,
      warmTapeLengthM: 0,
      interiorSillLengthM: 0,
      exteriorSillLengthM: 0,
      interiorSlopeArea: 0,
      mosquitoNetCount: 0,
      adjustmentUnits: 0,
    });
  });

  it('copies every selected measured quantity without coefficients', () => {
    const result = deriveOknaDveriMeasurements(
      null,
      {
        oldWindowCount: 4,
        oldDoorCount: 1,
        disposalQty: 5,
        windowCount: 6,
        doorCount: 2,
        sealingLengthM: 52.5,
        foamTubes: 8,
        warmTapeLengthM: 105,
        interiorSillLengthM: 7.4,
        exteriorSillLengthM: 8.1,
        interiorSlopeArea: 18.5,
        mosquitoNetCount: 4,
        adjustmentUnits: 8,
        enabledWorkModules: [
          'measurement', 'removal', 'disposal', 'windows', 'doors', 'sealing',
          'warm_installation', 'interior_sills', 'exterior_sills', 'slopes', 'nets', 'adjustment',
        ],
      },
      {},
    );

    expect(result).toMatchObject({
      measurementQty: 1,
      oldWindowCount: 4,
      oldDoorCount: 1,
      disposalQty: 5,
      windowCount: 6,
      doorCount: 2,
      sealingLengthM: 52.5,
      foamTubes: 8,
      warmTapeLengthM: 105,
      interiorSillLengthM: 7.4,
      exteriorSillLengthM: 8.1,
      interiorSlopeArea: 18.5,
      mosquitoNetCount: 4,
      adjustmentUnits: 8,
    });
  });

  it('ignores stale quantities of disabled modules', () => {
    const result = deriveOknaDveriMeasurements(
      null,
      {
        windowCount: 8,
        doorCount: 2,
        foamTubes: 10,
        warmTapeLengthM: 90,
        interiorSillLengthM: 12,
        enabledWorkModules: ['doors'],
      },
      {},
    );

    expect(result.windowCount).toBe(0);
    expect(result.doorCount).toBe(2);
    expect(result.foamTubes).toBe(0);
    expect(result.warmTapeLengthM).toBe(0);
    expect(result.interiorSillLengthM).toBe(0);
  });

  it('builds only selected stages and keeps each estimator price independent', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      windowCount: 5,
      sealingLengthM: 34,
      foamTubes: 6,
      enabledWorkModules: ['windows', 'sealing'],
    };
    const measurements = deriveOknaDveriMeasurements(null, diagnostic, {});
    const rules = oknaDveriBlueprint.pricingRules.map((rule, index) => ({
      ...rule,
      unitPrice: 50 + index,
    }));
    const lines = engine.buildLinesFromRules(rules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: oknaDveriBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(lines.some((line) => line.stageCode === 'montaj_ferestre')).toBe(true);
    expect(lines.some((line) => line.stageCode === 'etansare')).toBe(true);
    expect(lines.some((line) => line.stageCode === 'montaj_usi')).toBe(false);
    expect(lines.some((line) => line.stageCode === 'montaj_termic')).toBe(false);
    expect(new Set(lines.map((line) => line.unitPrice)).size).toBe(lines.length);
  });
});

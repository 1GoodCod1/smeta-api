import { EstimatePricingEngine } from '../../pricing-engine.service';
import { deriveFinisajMeasurements } from './finishing-measurements.util';
import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { lucrariFinisajBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/lucrari-finisaj.blueprint';

describe('finishing measurements (lucrari-finisaj)', () => {
  it('keeps an empty estimate empty even when rooms are present', () => {
    const result = deriveFinisajMeasurements(
      { rooms: [{ id: '1', name: 'Living', width: 5, height: 6 }], points: [] },
      {},
      {},
    );

    expect(result.demolitionArea).toBe(0);
    expect(result.preparationArea).toBe(0);
    expect(result.paintArea).toBe(0);
    expect(result.ceilingArea).toBe(0);
    expect(result.baseboardLengthM).toBe(0);
    expect(result.cleaningArea).toBe(0);
    expect(result.complexityMultiplier).toBeUndefined();
  });

  it('uses every quantity exactly as entered by the estimator', () => {
    const result = deriveFinisajMeasurements(
      null,
      {
        demolitionArea: 10,
        preparationArea: 72,
        plasterArea: 55,
        partitionArea: 18,
        puttyArea: 70,
        paintArea: 64,
        decorativePlasterArea: 6,
        wallpaperArea: 12,
        ceilingArea: 30,
        drywallArea: 8,
        stretchCeilingArea: 22,
        waterproofingArea: 9,
        tileArea: 28,
        screedArea: 30,
        flooringArea: 20,
        parquetArea: 10,
        baseboardLengthM: 24,
        doorSlopeLengthM: 14,
        cleaningArea: 30,
      },
      { finishMaterialsQuoteCost: 12_000 },
    );

    expect(result).toMatchObject({
      demolitionArea: 10,
      preparationArea: 72,
      plasterArea: 55,
      partitionArea: 18,
      puttyArea: 70,
      paintArea: 64,
      decorativePlasterArea: 6,
      wallpaperArea: 12,
      ceilingArea: 30,
      drywallArea: 8,
      stretchCeilingArea: 22,
      waterproofingArea: 9,
      tileArea: 28,
      screedArea: 30,
      flooringArea: 20,
      parquetArea: 10,
      baseboardLengthM: 24,
      doorSlopeLengthM: 14,
      cleaningArea: 30,
      finishMaterialsQuoteCost: 12_000,
    });
  });

  it('does not infer walls, ceiling, paint, baseboards, or cleaning from another area', () => {
    const result = deriveFinisajMeasurements(
      null,
      { paintArea: 40 },
      {},
    );

    expect(result.paintArea).toBe(40);
    expect(result.puttyArea).toBe(0);
    expect(result.ceilingArea).toBe(0);
    expect(result.baseboardLengthM).toBe(0);
    expect(result.cleaningArea).toBe(0);
  });

  it('clamps negative quantities to zero', () => {
    const result = deriveFinisajMeasurements(
      null,
      { tileArea: -10, baseboardLengthM: -5 },
      {},
    );

    expect(result.tileArea).toBe(0);
    expect(result.baseboardLengthM).toBe(0);
  });

  it('creates lines only for enabled finishing modules', () => {
    const engine = new EstimatePricingEngine();
    const measurements = deriveFinisajMeasurements(
      null,
      { paintArea: 40, tileArea: 20 },
      {},
    );

    const paintOnly = engine.buildLinesFromRules(lucrariFinisajBlueprint.pricingRules, measurements, {
      enabledWorkModules: ['paint'],
      config: lucrariFinisajBlueprint as EstimateBlueprintConfig,
    });

    expect(paintOnly).toHaveLength(2);
    expect(paintOnly.every((line) => line.stageCode === 'vopsire_tapet')).toBe(true);
    expect(paintOnly.some((line) => line.kind === 'material')).toBe(true);
    expect(paintOnly.some((line) => line.kind === 'labor')).toBe(true);
  });
});

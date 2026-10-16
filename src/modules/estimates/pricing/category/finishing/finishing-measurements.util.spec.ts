import { EstimatePricingEngine } from '../../pricing-engine.service';
import { deriveFinisajMeasurements } from './finishing-measurements.util';
import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { lucrariFinisajBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/lucrari-finisaj.blueprint';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';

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
    expect(result.jointTapeLengthM).toBe(0);
    expect(result.frameProfileLengthM).toBe(0);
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

  it('sums structured work rows across rooms without deriving work from room geometry', () => {
    const diagnostic = {
      finishingProject: {
        version: 1, mode: 'professional', objectType: 'apartment', workType: 'renovation', locality: 'Chișinău', outsideCityKm: 0,
        rooms: [
          { id: 'living', name: 'Living', type: 'living', lengthM: 5, widthM: 4, heightM: 2.7, openingsAreaM2: 4, wallAreaM2: 44.6, floorAreaM2: 20, ceilingAreaM2: 20, perimeterM: 18, works: [
            { id: 'p1', type: 'paint', surface: 'walls', quantity: 30, note: '' },
            { id: 'f1', type: 'flooring', surface: 'floor', quantity: 20, note: '' },
          ] },
          { id: 'bedroom', name: 'Dormitor', type: 'bedroom', lengthM: 4, widthM: 3, heightM: 2.7, openingsAreaM2: 3, wallAreaM2: 34.8, floorAreaM2: 12, ceilingAreaM2: 12, perimeterM: 14, works: [
            { id: 'p2', type: 'paint', surface: 'walls', quantity: 25, note: '' },
          ] },
        ],
      },
    };
    const result = deriveFinisajMeasurements(null, diagnostic, {});

    expect(result.paintArea).toBe(55);
    expect(result.flooringArea).toBe(20);
    expect(result.puttyArea).toBe(0);
    expect(result.finishingMeasuredWallAreaM2).toBeCloseTo(79.4);
  });

  it('warns when mutually exclusive final wall finishes exceed the measured wall area', () => {
    const diagnostic = {
      finishingProject: {
        version: 1, mode: 'simple', objectType: 'apartment', workType: 'repair', locality: 'Bălți', outsideCityKm: 0,
        rooms: [{ id: '1', name: 'Camera', type: 'living', lengthM: 0, widthM: 0, heightM: 0, openingsAreaM2: 0, wallAreaM2: 20, floorAreaM2: 10, ceilingAreaM2: 10, perimeterM: 12, works: [
          { id: '1', type: 'paint', surface: 'walls', quantity: 20, note: '' },
          { id: '2', type: 'wallpaper', surface: 'walls', quantity: 10, note: '' },
        ] }],
      },
    };
    const measurements = deriveFinisajMeasurements(null, diagnostic, {});
    const warnings = runSanityChecks('lucrari-finisaj', measurements, diagnostic, lucrariFinisajBlueprint);

    expect(warnings.map((warning) => warning.key)).toContain('finishingWallFinishOverlap');
  });
});

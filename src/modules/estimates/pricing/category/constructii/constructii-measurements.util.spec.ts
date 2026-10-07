import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { constructiiBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/constructii.blueprint';
import type { Plan2dData } from '../../plan2d.types';
import { EstimatePricingEngine } from '../../pricing-engine.service';
import { deriveConstructiiMeasurements } from './constructii-measurements.util';

describe('construction measurements (constructii)', () => {
  it('starts empty and never derives commercial quantities from rooms or plan points', () => {
    const plan = {
      rooms: [{ id: 'room-1', name: 'Building', width: 20, height: 15 }],
      points: [{ id: 'column-1', type: 'column' }],
    } as unknown as Plan2dData;

    const result = deriveConstructiiMeasurements(plan, {}, {});

    expect(result).toMatchObject({
      mechanicalExcavationM3: 0,
      foundationConcreteM3: 0,
      foundationRebarKg: 0,
      frameConcreteM3: 0,
      slabConcreteM3: 0,
      exteriorMasonryM3: 0,
      roofStructuralTimberM3: 0,
      excavatorHours: 0,
      constructionEquipmentCost: 0,
      siteLogisticsCost: 0,
      specialistSubcontractCost: 0,
    });
  });

  it('copies exact project take-off quantities only for selected modules', () => {
    const result = deriveConstructiiMeasurements(
      null,
      {
        enabledWorkModules: [
          'excavation',
          'foundations',
          'concrete_frame',
          'slabs',
          'masonry',
          'quality_control',
          'equipment',
        ],
        mechanicalExcavationM3: 420,
        manualExcavationM3: 24,
        soilHaulageM3: 180,
        backfillM3: 210,
        compactionM3: 210,
        foundationFormworkAreaM2: 160,
        foundationConcreteM3: 92,
        foundationRebarKg: 11_500,
        foundationAnchorCount: 48,
        frameFormworkM2: 980,
        frameConcreteM3: 210,
        frameRebarKg: 31_000,
        structuralEmbeddedPartCount: 72,
        slabFormworkM2: 1_250,
        slabConcreteM3: 240,
        slabRebarKg: 29_000,
        exteriorMasonryM3: 180,
        interiorMasonryM3: 90,
        lintelLengthM: 120,
        masonryReinforcementKg: 1_400,
        concreteTestCount: 18,
        compactionTestCount: 8,
        weldTestCount: 6,
        asBuiltSurveyHours: 20,
        specialistSubcontractCost: 32_000,
        excavatorHours: 50,
        concretePumpHours: 42,
        craneHours: 36,
        liftingEquipmentHours: 16,
        constructionEquipmentCost: 75_000,
      },
      {},
    );

    expect(result).toMatchObject({
      mechanicalExcavationM3: 420,
      foundationConcreteM3: 92,
      foundationRebarKg: 11_500,
      frameConcreteM3: 210,
      frameRebarKg: 31_000,
      slabFormworkM2: 1_250,
      slabConcreteM3: 240,
      exteriorMasonryM3: 180,
      lintelLengthM: 120,
      concreteTestCount: 18,
      specialistSubcontractCost: 32_000,
      excavatorHours: 50,
      constructionEquipmentCost: 75_000,
    });
  });

  it('zeros stale quantities and actual costs from disabled modules', () => {
    const result = deriveConstructiiMeasurements(
      null,
      {
        enabledWorkModules: ['foundations'],
        foundationConcreteM3: 40,
        foundationRebarKg: 4_800,
        frameConcreteM3: 150,
        slabConcreteM3: 90,
        exteriorMasonryM3: 80,
        siteLogisticsCost: 25_000,
        constructionEquipmentCost: 45_000,
        specialistSubcontractCost: 20_000,
      },
      {},
    );

    expect(result.foundationConcreteM3).toBe(40);
    expect(result.foundationRebarKg).toBe(4_800);
    expect(result.frameConcreteM3).toBe(0);
    expect(result.slabConcreteM3).toBe(0);
    expect(result.exteriorMasonryM3).toBe(0);
    expect(result.siteLogisticsCost).toBe(0);
    expect(result.constructionEquipmentCost).toBe(0);
    expect(result.specialistSubcontractCost).toBe(0);
  });

  it('builds only selected stages and keeps every estimator price independent', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      enabledWorkModules: ['foundations', 'concrete_frame', 'masonry'],
      foundationFormworkAreaM2: 80,
      foundationConcreteM3: 35,
      foundationRebarKg: 4_200,
      frameFormworkM2: 240,
      frameConcreteM3: 55,
      frameRebarKg: 7_800,
      exteriorMasonryM3: 50,
      interiorMasonryM3: 20,
      lintelLengthM: 36,
    };
    const measurements = deriveConstructiiMeasurements(null, diagnostic, {});
    const rules = constructiiBlueprint.pricingRules.map((item, index) => ({
      ...item,
      unitPrice: 100 + index,
    }));
    const lines = engine.buildLinesFromRules(rules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: constructiiBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(new Set(lines.map((line) => line.stageCode))).toEqual(
      new Set(['fundatii', 'cadru_beton', 'zidarie']),
    );
    expect(lines.some((line) => line.stageCode === 'plansee')).toBe(false);
    expect(lines.some((line) => line.stageCode === 'utilaje')).toBe(false);
    expect(new Set(lines.map((line) => line.unitPrice)).size).toBe(lines.length);
  });
});

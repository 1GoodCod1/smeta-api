import { EstimatePricingEngine } from '../../pricing-engine.service';
import { derivePavajMeasurements } from './pavaj-measurements.util';
import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { pavajBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/pavaj.blueprint';
import type { Plan2dData } from '../../plan2d.types';

describe('Pavement measurements (pavaj)', () => {
  it('starts empty and never invents quantities from plan or default values', () => {
    const plan = {
      rooms: [{ id: 'room-1', name: 'Yard', width: 10, height: 10 }],
      points: [],
    } as unknown as Plan2dData;

    const result = derivePavajMeasurements(plan, {}, {});

    expect(result.pavementAreaM2).toBe(0);
    expect(result.borderLengthM).toBe(0);
    expect(result.gravelSupplyVolumeM3).toBe(0);
    expect(result.beddingSandVolumeM3).toBe(0);
    expect(result.mechanicalExcavationM3).toBe(0);
    expect(result.geotextileAreaM2).toBe(0);
    expect(result.concreteBaseConcreteM3).toBe(0);
    expect(result.stepsLengthM).toBe(0);
    expect(result.drainageChannelLengthM).toBe(0);
    expect(result.manholeAdjustmentCount).toBe(0);
  });

  it('copies exact project take-off quantities only for selected modules', () => {
    const result = derivePavajMeasurements(
      null,
      {
        enabledWorkModules: [
          'excavation',
          'geotextile',
          'gravel',
          'sand',
          'borders',
          'paving',
          'compaction',
        ],
        mechanicalExcavationM3: 25,
        subgradePreparationAreaM2: 100,
        geotextileAreaM2: 110,
        gravelSupplyVolumeM3: 20,
        gravelCompactionVolumeM3: 16,
        beddingSandVolumeM3: 5,
        sandScreedingAreaM2: 100,
        borderLengthM: 40,
        borderConcreteM3: 1,
        pavementAreaM2: 100,
        paverSupplyAreaM2: 108,
        paverCutLengthM: 35,
        jointSandAreaM2: 100,
        finalCompactionAreaM2: 100,
        cleaningAreaM2: 100,
      },
      {},
    );

    expect(result.mechanicalExcavationM3).toBe(25);
    expect(result.geotextileAreaM2).toBe(110);
    expect(result.gravelSupplyVolumeM3).toBe(20);
    expect(result.beddingSandVolumeM3).toBe(5);
    expect(result.borderLengthM).toBe(40);
    expect(result.borderConcreteM3).toBe(1);
    expect(result.pavementAreaM2).toBe(100);
    expect(result.paverSupplyAreaM2).toBe(108);
    expect(result.paverCutLengthM).toBe(35);
    expect(result.finalCompactionAreaM2).toBe(100);
  });

  it('aggregates structured zones and ignores quantities from disabled stages', () => {
    const result = derivePavajMeasurements(null, {
      enabledWorkModules: ['removal'],
      pavementAreaM2: 999,
      pavingProject: {
        version: 1,
        mode: 'lite',
        zones: [
          {
            id: 'walkway',
            name: 'Alee',
            usage: 'pedestrian',
            areaSource: 'measurement',
            enabledModules: ['paving', 'gravel'],
            quantities: { pavementAreaM2: 40, paverSupplyAreaM2: 43, gravelSupplyVolumeM3: 8, oldPavingRemovalAreaM2: 100 },
          },
          {
            id: 'parking',
            name: 'Parcare',
            usage: 'car',
            areaSource: 'project',
            enabledModules: ['paving'],
            quantities: { pavementAreaM2: 60, paverSupplyAreaM2: 65, gravelSupplyVolumeM3: 50 },
          },
        ],
      },
    }, {});

    expect(result.pavementAreaM2).toBe(100);
    expect(result.paverSupplyAreaM2).toBe(108);
    expect(result.gravelSupplyVolumeM3).toBe(8);
    expect(result.oldPavingRemovalAreaM2).toBe(0);
  });

  it('does not derive quantities from dimensions, layer thickness or reserve', () => {
    const result = derivePavajMeasurements(null, {
      pavingProject: {
        version: 1,
        mode: 'pro',
        zones: [{
          id: 'zone', name: 'Zona', usage: 'heavy', areaSource: 'dimensions', lengthM: 20, widthM: 10,
          enabledModules: ['paving', 'gravel'],
          quantities: {}, confirmedWastePct: 12, gravelThicknessCm: 30, gravelSupplyFactor: 1.25,
        }],
      },
    }, {});

    expect(result.pavementAreaM2).toBe(0);
    expect(result.paverSupplyAreaM2).toBe(0);
    expect(result.gravelSupplyVolumeM3).toBe(0);
  });

  it('does not apply hidden load, pattern or waste multipliers', () => {
    const result = derivePavajMeasurements(
      null,
      {
        enabledWorkModules: ['gravel', 'paving'],
        vehicleLoad: 'heavy',
        patternComplexity: 'decorative',
        gravelSupplyVolumeM3: 12.5,
        gravelCompactionVolumeM3: 10,
        pavementAreaM2: 40,
        paverSupplyAreaM2: 43.2,
      },
      {},
    );

    expect(result.gravelSupplyVolumeM3).toBe(12.5);
    expect(result.gravelCompactionVolumeM3).toBe(10);
    expect(result.pavementAreaM2).toBe(40);
    expect(result.paverSupplyAreaM2).toBe(43.2);
  });

  it('keeps removal and paving lines separated by work modules', () => {
    const engine = new EstimatePricingEngine();
    const measurements = derivePavajMeasurements(
      null,
      {
        enabledWorkModules: ['removal', 'paving'],
        oldPavingRemovalAreaM2: 35,
        oldConcreteRemovalAreaM2: 10,
        removalWasteM3: 8,
        pavementAreaM2: 35,
        paverSupplyAreaM2: 38,
        paverCutLengthM: 12,
      },
      {},
    );

    const removalLines = engine.buildLinesFromRules(pavajBlueprint.pricingRules, measurements, {
      enabledWorkModules: ['removal'],
      config: pavajBlueprint as EstimateBlueprintConfig,
    });
    const pavingLines = engine.buildLinesFromRules(pavajBlueprint.pricingRules, measurements, {
      enabledWorkModules: ['paving'],
      config: pavajBlueprint as EstimateBlueprintConfig,
    });

    expect(removalLines.some((line) => line.description.toLowerCase().includes('demontare'))).toBe(true);
    expect(pavingLines.some((line) => line.description.toLowerCase().includes('pavele'))).toBe(true);
    expect(removalLines.some((line) => line.description.toLowerCase().includes('pavele'))).toBe(false);
  });

  it('gates concrete base, manholes and steps lines behind their modules', () => {
    const engine = new EstimatePricingEngine();
    const config = pavajBlueprint as EstimateBlueprintConfig;
    const diagnostic = {
      pavementAreaM2: 60,
      paverSupplyAreaM2: 65,
      concreteBaseConcreteM3: 9,
      concreteBaseFormworkM2: 12,
      concreteBaseRebarKg: 450,
      manholeAdjustmentCount: 2,
      stepsLengthM: 4,
      stepFoundationConcreteM3: 0.8,
      stepCount: 3,
    };

    // When modules are not enabled, quantities should be 0
    const disabledMeasurements = derivePavajMeasurements(
      null,
      { ...diagnostic, enabledWorkModules: ['paving', 'compaction'] },
      {},
    );
    const baseLines = engine.buildLinesFromRules(config.pricingRules, disabledMeasurements, {
      enabledWorkModules: ['paving', 'compaction'],
      config,
    });
    expect(baseLines.some((l) => l.description.toLowerCase().includes('beton'))).toBe(false);
    expect(baseLines.some((l) => l.description.toLowerCase().includes('cămin'))).toBe(false);
    expect(baseLines.some((l) => l.description.toLowerCase().includes('trept'))).toBe(false);

    // When modules are enabled, quantities and lines appear
    const enabledMeasurements = derivePavajMeasurements(
      null,
      {
        ...diagnostic,
        enabledWorkModules: ['paving', 'concrete_base', 'manholes', 'steps'],
      },
      {},
    );
    const withAddons = engine.buildLinesFromRules(config.pricingRules, enabledMeasurements, {
      enabledWorkModules: ['paving', 'concrete_base', 'manholes', 'steps'],
      config,
    });
    expect(withAddons.some((l) => l.description.toLowerCase().includes('beton'))).toBe(true);
    const manholeLine = withAddons.find((l) => l.description.toLowerCase().includes('cămin'));
    expect(manholeLine?.qty).toBe(2);
    expect(withAddons.some((l) => l.description.toLowerCase().includes('trept'))).toBe(true);
  });
});

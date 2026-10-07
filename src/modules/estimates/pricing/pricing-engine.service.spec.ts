import type { EstimateBlueprintConfig } from '../../../../prisma/estimates/estimate-blueprint-config.types';
import {
  acoperisBlueprint,
  elektrikaBlueprint,
  fatadeBlueprint,
  lucrariFinisajBlueprint,
  santehnikaBlueprint,
} from '../../../../prisma/estimates/estimate-blueprints/registry';
import { readEnabledWorkModules } from '../utils/blueprint/work-modules.util';
import { EstimatePricingEngine } from './pricing-engine.service';
import type { Plan2dData } from './plan2d.types';

describe('EstimatePricingEngine integration (E-06)', () => {
  const engine = new EstimatePricingEngine();

  function buildLines(
    slug: keyof typeof BLUEPRINTS,
    measurements: Record<string, number>,
    diagnostic: Record<string, unknown>,
  ) {
    const config = BLUEPRINTS[slug];
    return engine.buildLinesFromRules(config.pricingRules, measurements, {
      enabledWorkModules: readEnabledWorkModules(diagnostic, config),
      config: config as EstimateBlueprintConfig,
    });
  }

  it('lucrari-finisaj: includeMaterials=false drops material lines, keeps labor', () => {
    const diagnostic = {
      preparationArea: 55,
      puttyArea: 55,
      paintArea: 55,
      enabledWorkModules: ['surface_preparation', 'putty', 'paint'],
    };
    const config = lucrariFinisajBlueprint as EstimateBlueprintConfig;
    const measurements = engine.deriveMeasurements(null, diagnostic, 'lucrari-finisaj');

    const withMaterials = engine.buildLinesFromRules(config.pricingRules, measurements, {
      enabledWorkModules: readEnabledWorkModules(diagnostic, config),
      config,
      includeMaterials: true,
    });
    const laborOnly = engine.buildLinesFromRules(config.pricingRules, measurements, {
      enabledWorkModules: readEnabledWorkModules(diagnostic, config),
      config,
      includeMaterials: false,
    });

    expect(withMaterials.some((l) => l.kind === 'material')).toBe(true);
    expect(laborOnly.some((l) => l.kind === 'material')).toBe(false);
    expect(laborOnly.every((l) => l.kind === 'labor')).toBe(true);
    // labor lines are unchanged between the two runs
    expect(laborOnly.filter((l) => l.kind === 'labor')).toEqual(
      withMaterials.filter((l) => l.kind === 'labor'),
    );
  });

  it('santehnika: derives pipe lengths and emits water pipe labor lines', () => {
    const diagnostic = {
      pipeLengthM: 33,
      drainLengthM: 8,
      waterConnectionCount: 6,
      drainConnectionCount: 4,
      replacePipes: true,
      accessDifficulty: 'mediu',
      enabledWorkModules: ['water_pipes', 'drain', 'sanitary_objects', 'testing'],
    };
    const plan2d: Plan2dData = {
      rooms: [
        { id: '1', name: 'Baie', width: 4, height: 3 },
        { id: '2', name: 'Baie 2', width: 3, height: 3 },
        { id: '3', name: 'Bucătărie', width: 4, height: 4 },
      ],
      points: [],
    };

    const measurements = engine.deriveMeasurements(plan2d, diagnostic, 'santehnika');

    expect(measurements.pipeLengthM).toBe(33);
    expect(measurements.drainLengthM).toBe(8);
    expect(measurements.pipeLengthMLabor).toBe(33);

    const lines = buildLines('santehnika', measurements, diagnostic);
    const descriptions = lines.map((line) => line.description.toLowerCase());

    expect(lines.length).toBeGreaterThan(0);
    expect(descriptions.some((d) => d.includes('apă') || d.includes('apa'))).toBe(true);
    expect(lines.every((line) => line.qty > 0)).toBe(true);
  });

  it('elektrika: derives cable length and emits cabling lines without low-voltage module', () => {
    const diagnostic = {
      cableLengthM: 85,
      cableReplace: true,
      wallChasingM: 10,
      enabledWorkModules: ['cabling', 'chasing', 'devices', 'testing'],
    };

    const measurements = engine.deriveMeasurements(
      { rooms: [{ id: '1', name: 'Living', width: 4, height: 5 }], points: [] },
      diagnostic,
      'elektrika',
    );

    expect(measurements.cableLengthM).toBe(85);
    expect(measurements.cableLengthMLabor).toBe(85);

    const lines = buildLines('elektrika', measurements, diagnostic);
    const descriptions = lines.map((line) => line.description.toLowerCase());

    expect(descriptions.some((d) => d.includes('cablu') || d.includes('cabl'))).toBe(true);
    expect(descriptions.some((d) => d.includes('slab') || d.includes('tensiune'))).toBe(false);

    const cableMaterial = lines.find((l) => l.description.includes('Cablu + tub'));
    expect(cableMaterial?.qty).toBeGreaterThan(measurements.cableLengthM);
  });

  it('elektrika: no phantom trasee labor on new construction', () => {
    const diagnostic = {
      isNewConstruction: true,
      wallChasingM: 20,
      enabledWorkModules: ['project', 'chasing', 'cabling', 'devices', 'testing'],
    };

    const measurements = engine.deriveMeasurements(null, diagnostic, 'elektrika');
    expect(measurements.wallChasingM).toBe(0);

    const config = elektrikaBlueprint as EstimateBlueprintConfig;
    const stageDefaultChargeable = config.defaultStages
      .filter((s) => s.code === 'trasee')
      .every(() =>
        measurements.wallChasingM > 0,
      );
    expect(stageDefaultChargeable).toBe(false);
  });

  it('elektrika: panel modules require panelCount', () => {
    const diagnostic = {
      panelCount: 0,
      panelModules: 12,
      enabledWorkModules: ['panel'],
    };

    const measurements = engine.deriveMeasurements(null, diagnostic, 'elektrika');
    expect(measurements.panelCount).toBe(0);
    expect(measurements.panelModules).toBe(0);

    const lines = buildLines('elektrika', measurements, diagnostic);
    expect(lines.some((l) => l.description.includes('Module automate'))).toBe(false);
  });

  it('acoperis: derives roof area from slope and emits covering lines', () => {
    const diagnostic = {
      baseArea: 100,
      timberVolumeM3: 6,
      roofSlope: 30,
      roofShape: 'rectangle',
      enabledWorkModules: ['timber_structure', 'membrane', 'covering'],
    };

    const measurements = engine.deriveMeasurements(null, diagnostic, 'acoperis');

    expect(measurements.roofArea).toBeGreaterThan(100);
    expect(measurements.timberVolumeM3).toBe(6);

    const lines = buildLines('acoperis', measurements, diagnostic);
    const descriptions = lines.map((line) => line.description.toLowerCase());

    expect(descriptions.some((d) => d.includes('căprior') || d.includes('caprior'))).toBe(true);
    expect(descriptions.some((d) => d.includes('învelitoare') || d.includes('invelitoare'))).toBe(
      true,
    );
  });

  it('fatade: derives insulation quantities and emits scaffolding and insulation lines', () => {
    const diagnostic = {
      facadeArea: 100,
      insulationThicknessCm: 10,
      dowelQty: 600,
      scaffoldingArea: 100,
      enabledWorkModules: ['scaffolding', 'insulation'],
    };

    const measurements = engine.deriveMeasurements(null, diagnostic, 'fatade');

    expect(measurements.insulationVolumeM3).toBe(10);
    expect(measurements.scaffoldingArea).toBe(100);

    const lines = buildLines('fatade', measurements, diagnostic);
    const descriptions = lines.map((line) => line.description.toLowerCase());

    expect(descriptions.some((d) => d.includes('schel'))).toBe(true);
    expect(descriptions.some((d) => d.includes('izola'))).toBe(true);
  });

});

const BLUEPRINTS = {
  santehnika: santehnikaBlueprint,
  elektrika: elektrikaBlueprint,
  acoperis: acoperisBlueprint,
  fatade: fatadeBlueprint,
} as const;

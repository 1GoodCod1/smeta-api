import { EstimatePricingEngine } from '../../pricing-engine.service';
import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { fatadeBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/fatade.blueprint';
import { deriveFatadeMeasurements } from './facade-measurements.util';

describe('facade measurements (fatade)', () => {
  it('starts empty and never invents a facade or accessory quantities', () => {
    const result = deriveFatadeMeasurements(null, {}, {});

    expect(result).toMatchObject({
      facadeArea: 0,
      scaffoldingArea: 0,
      oldPlasterArea: 0,
      repairArea: 0,
      insulationVolumeM3: 0,
      dowelQty: 0,
      meshArea: 0,
      windowSlopeLengthM: 0,
      decorativePlasterArea: 0,
      paintingArea: 0,
      basePlinthArea: 0,
      exteriorSillLengthM: 0,
      facadeDripEdgeLengthM: 0,
      handoverQty: 0,
    });
  });

  it('calculates only insulation volume from explicit area and thickness', () => {
    const result = deriveFatadeMeasurements(
      null,
      {
        facadeArea: 100,
        insulationThicknessCm: 12,
        dowelQty: 650,
        enabledWorkModules: ['insulation'],
      },
      {},
    );

    expect(result.facadeArea).toBe(100);
    expect(result.insulationThicknessCm).toBe(12);
    expect(result.insulationVolumeM3).toBe(12);
    expect(result.dowelQty).toBe(650);
    expect(result.meshArea).toBe(0);
  });

  it('never assumes an insulation thickness when the estimator leaves it empty', () => {
    const result = deriveFatadeMeasurements(
      null,
      {
        facadeArea: 100,
        enabledWorkModules: ['insulation'],
      },
      {},
    );

    expect(result.insulationThicknessCm).toBe(0);
    expect(result.insulationVolumeM3).toBe(0);
  });

  it('keeps mesh, decorative plaster and paint as independent measured areas', () => {
    const result = deriveFatadeMeasurements(
      null,
      {
        facadeArea: 120,
        meshArea: 132,
        decorativePlasterArea: 80,
        paintingArea: 55,
        enabledWorkModules: ['mesh', 'decorative_plaster', 'painting'],
      },
      {},
    );

    expect(result.meshArea).toBe(132);
    expect(result.decorativePlasterArea).toBe(80);
    expect(result.paintingArea).toBe(55);
  });

  it('uses explicit scaffolding area without rental-unit conversions', () => {
    const result = deriveFatadeMeasurements(
      null,
      { facadeArea: 100, scaffoldingArea: 140, enabledWorkModules: ['scaffolding'] },
      {},
    );

    expect(result.scaffoldingArea).toBe(140);
    expect(result.scaffoldingAssemblyArea).toBe(140);
    expect(result.scaffoldingDisassemblyArea).toBe(140);
    expect(result.scaffoldingRentalArea).toBeUndefined();
  });

  it('ignores stale values belonging to disabled modules', () => {
    const result = deriveFatadeMeasurements(
      null,
      {
        facadeArea: 100,
        scaffoldingArea: 140,
        oldPlasterArea: 90,
        repairArea: 20,
        dowelQty: 600,
        meshArea: 110,
        paintingArea: 100,
      },
      {},
    );

    expect(result.scaffoldingArea).toBe(0);
    expect(result.oldPlasterArea).toBe(0);
    expect(result.repairArea).toBe(0);
    expect(result.dowelQty).toBe(0);
    expect(result.meshArea).toBe(0);
    expect(result.paintingArea).toBe(0);
  });

  it('creates only the lines of selected modules', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      facadeArea: 100,
      insulationThicknessCm: 10,
      dowelQty: 600,
      paintingArea: 80,
      enabledWorkModules: ['insulation', 'painting'],
    };
    const measurements = deriveFatadeMeasurements(null, diagnostic, {});
    const lines = engine.buildLinesFromRules(fatadeBlueprint.pricingRules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: fatadeBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(lines.some((line) => line.description.includes('izola'))).toBe(true);
    expect(lines.some((line) => line.description.includes('Vopsire'))).toBe(true);
    expect(lines.some((line) => line.description.includes('schel'))).toBe(false);
    expect(lines.some((line) => line.description.includes('decorativ'))).toBe(false);
  });

  it('adds one fixed handover item only when selected', () => {
    expect(deriveFatadeMeasurements(null, { facadeArea: 100 }, {}).handoverQty).toBe(0);
    expect(deriveFatadeMeasurements(null, {
      facadeArea: 100,
      enabledWorkModules: ['handover'],
    }, {}).handoverQty).toBe(1);
  });

  it('sums structured facade zones and respects different insulation thicknesses', () => {
    const result = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'professional', objectType: 'house', workType: 'renovation', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: true,
        zones: [
          { id: 'north', name: 'Nord', type: 'north', lengthM: 10, heightM: 3, openingsAreaM2: 5, grossAreaM2: 30, netAreaM2: 25, insulationThicknessCm: 10, dowelQty: 150, works: [
            { id: 'i1', type: 'insulation', quantity: 25, note: '' },
            { id: 'm1', type: 'mesh', quantity: 27, note: '' },
            { id: 'f1', type: 'decorative_plaster', quantity: 25, note: '' },
          ] },
          { id: 'south', name: 'Sud', type: 'south', lengthM: 8, heightM: 3, openingsAreaM2: 4, grossAreaM2: 24, netAreaM2: 20, insulationThicknessCm: 15, dowelQty: 130, works: [
            { id: 'i2', type: 'insulation', quantity: 20, note: '' },
            { id: 'p2', type: 'painting', quantity: 20, note: '' },
          ] },
        ],
      },
    }, {});

    expect(result.facadeArea).toBe(45);
    expect(result.insulationArea).toBe(45);
    expect(result.insulationVolumeM3).toBe(5.5);
    expect(result.dowelQty).toBe(280);
    expect(result.meshArea).toBe(27);
    expect(result.decorativePlasterArea).toBe(25);
    expect(result.paintingArea).toBe(20);
    expect(result.handoverQty).toBe(1);
  });

  it('never derives work from structured zone geometry alone', () => {
    const result = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'simple', objectType: 'house', workType: 'new', locality: 'Bălți', outsideCityKm: 0, handoverIncluded: false,
        zones: [{ id: '1', name: 'Fațadă', type: 'other', lengthM: 10, heightM: 4, openingsAreaM2: 5, grossAreaM2: 40, netAreaM2: 35, insulationThicknessCm: 12, dowelQty: 200, works: [] }],
      },
    }, {});

    expect(result.facadeArea).toBe(35);
    expect(result.preparationArea).toBe(0);
    expect(result.insulationArea).toBe(0);
    expect(result.insulationVolumeM3).toBe(0);
    expect(result.dowelQty).toBe(0);
    expect(result.meshArea).toBe(0);
  });

  it('reproduces the four-facade geometry and counts a repeated zone total as duplicated', () => {
    const zones = [
      { id: 'n', name: 'Nord', type: 'north', lengthM: 12, heightM: 6, openingsAreaM2: 13.5, grossAreaM2: 72, netAreaM2: 58.5, insulationThicknessCm: 10, dowelQty: 1220, works: [
        { id: 'in', type: 'insulation', quantity: 58.5, note: '' },
        { id: 'sn', type: 'window_sills', quantity: 28, note: '' },
        { id: 'dn', type: 'drip_edge', quantity: 18, note: '' },
      ] },
      { id: 's', name: 'Sud', type: 'south', lengthM: 12, heightM: 6, openingsAreaM2: 17.2, grossAreaM2: 72, netAreaM2: 54.8, insulationThicknessCm: 10, dowelQty: 1220, works: [
        { id: 'is', type: 'insulation', quantity: 54.8, note: '' },
        { id: 'ss', type: 'window_sills', quantity: 28, note: '' },
      ] },
      { id: 'e', name: 'Est', type: 'east', lengthM: 9, heightM: 6, openingsAreaM2: 8.4, grossAreaM2: 54, netAreaM2: 45.6, insulationThicknessCm: 10, dowelQty: 1220, works: [
        { id: 'ie', type: 'insulation', quantity: 45.6, note: '' },
        { id: 'de', type: 'drip_edge', quantity: 18, note: '' },
      ] },
      { id: 'w', name: 'Vest', type: 'west', lengthM: 9, heightM: 6, openingsAreaM2: 10.8, grossAreaM2: 54, netAreaM2: 43.2, insulationThicknessCm: 10, dowelQty: 1220, works: [
        { id: 'iw', type: 'insulation', quantity: 43.2, note: '' },
      ] },
    ];
    const result = deriveFatadeMeasurements(null, {
      facadeProject: { version: 1, mode: 'professional', objectType: 'house', workType: 'renovation', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false, zones },
    }, {});

    expect(result.facadeArea).toBe(202.1);
    expect(result.insulationArea).toBe(202.1);
    expect(result.insulationVolumeM3).toBe(20.21);
    expect(result.dowelQty).toBe(4880);
    expect(result.exteriorSillLengthM).toBe(56);
    expect(result.facadeDripEdgeLengthM).toBe(36);
  });

  it('counts project-scoped fasteners and linear accessories once', () => {
    const zone = (id: string, name: string, type: string, lengthM: number, openingsAreaM2: number, netAreaM2: number) => ({
      id, name, type, lengthM, heightM: 6, openingsAreaM2, grossAreaM2: lengthM * 6, netAreaM2, insulationThicknessCm: 10, dowelQty: 1220,
      geometryMode: 'dimensions',
      works: [{ id: `i-${id}`, type: 'insulation', quantity: netAreaM2, note: '' }],
    });
    const result = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'professional', objectType: 'house', workType: 'new', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
        fastenerMode: 'project', projectDowelQty: 1220,
        linearScope: { window_sills: 'project', drip_edge: 'project' },
        projectLinear: { window_sills: 28, drip_edge: 18 },
        zones: [
          zone('n', 'Nord', 'north', 12, 13.5, 58.5),
          zone('s', 'Sud', 'south', 12, 17.2, 54.8),
          zone('e', 'Est', 'east', 9, 8.4, 45.6),
          zone('w', 'Vest', 'west', 9, 10.8, 43.2),
        ],
      },
    }, {});

    expect(result.facadeArea).toBe(202.1);
    expect(result.insulationVolumeM3).toBe(20.21);
    expect(result.dowelQty).toBe(1220);
    expect(result.exteriorSillLengthM).toBe(28);
    expect(result.facadeDripEdgeLengthM).toBe(18);
  });

  it('derives fastener quantity from one rate applied to each zone area', () => {
    const result = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'simple', objectType: 'house', workType: 'new', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
        fastenerMode: 'rate', fastenerRatePerM2: 6,
        zones: [
          { id: 'a', name: 'A', type: 'north', lengthM: 10, heightM: 3, openingsAreaM2: 0, grossAreaM2: 30, netAreaM2: 30, geometryMode: 'dimensions', insulationThicknessCm: 10, dowelQty: 999, works: [{ id: 'ia', type: 'insulation', quantity: 30, note: '' }] },
          { id: 'b', name: 'B', type: 'south', lengthM: 8, heightM: 2.5, openingsAreaM2: 0, grossAreaM2: 20, netAreaM2: 20, geometryMode: 'dimensions', insulationThicknessCm: 10, dowelQty: 999, works: [{ id: 'ib', type: 'insulation', quantity: 20, note: '' }] },
        ],
      },
    }, {});

    expect(result.dowelQty).toBe(300);
    expect(result.facadeArea).toBe(50);
  });

  it('uses measured area in manual mode and calculated area in dimensions mode', () => {
    const manual = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'simple', objectType: 'house', workType: 'repair', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
        zones: [{ id: '1', name: 'Nord', type: 'north', lengthM: 12, heightM: 6, openingsAreaM2: 13.5, grossAreaM2: 80, netAreaM2: 70, geometryMode: 'manual', insulationThicknessCm: 0, dowelQty: 0, works: [] }],
      },
    }, {});
    const calculated = deriveFatadeMeasurements(null, {
      facadeProject: {
        version: 1, mode: 'simple', objectType: 'house', workType: 'repair', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
        zones: [{ id: '1', name: 'Nord', type: 'north', lengthM: 12, heightM: 6, openingsAreaM2: 13.5, grossAreaM2: 80, netAreaM2: 70, geometryMode: 'dimensions', insulationThicknessCm: 0, dowelQty: 0, works: [] }],
      },
    }, {});

    expect(manual.facadeArea).toBe(70);
    expect(calculated.facadeArea).toBe(58.5);
  });
});

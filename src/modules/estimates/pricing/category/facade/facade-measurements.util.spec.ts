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
});

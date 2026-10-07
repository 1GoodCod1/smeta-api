import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { panouriSolareBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/panouri-solare.blueprint';
import type { Plan2dData } from '../../plan2d.types';
import { EstimatePricingEngine } from '../../pricing-engine.service';
import { derivePanouriSolareMeasurements } from './solar-measurements.util';

describe('solar measurements (panouri-solare)', () => {
  it('starts empty and ignores plan points instead of inventing commercial quantities', () => {
    const plan = {
      rooms: [],
      points: [
        { id: 'panel-1', type: 'solar_panel' },
        { id: 'panel-2', type: 'solar_panel' },
        { id: 'inverter-1', type: 'inverter' },
      ],
    } as unknown as Plan2dData;

    const result = derivePanouriSolareMeasurements(plan, {}, {});

    expect(result).toMatchObject({
      panelCount: 0,
      stringInverterCount: 0,
      hybridInverterCount: 0,
      mountingRailLengthM: 0,
      optimizerCount: 0,
      dcCableLengthM: 0,
      acCableLengthM: 0,
      electricalTestHours: 0,
      solarPanelSupplyCost: 0,
      inverterSupplyCost: 0,
      batterySupplyCost: 0,
    });
  });

  it('copies exact quantities only for explicitly selected modules', () => {
    const result = derivePanouriSolareMeasurements(
      null,
      {
        enabledWorkModules: [
          'mounting_structure',
          'panels',
          'inverters',
          'batteries',
          'dc_cabling',
          'protection',
          'grounding',
          'commissioning',
        ],
        mountingRailLengthM: 48,
        roofAnchorCount: 36,
        ballastSupportCount: 0,
        panelCount: 18,
        solarPanelSupplyCost: 72_000,
        stringInverterCount: 1,
        hybridInverterCount: 0,
        inverterSupplyCost: 26_000,
        batteryModuleCount: 2,
        batteryCapacityKwh: 10,
        batterySupplyCost: 65_000,
        dcCableLengthM: 90,
        connectorPairCount: 18,
        dcStringCount: 2,
        dcProtectionPanelCount: 1,
        acProtectionPanelCount: 1,
        surgeProtectionDeviceCount: 4,
        groundingConductorLengthM: 30,
        groundingElectrodeCount: 3,
        electricalTestHours: 6,
        commissioningHours: 4,
      },
      {},
    );

    expect(result).toMatchObject({
      mountingRailLengthM: 48,
      roofAnchorCount: 36,
      panelCount: 18,
      solarPanelSupplyCost: 72_000,
      stringInverterCount: 1,
      inverterSupplyCost: 26_000,
      batteryModuleCount: 2,
      batteryCapacityKwh: 10,
      batterySupplyCost: 65_000,
      dcCableLengthM: 90,
      connectorPairCount: 18,
      dcStringCount: 2,
      dcProtectionPanelCount: 1,
      acProtectionPanelCount: 1,
      surgeProtectionDeviceCount: 4,
      groundingConductorLengthM: 30,
      groundingElectrodeCount: 3,
      electricalTestHours: 6,
      commissioningHours: 4,
    });
  });

  it('zeros stale quantities and supplier costs from disabled modules', () => {
    const result = derivePanouriSolareMeasurements(
      null,
      {
        enabledWorkModules: ['panels'],
        panelCount: 12,
        solarPanelSupplyCost: 48_000,
        optimizerCount: 12,
        stringInverterCount: 1,
        inverterSupplyCost: 15_000,
        batteryModuleCount: 2,
        batteryCapacityKwh: 10,
        batterySupplyCost: 50_000,
        dcCableLengthM: 65,
      },
      {},
    );

    expect(result.panelCount).toBe(12);
    expect(result.solarPanelSupplyCost).toBe(48_000);
    expect(result.optimizerCount).toBe(0);
    expect(result.stringInverterCount).toBe(0);
    expect(result.inverterSupplyCost).toBe(0);
    expect(result.batteryModuleCount).toBe(0);
    expect(result.batteryCapacityKwh).toBe(0);
    expect(result.batterySupplyCost).toBe(0);
    expect(result.dcCableLengthM).toBe(0);
  });

  it('builds only selected stages and keeps estimator prices independent', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      enabledWorkModules: ['mounting_structure', 'panels', 'dc_cabling'],
      mountingRailLengthM: 20,
      roofAnchorCount: 16,
      panelCount: 8,
      dcCableLengthM: 40,
      connectorPairCount: 8,
      dcStringCount: 2,
    };
    const measurements = derivePanouriSolareMeasurements(null, diagnostic, {});
    const rules = panouriSolareBlueprint.pricingRules.map((item, index) => ({
      ...item,
      unitPrice: 100 + index,
    }));
    const lines = engine.buildLinesFromRules(rules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: panouriSolareBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(new Set(lines.map((line) => line.stageCode))).toEqual(
      new Set(['structura', 'panouri', 'cablare_dc']),
    );
    expect(lines.some((line) => line.stageCode === 'invertoare')).toBe(false);
    expect(lines.some((line) => line.stageCode === 'protectii')).toBe(false);
    expect(new Set(lines.map((line) => line.unitPrice)).size).toBe(lines.length);
  });
});

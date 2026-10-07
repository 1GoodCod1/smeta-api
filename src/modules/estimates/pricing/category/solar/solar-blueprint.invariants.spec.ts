import { CATEGORY_BLUEPRINTS } from '../../../../../../prisma/estimates/estimate-blueprints/registry';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';

const config = CATEGORY_BLUEPRINTS['panouri-solare'];

describe('panouri-solare blueprint invariants', () => {
  it('starts fully empty and has no unreachable plan configuration', () => {
    expect(config.workModules?.every((module) => module.defaultEnabled === false)).toBe(true);
    expect(config.siteFloorApplicable).toBe(false);
    expect(config.planPointTypes).toEqual([]);
  });

  it('models a professional photovoltaic installation explicitly', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'mountingRailLengthM',
      'roofAnchorCount',
      'panelCount',
      'stringInverterCount',
      'hybridInverterCount',
      'batteryModuleCount',
      'batteryCapacityKwh',
      'dcCableLengthM',
      'acCableLengthM',
      'dcProtectionPanelCount',
      'groundingConductorLengthM',
      'bidirectionalMeterCount',
      'monitoringGatewayCount',
      'electricalTestHours',
      'documentationSetCount',
      'evChargerCount',
      'craneHours',
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  it('removes inferred power, generic booleans and hidden multipliers', () => {
    const keys = new Set((config.customFields ?? []).map((field) => field.key));
    for (const key of [
      'systemPowerKw',
      'panelWp',
      'roofType',
      'gridConnection',
      'permitsRequired',
      'monitoringRequired',
      'cableLengthM',
      'inverterCount',
      'batteryCapacity',
      'solarElectricalEquipmentCost',
    ]) {
      expect(keys.has(key)).toBe(false);
    }
    for (const item of config.pricingRules) {
      expect(item.wastePct).toBeUndefined();
      expect(item.laborUnitPriceMultiplierKey).toBeUndefined();
      expect(item.materialUnitPriceMultiplierKey).toBeUndefined();
    }
    expect(config.accessDifficultyImpact?.appliesToMaterial).not.toBe(true);
  });

  it('uses semantic units for hours, lengths, storage capacity, costs and counts', () => {
    for (const field of config.customFields ?? []) {
      if (field.key.endsWith('Cost')) expect(field.unit).toBe('MDL');
      else if (field.key.endsWith('Hours')) expect(field.unit).toBe('ore');
      else if (field.key.endsWith('LengthM')) expect(field.unit).toBe('m');
      else if (field.key === 'batteryCapacityKwh') expect(field.unit).toBe('kWh');
      else expect(field.unit).toBe('buc');
    }
  });

  it('separates material and labor for measurable installed components', () => {
    for (const qtyKey of [
      'mountingRailLengthM',
      'roofAnchorCount',
      'ballastSupportCount',
      'optimizerCount',
      'microinverterCount',
      'dcCableLengthM',
      'acCableLengthM',
      'dcProtectionPanelCount',
      'acProtectionPanelCount',
      'surgeProtectionDeviceCount',
      'groundingConductorLengthM',
      'groundingElectrodeCount',
      'bidirectionalMeterCount',
      'monitoringGatewayCount',
      'smartMeterCount',
      'evChargerCount',
      'evCableLengthM',
    ]) {
      const kinds = new Set(
        config.pricingRules.filter((rule) => rule.qtyKey === qtyKey).map((rule) => rule.kind),
      );
      expect(kinds).toEqual(new Set(['material', 'labor']));
    }
  });

  it('keeps supplier costs inside the modules that consume them', () => {
    const expectedOwners: Record<string, string> = {
      solarPanelSupplyCost: 'panels',
      inverterSupplyCost: 'inverters',
      batterySupplyCost: 'batteries',
    };

    for (const [key, owner] of Object.entries(expectedOwners)) {
      const fieldOwner = config.workModules?.find((module) => module.fieldKeys.includes(key));
      const costRule = config.pricingRules.find((item) => item.qtyKey === key);
      expect(fieldOwner?.key).toBe(owner);
      expect(costRule?.moduleKey).toBe(owner);
    }
  });

  it('warns about incomplete system links without inventing quantities', () => {
    const warnings = runSanityChecks(
      'panouri-solare',
      {
        panelCount: 12,
        mountingRailLengthM: 0,
        roofAnchorCount: 0,
        ballastSupportCount: 0,
        stringInverterCount: 1,
        hybridInverterCount: 0,
        microinverterCount: 0,
        dcStringCount: 0,
        dcCableLengthM: 0,
        electricalTestHours: 0,
        commissioningHours: 2,
      },
      {
        enabledWorkModules: ['panels', 'inverters', 'commissioning'],
      },
      config,
    );

    expect(warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining([
      'solarMountingSystemMissing',
      'solarDcCircuitIncomplete',
      'solarCommissioningIncomplete',
    ]));
    expect(warnings.map((warning) => warning.key)).not.toContain('solarPowerConversionMissing');
  });

  it('requires an explicit power-conversion device when panels are present', () => {
    const warnings = runSanityChecks(
      'panouri-solare',
      {
        panelCount: 8,
        mountingRailLengthM: 20,
        stringInverterCount: 0,
        hybridInverterCount: 0,
        microinverterCount: 0,
      },
      {
        enabledWorkModules: ['panels', 'mounting_structure'],
      },
      config,
    );

    expect(warnings.map((warning) => warning.key)).toContain('solarPowerConversionMissing');
  });
});

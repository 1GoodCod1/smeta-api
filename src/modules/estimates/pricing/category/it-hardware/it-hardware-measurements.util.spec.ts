import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { itHardwareBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/it-hardware.blueprint';
import { EstimatePricingEngine } from '../../pricing-engine.service';
import { deriveItHardwareMeasurements } from './it-hardware-measurements.util';

describe('IT hardware measurements (it-hardware)', () => {
  it('starts empty and does not invent a diagnostic, component, license or service', () => {
    const result = deriveItHardwareMeasurements(null, {}, {});

    expect(result).toMatchObject({
      desktopDiagnosticCount: 0,
      laptopDiagnosticCount: 0,
      cpuCount: 0,
      motherboardCount: 0,
      ramModuleCount: 0,
      gpuCount: 0,
      nvmeSsdCount: 0,
      psuCount: 0,
      desktopAssemblyCount: 0,
      osInstallCount: 0,
      softwareLicensesCost: 0,
      replacementPartsCost: 0,
      itEquipmentLogisticsCost: 0,
    });
  });

  it('copies exact quantities only for selected modules', () => {
    const result = deriveItHardwareMeasurements(
      null,
      {
        enabledWorkModules: [
          'diagnostic_hw',
          'core_components',
          'storage_components',
          'power_case',
          'cooling',
          'assembly',
          'component_installation',
          'software',
        ],
        desktopDiagnosticCount: 2,
        laptopDiagnosticCount: 1,
        cpuCount: 2,
        motherboardCount: 2,
        ramModuleCount: 4,
        gpuCount: 1,
        nvmeSsdCount: 2,
        sataSsdCount: 1,
        hddCount: 3,
        psuCount: 2,
        caseCount: 2,
        cpuCoolerCount: 2,
        caseFanCount: 6,
        thermalPasteCount: 2,
        desktopAssemblyCount: 2,
        ramInstallCount: 4,
        storageInstallCount: 3,
        osInstallCount: 2,
        driverSetupCount: 2,
        dataMigrationCount: 1,
        softwareLicensesCost: 1800,
      },
      {},
    );

    expect(result).toMatchObject({
      desktopDiagnosticCount: 2,
      laptopDiagnosticCount: 1,
      cpuCount: 2,
      motherboardCount: 2,
      ramModuleCount: 4,
      gpuCount: 1,
      nvmeSsdCount: 2,
      sataSsdCount: 1,
      hddCount: 3,
      psuCount: 2,
      caseCount: 2,
      cpuCoolerCount: 2,
      caseFanCount: 6,
      thermalPasteCount: 2,
      desktopAssemblyCount: 2,
      ramInstallCount: 4,
      storageInstallCount: 3,
      osInstallCount: 2,
      driverSetupCount: 2,
      dataMigrationCount: 1,
      softwareLicensesCost: 1800,
    });
  });

  it('zeros stale values owned by disabled modules', () => {
    const result = deriveItHardwareMeasurements(
      null,
      {
        enabledWorkModules: ['core_components'],
        cpuCount: 1,
        ramModuleCount: 2,
        gpuCount: 1,
        nvmeSsdCount: 3,
        desktopAssemblyCount: 1,
        osInstallCount: 1,
        softwareLicensesCost: 1500,
        replacementPartsCost: 900,
      },
      {},
    );

    expect(result.cpuCount).toBe(1);
    expect(result.ramModuleCount).toBe(2);
    expect(result.gpuCount).toBe(1);
    expect(result.nvmeSsdCount).toBe(0);
    expect(result.desktopAssemblyCount).toBe(0);
    expect(result.osInstallCount).toBe(0);
    expect(result.softwareLicensesCost).toBe(0);
    expect(result.replacementPartsCost).toBe(0);
  });

  it('keeps component purchases and installation labor independent', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      enabledWorkModules: ['core_components', 'component_installation'],
      cpuCount: 1,
      ramModuleCount: 2,
      gpuCount: 1,
      cpuInstallCount: 1,
      ramInstallCount: 2,
    };
    const measurements = deriveItHardwareMeasurements(null, diagnostic, {});
    const rules = itHardwareBlueprint.pricingRules.map((item, index) => ({
      ...item,
      unitPrice: 100 + index,
    }));
    const lines = engine.buildLinesFromRules(rules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: itHardwareBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(lines.some((line) => line.description === 'Procesor (CPU) — echipament' && line.kind === 'material')).toBe(true);
    expect(lines.some((line) => line.description === 'Montaj procesor — lucrări' && line.kind === 'labor')).toBe(true);
    expect(lines.some((line) => line.description === 'Placă de bază — echipament')).toBe(false);
    expect(lines.some((line) => line.stageCode === 'asamblare')).toBe(false);
    expect(new Set(lines.map((line) => line.unitPrice)).size).toBe(lines.length);
  });
});

import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import { CalculatorService } from './calculator.service';
import type { ItProject } from '../modules/estimates/pricing/category/it-hardware/it-hardware-project';

function project(): ItProject {
  return {
    version: 1 as const,
    customerType: 'private', serviceLocation: 'workshop', locality: 'Chișinău', quoteValidDays: 7,
    defaultCurrency: 'MDL', defaultExchangeRate: 1, dataAccessAuthorized: false, backupStatus: 'not_confirmed',
    dataRetentionDays: 0, deleteTemporaryData: true, credentialsTransferredSeparately: false, serialsRecorded: false,
    functionalTestCompleted: false, licensesDelivered: false, warrantyDocumentsDelivered: false, acceptanceConfirmed: false,
    devices: [{
      id: 'device-1', name: 'PC contabilitate', type: 'desktop', owner: 'client', brand: '', model: '', serial: '', notes: '', licenseStatus: 'not_applicable',
      compatibilityConfirmed: false, powerSizingConfirmed: false, networkTestingConfirmed: false, repairApproved: false,
      equipment: [{
        id: 'item-1', type: 'cpu', name: '', brand: 'AMD', model: 'Ryzen 5', sku: '', serial: '', source: 'provider', condition: 'new', unit: 'buc',
        quantity: 1, supplier: 'Furnizor', purchaseCurrency: 'EUR', purchaseUnitPrice: 100, exchangeRate: 20,
        pricingMode: 'markup', markupPct: 10, saleUnitPriceMdl: 0, warrantyMonths: 24,
      }],
      services: [{ id: 'service-1', type: 'diagnostic', description: '', unit: 'buc', quantity: 1, unitPriceMdl: 300 }],
    }],
    generalServices: [],
  };
}

describe('CalculatorService structured IT hardware', () => {
  it('creates model-specific equipment and service lines with final direct prices', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const result = calculator.calculate({
      categorySlug: 'it-hardware', locale: 'ru', diagnostic: { itProject: project() }, unitPrices: {}, marginPct: 40, riskReservePct: 0, vatRate: 0,
    });

    expect(result.assumptions.marginPct).toBe(0);
    expect(result.totals.materialTotal).toBe(2200);
    expect(result.totals.laborTotal).toBe(300);
    expect(result.totals.grandTotal).toBe(2500);
    expect(result.pricing.complete).toBe(true);
    expect(result.stages.flatMap((stage) => stage.lines).map((line) => line.description)).toEqual(expect.arrayContaining([
      expect.stringContaining('AMD Ryzen 5'),
      expect.stringContaining('Диагностика'),
    ]));
  });

  it('reports missing direct prices and safety decisions', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const input = project();
    input.devices[0].equipment[0].purchaseUnitPrice = 0;
    input.devices[0].services.push({ id: 'service-2', type: 'os_install', description: '', unit: 'buc', quantity: 1, unitPriceMdl: 250 });
    input.devices[0].services.push({ id: 'service-3', type: 'data_migration', description: '', unit: 'buc', quantity: 1, unitPriceMdl: 400 });
    const result = calculator.calculate({ categorySlug: 'it-hardware', locale: 'ru', diagnostic: { itProject: input }, unitPrices: {} });

    expect(result.pricing.complete).toBe(false);
    expect(result.warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining([
      'itEquipmentPriceMissing', 'itLicenseStatusMissing', 'itDataAuthorizationMissing', 'itBackupDecisionMissing',
    ]));
  });

  it('ignores stale legacy catalogue quantities when a structured project is present', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const result = calculator.calculate({
      categorySlug: 'it-hardware',
      locale: 'ru',
      diagnostic: {
        itProject: project(),
        enabledWorkModules: ['core_components', 'diagnostic_hw'],
        cpuCount: 99,
        desktopDiagnosticCount: 5,
      },
      unitPrices: {},
      marginPct: 40,
      riskReservePct: 0,
      vatRate: 0,
    });

    expect(result.totals.grandTotal).toBe(2500);
    expect(result.stages.flatMap((stage) => stage.lines).some((line) => line.description.includes('Procesor (CPU)'))).toBe(false);
  });

  it('prices structured cabling by meter and tracks network acceptance', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const input = project();
    input.devices[0].type = 'network';
    input.devices[0].equipment[0] = { ...input.devices[0].equipment[0], type: 'network_cable', unit: 'm', brand: 'Lanberg', model: 'Cat.6 UTP', quantity: 25, purchaseCurrency: 'MDL', purchaseUnitPrice: 8, exchangeRate: 1, markupPct: 25 };
    input.devices[0].services = [{ id: 'service-network', type: 'network', description: '', unit: 'buc', quantity: 1, unitPriceMdl: 500 }];

    const pending = calculator.calculate({ categorySlug: 'it-hardware', locale: 'ru', diagnostic: { itProject: input }, unitPrices: {} });
    const cable = pending.stages.flatMap((stage) => stage.lines).find((line) => line.description.includes('Cat.6 UTP'));
    expect(cable?.unit).toBe('m');
    expect(cable?.lineTotal).toBe(250);
    expect(pending.warnings.map((warning) => warning.key)).toContain('itNetworkTestingUnconfirmed');

    input.devices[0].networkTestingConfirmed = true;
    const accepted = calculator.calculate({ categorySlug: 'it-hardware', locale: 'ru', diagnostic: { itProject: input }, unitPrices: {} });
    expect(accepted.warnings.map((warning) => warning.key)).not.toContain('itNetworkTestingUnconfirmed');
  });
});

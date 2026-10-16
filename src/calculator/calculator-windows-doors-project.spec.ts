import { CalculatorService } from './calculator.service';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import type { WindowsDoorsProject } from '../modules/estimates/pricing/category/windows-doors/windows-doors-project';

function project(): WindowsDoorsProject {
  return {
    version: 1, mode: 'pro', title: 'Apartament test', location: 'Chișinău', workType: 'replacement', quoteValidDays: 7, warrantyMonths: 24, totalDurationDays: 3,
    measurementStatus: 'available', joinerySpecificationStatus: 'available', installationMethodStatus: 'available', materialCertificatesIncluded: true, hiddenWorksRecordsIncluded: true, photoRecordsIncluded: true, handoverIncluded: true,
    products: [{
      id: 'window-1', name: 'Fereastră bucătărie', kind: 'window', material: 'pvc', installationType: 'warm', supplyIncluded: true, installationIncluded: true,
      widthMm: 1000, heightMm: 1500, openingWidthMm: 1030, openingHeightMm: 1530, quantity: 2, substrate: 'brick', revealDepthMm: 0, sillSideAllowanceMm: 0, dripSideAllowanceMm: 0,
      sealingLengthMOverride: 0, warmInnerTapeLengthMOverride: 0, warmOuterTapeLengthMOverride: 0, interiorSillLengthMOverride: 0, exteriorDripLengthMOverride: 0, slopeAreaM2Override: 2,
      foamTubes: 0, fixingCount: 0, fixingSpacingMm: 0,
      dismantleExisting: true, disposalIncluded: true, interiorSill: true, exteriorDrip: false, slopesIncluded: true, mosquitoNet: false, mosquitoNetQuantity: 0, highAccess: false,
      productUnitPriceMdl: 1000, installationUnitPriceMdl: 200, dismantlingUnitPriceMdl: 50, disposalUnitPriceMdl: 30, sealingPriceMdlPerM: 10, foamUnitPriceMdl: 0, fixingUnitPriceMdl: 0,
      warmInnerTapePriceMdlPerM: 5, warmOuterTapePriceMdlPerM: 6, interiorSillPriceMdlPerM: 20, exteriorDripPriceMdlPerM: 0, slopePriceMdlPerM2: 30, mosquitoNetUnitPriceMdl: 0,
      profileSystem: 'PVC 70', profileDepthMm: 70, chambersCount: 5, reinforcementSpec: 'oțel', glassSpec: 'tripan', openingSpec: 'oscilo-batant', hardwareBrand: 'test', colorInterior: 'alb', colorExterior: 'alb',
      uwWm2k: 1.1, ugWm2k: .7, solarFactor: .5, acousticRwDb: 34, airPermeabilityClass: '4', watertightnessClass: 'E750', windResistanceClass: 'C3', safetyGlass: false, childSafetyIncluded: false, microVentilationIncluded: true, thresholdSpec: '', lockSpec: '', documentsConfirmed: true,
      supplier: 'Furnizor', quoteDate: '2026-10-14', priceSource: 'supplier_offer', sourceCurrency: 'MDL', sourceUnitPrice: 1000, sourceExchangeRate: 1, acceptanceCriteria: 'Funcționare și etanșare verificate', notes: '',
    }], extras: [],
  };
}

function calculate(input: WindowsDoorsProject) {
  return new CalculatorService(new EstimatePricingEngine()).calculate({ categorySlug: 'okna-dveri', locale: 'ru', diagnostic: { windowsDoorsProject: input }, unitPrices: {} });
}

describe('CalculatorService structured windows and doors project', () => {
  it('derives exact rows and ignores legacy coefficients', () => {
    const result = new CalculatorService(new EstimatePricingEngine()).calculate({
      categorySlug: 'okna-dveri', locale: 'ru', diagnostic: { windowsDoorsProject: project(), windowCount: 999, enabledWorkModules: ['windows'] }, unitPrices: {}, accessDifficulty: 'difficult', urgency: 'emergency', marginPct: 40, riskReservePct: 0, vatRate: 0,
    });
    expect(result.assumptions).toMatchObject({ laborMultiplier: 1, materialMultiplier: 1, includeMaterials: true, marginPct: 0 });
    expect(result.durationDays).toBe(3);
    expect(result.totals.materialTotal).toBe(2150);
    expect(result.totals.laborTotal).toBe(720);
    expect(result.pricing.complete).toBe(true);
    expect(result.stages.flatMap((stage) => stage.lines).some((line) => line.qty === 999)).toBe(false);
    expect(result.quality.supplierQuotesMissing).toBe(false);
    expect(result.projectSummary).toMatchObject({ type: 'windows_doors', productCount: 2, totalAreaM2: 3 });
  });

  it('puts exterior doors in the door stage and service in the adjustment stage', () => {
    const input = project();
    input.products.push({ ...input.products[0], id: 'door', name: 'Ușă', kind: 'exterior_door', installationType: 'standard', widthMm: 900, heightMm: 2100, openingWidthMm: 930, openingHeightMm: 2130, quantity: 1, dismantleExisting: false, disposalIncluded: false, interiorSill: false, slopesIncluded: false, warmInnerTapePriceMdlPerM: 0, warmOuterTapePriceMdlPerM: 0 });
    input.products.push({ ...input.products[0], id: 'service', name: 'Reglaj', kind: 'service', installationType: 'service', widthMm: 0, heightMm: 0, openingWidthMm: 0, openingHeightMm: 0, quantity: 1, productUnitPriceMdl: 0, installationUnitPriceMdl: 150, dismantleExisting: false, disposalIncluded: false, interiorSill: false, slopesIncluded: false, sealingPriceMdlPerM: 0, warmInnerTapePriceMdlPerM: 0, warmOuterTapePriceMdlPerM: 0 });
    const lines = calculate(input).stages.flatMap((stage) => stage.lines);
    expect(lines.find((line) => line.description.includes('Ușă'))?.stageCode).toBe('montaj_usi');
    expect(lines.find((line) => line.description.includes('Reglaj'))?.stageCode).toBe('reglaj');
  });

  it('warns about invalid dimensions, warm tapes and old frames without disposal', () => {
    const input = project(); input.products[0].widthMm = 0; input.products[0].warmOuterTapePriceMdlPerM = 0; input.products[0].disposalIncluded = false;
    const keys = calculate(input).warnings.map((warning) => warning.key);
    expect(keys).toEqual(expect.arrayContaining(['joineryDimensionsMissing', 'joineryWarmTapeMissing', 'joineryRemovalDisposalMissing']));
  });

  it('respects supply/install scope and exact quantity overrides', () => {
    const input = project(); const item = input.products[0];
    item.supplyIncluded = false; item.sealingLengthMOverride = 12; item.warmInnerTapeLengthMOverride = 13; item.warmOuterTapeLengthMOverride = 14;
    const lines = calculate(input).stages.flatMap((stage) => stage.lines);
    expect(lines.some((line) => line.description.includes('изделие'))).toBe(false);
    expect(lines.find((line) => line.description.includes('герметизация'))?.qty).toBe(12);
    expect(lines.find((line) => line.description.includes('внутренняя лента'))?.qty).toBe(13);
    expect(lines.find((line) => line.description.includes('наружная лента'))?.qty).toBe(14);
  });

  it('requires an explicit access line for difficult/high work', () => {
    const input = project(); input.products[0].highAccess = true;
    expect(calculate(input).warnings.map((warning) => warning.key)).toContain('joineryHighAccessCostMissing');
    input.extras.push({ id: 'lift', phase: 'access', name: 'Ridicare', resourceType: 'subcontract', unit: 'lump', quantity: 1, unitPriceMdl: 500, acceptanceCriteria: '' });
    expect(calculate(input).warnings.map((warning) => warning.key)).not.toContain('joineryHighAccessCostMissing');
  });

  it('accepts a realistic multi-product schedule', () => {
    const input = project();
    input.products = Array.from({ length: 30 }, (_, index) => ({ ...input.products[0], id: `window-${index}`, name: `Fereastră ${index + 1}` }));
    expect(() => calculate(input)).not.toThrow();
  });
});

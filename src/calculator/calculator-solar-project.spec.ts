import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import {
  readSolarProject,
  solarStringValues,
  type SolarProject,
} from '../modules/estimates/pricing/category/solar/solar-project';
import { CalculatorService } from './calculator.service';

function project(): SolarProject {
  return {
    version: 1,
    mode: 'pro',
    title: 'Casa test',
    location: 'Chișinău',
    consumerType: 'household',
    dso: 'premier',
    connectionMode: 'grid',
    architecture: 'string',
    phases: 'three',
    contractedPowerKw: 6,
    requestedExportKw: 4,
    annualConsumptionKwh: 7_000,
    targetPowerKwp: 4.5,
    quoteValidDays: 7,
    warrantyMonths: 24,
    totalDurationDays: 12,
    gridApplicationStatus: 'available',
    connectionNoticeStatus: 'available',
    electricalProjectStatus: 'available',
    coordinationStatus: 'available',
    structuralAssessmentStatus: 'not_required',
    supplierContractStatus: 'available',
    commissioningStatus: 'available',
    shadingReviewed: true,
    fireSafetyReviewed: true,
    fallProtectionIncluded: true,
    lightningProtectionReviewed: true,
    groundingMeasured: true,
    antiIslandingConfirmed: true,
    labelsIncluded: true,
    testReportIncluded: true,
    asBuiltIncluded: true,
    warrantiesIncluded: true,
    monitoringHandoverIncluded: true,
    zones: [{
      id: 'zone-1', name: 'Sol', mountingType: 'ground', usableAreaM2: 30,
      tiltDeg: 30, azimuthDeg: 180, shadingPct: 0, roofCovering: '',
      structureConfirmed: true, fireAccessConfirmed: true, waterproofingConfirmed: true,
      railLengthM: 20, anchorCount: 20, ballastKg: 0, notes: '',
      railMaterialUnitPriceMdl: 30, railLaborUnitPriceMdl: 10,
      anchorMaterialUnitPriceMdl: 15, anchorLaborUnitPriceMdl: 5,
      ballastMaterialUnitPriceMdl: 0,
    }],
    panels: [{
      id: 'panel-1', zoneId: 'zone-1', manufacturer: 'Test', model: 'PV450', count: 10, powerW: 450,
      vocV: 40, vmpV: 33, iscA: 12, impA: 11, tempCoeffVocPctC: -0.28, tempCoeffVmpPctC: -0.30,
      bifacial: false, supplyUnitPriceMdl: 1_000, installationUnitPriceMdl: 100,
      supplier: 'Furnizor', quoteDate: '2026-10-14', priceSource: 'quote', sourceCurrency: 'MDL',
      sourceUnitPrice: 1_000, sourceExchangeRate: 1, warrantyYears: 20, documentsConfirmed: true,
    }],
    inverters: [{
      id: 'inverter-1', kind: 'string', manufacturer: 'Test', model: 'INV4', count: 1,
      acPowerKw: 4, maxDcVoltageV: 600, mpptMinV: 100, mpptMaxV: 550,
      maxInputCurrentA: 20, mpptCount: 2, inputsPerMppt: 1, phases: 'three',
      supplyUnitPriceMdl: 5_000, installationUnitPriceMdl: 500,
      supplier: 'Furnizor', quoteDate: '2026-10-14', priceSource: 'quote', sourceCurrency: 'MDL',
      sourceUnitPrice: 5_000, sourceExchangeRate: 1, warrantyYears: 10,
      gridCodeConfirmed: true, documentsConfirmed: true,
    }],
    batteries: [],
    optimizers: [],
    strings: [{
      id: 'string-1', name: 'String 1', panelId: 'panel-1', inverterId: 'inverter-1', zoneId: 'zone-1',
      panelCount: 10, mpptNumber: 1, parallelStrings: 1, minDesignTempC: -20, maxCellTempC: 70,
    }],
    routes: [
      { id: 'dc', name: 'DC', kind: 'dc', lengthM: 20, conductorMaterial: 'copper', sectionMm2: 6, cores: 2, designCurrentA: 12, voltageDropPct: 1, installationMethod: 'tavă', materialUnitPriceMdl: 50, laborUnitPriceMdl: 20 },
      { id: 'ac', name: 'AC', kind: 'ac', lengthM: 0, conductorMaterial: 'copper', sectionMm2: 6, cores: 5, designCurrentA: 10, voltageDropPct: 1, installationMethod: 'tavă', materialUnitPriceMdl: 50, laborUnitPriceMdl: 20 },
    ],
    protections: [
      { id: 'dc-protection', name: 'Protecție DC', side: 'dc', protectionType: 'SPD', rating: '600 V', count: 1, materialUnitPriceMdl: 100, installationUnitPriceMdl: 50 },
      { id: 'ac-protection', name: 'Protecție AC', side: 'ac', protectionType: 'MCB', rating: '16 A', count: 1, materialUnitPriceMdl: 100, installationUnitPriceMdl: 50 },
    ],
    workItems: [{
      id: 'work-1', phase: 'design', name: 'Proiectare', resourceType: 'labor', unit: 'hours',
      quantity: 5, unitPriceMdl: 200, supplier: '', quoteDate: '', acceptanceCriteria: 'Proiect predat',
    }],
    milestones: [{ id: 'milestone-1', name: 'Predare', paymentPct: 100, durationDays: 12, acceptance: 'Proces-verbal' }],
  };
}

function calculate(input: SolarProject) {
  return new CalculatorService(new EstimatePricingEngine()).calculate({
    categorySlug: 'panouri-solare', locale: 'ru', diagnostic: { solarProject: input }, unitPrices: {},
    accessDifficulty: 'difficult', urgency: 'emergency', marginPct: 40, riskReservePct: 0, vatRate: 0,
  });
}

describe('CalculatorService structured solar project', () => {
  it('uses only explicit project quantities and prices without hidden multipliers', () => {
    const result = calculate(project());

    expect(result.assumptions).toMatchObject({ laborMultiplier: 1, materialMultiplier: 1, includeMaterials: true, marginPct: 0 });
    expect(result.durationDays).toBe(12);
    expect(result.totals.grandTotalWithVat).toBe(20_400);
    expect(result.resourceTotals).toMatchObject({ labor: 3_300, material: 1_600, equipment: 15_500, subcontract: 0 });
    expect(result.pricing.complete).toBe(true);
    expect(result.projectSummary).toMatchObject({ type: 'solar', panelCount: 10, dcPowerKwp: 4.5, acPowerKw: 4 });
  });

  it('keeps active zero-price rows visible and marks pricing incomplete', () => {
    const input = project();
    input.panels[0].installationUnitPriceMdl = 0;
    const result = calculate(input);

    expect(result.pricing.complete).toBe(false);
    expect(result.pricing.missingRuleKeys).toHaveLength(1);
    expect(result.warnings.find((warning) => warning.key === 'solarPriceMissing')?.message).toContain('1');
  });

  it('checks cold Voc, hot Vmp and MPPT limits from the entered datasheets', () => {
    const input = project();
    const values = solarStringValues(input, input.strings[0]);
    expect(values.vocColdV).toBeCloseTo(450.4, 5);
    expect(values.vmpHotV).toBeCloseTo(285.45, 5);

    input.inverters[0].maxDcVoltageV = 400;
    expect(calculate(input).warnings.map((warning) => warning.key)).toContain('solarStringElectricalLimits');
  });

  it('sanitizes untrusted project payloads before calculation', () => {
    const parsed = readSolarProject({
      version: 1, mode: 'invalid', connectionMode: 'invalid', architecture: 'invalid',
      quoteValidDays: -10, panels: [{ id: 'p', count: -5, powerW: Number.POSITIVE_INFINITY }],
      zones: 'not-an-array', inverters: [], batteries: [], strings: [], routes: [], protections: [], workItems: [], milestones: [],
    });

    expect(parsed).not.toBeNull();
    expect(parsed).toMatchObject({ mode: 'lite', connectionMode: 'grid', architecture: 'string', quoteValidDays: 0 });
    expect(parsed?.panels[0]).toMatchObject({ count: 0, powerW: 0 });
    expect(parsed?.zones).toEqual([]);
  });
});

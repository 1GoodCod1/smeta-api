import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import {
  readRoofProject,
  roofZoneArea,
  type RoofItem,
  type RoofProject,
  type RoofZone,
} from '../modules/estimates/pricing/category/roofing/roof-project';
import { CalculatorService } from './calculator.service';

function item(values: Partial<RoofItem>): RoofItem {
  return {
    id: 'item', templateKey: '', zoneId: 'zone', phaseType: 'covering', name: '', resourceType: 'labor',
    unit: 'pcs', quantityBasis: 'manual', quantity: 0, quantityFactor: 1, reservePct: 0, unitPriceMdl: 0,
    description: '', acceptanceCriteria: '', quantitySource: 'drawings', priceSource: 'estimator',
    supplier: '', quoteDate: '', sourceCurrency: 'MDL', sourceUnitPrice: 0, sourceExchangeRate: 1,
    ...values,
  };
}

function zone(values: Partial<RoofZone> = {}): RoofZone {
  return {
    id: 'zone', name: 'Acoperiș principal', system: 'pitched', shape: 'gable', geometryMode: 'rectangle',
    widthM: 8, lengthM: 10, overhangM: 0.5, slopeDegrees: 30, measuredAreaM2: 0, repairAreaM2: 0,
    coveringType: 'metal_tile', existingCovering: 'metal', asbestosAreaM2: 0,
    insulationThicknessMm: 200, insulationLambdaWmk: 0.036, flatSlopePct: 0, drainDiameterMm: 0,
    ridgeM: 11, hipsM: 0, valleysM: 0, eavesM: 22, vergesM: 10, wallJunctionsM: 0,
    parapetsM: 0, guttersM: 22, downpipesM: 14, drainsCount: 2, emergencyOverflowsCount: 0,
    chimneysCount: 1, skylightsCount: 0, penetrationsCount: 0, notes: '',
    ...values,
  };
}

function project(): RoofProject {
  return {
    version: 1, mode: 'pro', title: 'Casă test', location: 'Chișinău', workType: 'replacement',
    roofSystem: 'pitched', buildingHeightM: 7, totalDurationDays: 14, quoteValidDays: 7, warrantyMonths: 24,
    projectStatus: 'available', permitStatus: 'not_required', structuralAssessmentStatus: 'available',
    snowWindLoadsConfirmed: true, thermalDesignConfirmed: true, drainageDesignConfirmed: true,
    fireSolutionConfirmed: true, materialCompatibilityConfirmed: true, manufacturerInstructionsIncluded: true,
    asbestosSurveyStatus: 'not_required', asbestosHandlingIncluded: false, asbestosTransportIncluded: false,
    asbestosDisposalEvidenceIncluded: false, fallProtectionPlanIncluded: true,
    temporaryWeatherProtectionIncluded: true, substrateAccepted: true, moistureAccepted: true,
    hiddenWorksRecordsIncluded: true, materialCertificatesIncluded: true, photoRecordsIncluded: true,
    watertightnessTestIncluded: true, handoverIncluded: true,
    zones: [zone()],
    items: [
      item({ id: 'cover', name: 'Învelitoare', resourceType: 'material', unit: 'm2', quantityBasis: 'roof_area', reservePct: 10, unitPriceMdl: 100, acceptanceCriteria: 'Suprafață completă' }),
      item({ id: 'install', name: 'Montaj', resourceType: 'labor', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 50, acceptanceCriteria: 'Fixare conform sistem' }),
      item({ id: 'ridge', name: 'Coamă', resourceType: 'material', phaseType: 'sheet_metal', unit: 'm', quantityBasis: 'ridge', unitPriceMdl: 30, acceptanceCriteria: 'Etanș' }),
      item({ id: 'drains', name: 'Receptoare', resourceType: 'labor', phaseType: 'drainage', unit: 'pcs', quantityBasis: 'drains', unitPriceMdl: 200, acceptanceCriteria: 'Probă apă' }),
    ],
    milestones: [{ id: 'payment', name: 'Predare', paymentPct: 100, durationDays: 14, acceptance: 'Proces-verbal' }],
  };
}

function calculate(input: RoofProject) {
  return new CalculatorService(new EstimatePricingEngine()).calculate({
    categorySlug: 'acoperis', locale: 'ru', diagnostic: { roofProject: input }, unitPrices: {},
  });
}

describe('CalculatorService structured roof project', () => {
  it('prices visible geometry links, rounds quantity equally, and ignores legacy adjustments', () => {
    const input = project();
    const area = roofZoneArea(input.zones[0]);
    const result = new CalculatorService(new EstimatePricingEngine()).calculate({
      categorySlug: 'acoperis', locale: 'ru',
      diagnostic: { roofProject: input, baseArea: 9999, roofSlope: 70, enabledWorkModules: ['covering'], materialIncluded: false, customDurationDays: 365 },
      unitPrices: {}, accessDifficulty: 'difficult', urgency: 'emergency', marginPct: 40, riskReservePct: 0, vatRate: 0,
    });
    const roundedAreaWithReserve = Math.round(area * 1.1 * 100) / 100;
    expect(area).toBeCloseTo(114.3154, 4);
    expect(result.assumptions).toMatchObject({ laborMultiplier: 1, materialMultiplier: 1, includeMaterials: true, marginPct: 0 });
    expect(result.durationDays).toBe(14);
    expect(result.totals.materialTotal).toBe(Math.round(roundedAreaWithReserve * 100 + 11 * 30));
    expect(result.totals.laborTotal).toBe(Math.round((Math.round(area * 100) / 100) * 50 + 2 * 200));
    expect(result.pricing.complete).toBe(true);
    expect(result.quality.missingFields).toEqual([]);
    expect(result.quality.supplierQuotesMissing).toBe(false);
    expect(result.stages.flatMap((stage) => stage.lines).some((line) => line.qty === 9999)).toBe(false);
  });

  it('keeps equipment and subcontract visible as separate resource totals', () => {
    const input = project();
    input.items.push(item({ id: 'lift', name: 'Nacelă', phaseType: 'access', resourceType: 'equipment', unit: 'days', quantity: 2, unitPriceMdl: 500 }));
    input.items.push(item({ id: 'specialist', name: 'Specialist', phaseType: 'survey_safety', resourceType: 'subcontract', unit: 'lump', quantity: 1, unitPriceMdl: 800 }));
    const result = calculate(input);
    expect(result.resourceTotals.equipment).toBe(1000);
    expect(result.resourceTotals.subcontract).toBe(800);
    expect(result.stages.flatMap((stage) => stage.lines).find((line) => line.ruleKey === 'roof-project#lift')?.unit).toBe('дн.');
  });

  it('converts a measured basis into the selected final unit and applies reserve to pieces', () => {
    const input = project();
    input.zones[0].geometryMode = 'measured';
    input.zones[0].measuredAreaM2 = 100;
    input.items = [item({ id: 'fasteners', name: 'Fixări', resourceType: 'material', unit: 'pcs', quantityBasis: 'roof_area', quantityFactor: 8, reservePct: 10, unitPriceMdl: 2 })];
    const result = calculate(input);
    const line = result.stages.flatMap((stage) => stage.lines).find((row) => row.ruleKey === 'roof-project#fasteners');
    expect(line).toMatchObject({ qty: 880, unit: 'шт.', lineTotal: 1760 });
  });

  it('migrates legacy linked quantities to their canonical unit', () => {
    const input = project();
    const { quantityFactor: _removedFactor, ...legacy } = { ...input.items[0], unit: 'm' as const };
    const migrated = readRoofProject({ ...input, mode: 'lite', items: [legacy] });
    expect(migrated?.mode).toBe('pro');
    expect(migrated?.items[0]).toMatchObject({ unit: 'm2', quantityFactor: 1 });
  });

  it('checks insulated pitched layers per zone rather than globally', () => {
    const input = project();
    input.zones.push(zone({ id: 'zone-2', name: 'Anexă' }));
    input.items.push(item({ id: 'insulation', zoneId: 'zone-2', name: 'Izolație', phaseType: 'insulation', resourceType: 'material', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    input.items.push(item({ id: 'vapor-other-zone', name: 'Barieră', phaseType: 'vapor_control', resourceType: 'material', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    input.items.push(item({ id: 'vent-other-zone', name: 'Ventilare', phaseType: 'ventilation', resourceType: 'labor', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    const warning = calculate(input).warnings.find((row) => row.key === 'roofPitchedLayerRisk');
    expect(warning?.message).toContain('Anexă');
  });

  it('requires a controlled asbestos workflow when asbestos cement is selected', () => {
    const input = project();
    input.zones[0].existingCovering = 'asbestos_cement';
    input.zones[0].asbestosAreaM2 = 100;
    input.asbestosSurveyStatus = 'unknown';
    const keys = calculate(input).warnings.map((warning) => warning.key);
    expect(keys).toContain('roofAsbestosControlsMissing');
  });

  it('reports missing quantities, prices and roof-specific safety/quality decisions', () => {
    const input = project();
    input.items[0].unitPriceMdl = 0;
    input.items.push(item({ id: 'empty', name: '', quantityBasis: 'valleys', unit: 'm' }));
    input.structuralAssessmentStatus = 'unknown'; input.snowWindLoadsConfirmed = false; input.thermalDesignConfirmed = false;
    input.drainageDesignConfirmed = false; input.materialCompatibilityConfirmed = false; input.manufacturerInstructionsIncluded = false;
    input.fallProtectionPlanIncluded = false; input.temporaryWeatherProtectionIncluded = false; input.substrateAccepted = false;
    input.moistureAccepted = false; input.hiddenWorksRecordsIncluded = false; input.materialCertificatesIncluded = false;
    input.watertightnessTestIncluded = false; input.handoverIncluded = false; input.totalDurationDays = 0;
    input.milestones[0].paymentPct = 60;
    input.items.push(item({ id: 'demolition', name: 'Demontare', phaseType: 'demolition', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    input.items.push(item({ id: 'structure', name: 'Structură', phaseType: 'structure', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    input.items.push(item({ id: 'insulation', name: 'Izolație', phaseType: 'insulation', resourceType: 'material', unit: 'm2', quantityBasis: 'roof_area', unitPriceMdl: 1 }));
    const result = calculate(input);
    const warningKeys = result.warnings.map((warning) => warning.key);
    expect(result.pricing.complete).toBe(false);
    for (const key of ['roofItemNameMissing','roofItemQuantityMissing','roofItemPriceMissing','roofScheduleMissing','roofMilestonePercentMismatch','roofStructuralAssessmentMissing','roofSnowWindMissing','roofThermalDesignMissing','roofSafetyMissing','roofTemporaryProtectionMissing','roofSystemCompatibilityMissing','roofSubstrateMissing','roofPitchedLayerRisk','roofQualityHandoverMissing']) {
      expect(warningKeys).toContain(key);
    }
  });
});

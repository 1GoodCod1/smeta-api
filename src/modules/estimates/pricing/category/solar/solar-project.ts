import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { EstimateMeasurementUnit } from '../../../../../../prisma/estimates/estimate-measurement-units';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type SolarMode = 'lite' | 'pro';
export type SolarConnectionMode = 'grid' | 'hybrid' | 'off_grid';
export type SolarArchitecture = 'string' | 'string_optimizers' | 'microinverter';
export type SolarDocumentStatus = 'unknown' | 'not_required' | 'required_missing' | 'submitted' | 'available';
export type SolarResourceType = 'labor' | 'material' | 'equipment' | 'subcontract';
export type SolarWorkPhase = 'survey' | 'design' | 'permits' | 'mounting' | 'grid' | 'monitoring' | 'commissioning' | 'handover' | 'logistics' | 'other';

export type SolarZone = {
  id: string; name: string; mountingType: string; usableAreaM2: number; tiltDeg: number; azimuthDeg: number;
  shadingPct: number; roofCovering: string; structureConfirmed: boolean; fireAccessConfirmed: boolean;
  waterproofingConfirmed: boolean; railLengthM: number; anchorCount: number; ballastKg: number; notes: string;
  railMaterialUnitPriceMdl: number; railLaborUnitPriceMdl: number;
  anchorMaterialUnitPriceMdl: number; anchorLaborUnitPriceMdl: number;
  ballastMaterialUnitPriceMdl: number;
};
export type SolarPanel = {
  id: string; zoneId: string; manufacturer: string; model: string; count: number; powerW: number;
  vocV: number; vmpV: number; iscA: number; impA: number; tempCoeffVocPctC: number; tempCoeffVmpPctC: number;
  bifacial: boolean; supplyUnitPriceMdl: number; installationUnitPriceMdl: number; supplier: string;
  quoteDate: string; priceSource: string; sourceCurrency: string; sourceUnitPrice: number;
  sourceExchangeRate: number; warrantyYears: number; documentsConfirmed: boolean;
};
export type SolarInverter = {
  id: string; kind: 'string' | 'hybrid' | 'microinverter'; manufacturer: string; model: string; count: number;
  acPowerKw: number; maxDcVoltageV: number; mpptMinV: number; mpptMaxV: number; maxInputCurrentA: number;
  mpptCount: number; inputsPerMppt: number; phases: string; supplyUnitPriceMdl: number;
  installationUnitPriceMdl: number; supplier: string; quoteDate: string; priceSource: string;
  sourceCurrency: string; sourceUnitPrice: number; sourceExchangeRate: number; warrantyYears: number;
  gridCodeConfirmed: boolean; documentsConfirmed: boolean;
};
export type SolarOptimizer = {
  id: string; panelId: string; zoneId: string; manufacturer: string; model: string; count: number;
  supplyUnitPriceMdl: number; installationUnitPriceMdl: number;
};
export type SolarBattery = {
  id: string; manufacturer: string; model: string; chemistry: string; count: number;
  nominalCapacityKwh: number; usableCapacityKwh: number; chargePowerKw: number; dischargePowerKw: number;
  bmsIncluded: boolean; backupIncluded: boolean; indoor: boolean; ipRating: string;
  supplyUnitPriceMdl: number; installationUnitPriceMdl: number; supplier: string; quoteDate: string;
  priceSource: string; warrantyYears: number; compatibleWithInverter: boolean;
};
export type SolarString = {
  id: string; name: string; panelId: string; inverterId: string; zoneId: string; panelCount: number;
  mpptNumber: number; parallelStrings: number; minDesignTempC: number; maxCellTempC: number;
};
export type SolarRoute = {
  id: string; name: string; kind: 'dc' | 'ac' | 'grounding' | 'communication'; lengthM: number;
  conductorMaterial: string; sectionMm2: number; cores: number; designCurrentA: number;
  voltageDropPct: number; installationMethod: string; materialUnitPriceMdl: number; laborUnitPriceMdl: number;
};
export type SolarProtection = {
  id: string; name: string; side: 'dc' | 'ac' | 'grounding' | 'fire'; protectionType: string;
  rating: string; count: number; materialUnitPriceMdl: number; installationUnitPriceMdl: number;
};
export type SolarWorkItem = {
  id: string; phase: SolarWorkPhase; name: string; resourceType: SolarResourceType; unit: string;
  quantity: number; unitPriceMdl: number; supplier: string; quoteDate: string; acceptanceCriteria: string;
};
export type SolarMilestone = { id: string; name: string; paymentPct: number; durationDays: number; acceptance: string };
export type SolarProject = {
  version: 1; mode: SolarMode; title: string; location: string; consumerType: string; dso: string;
  connectionMode: SolarConnectionMode; architecture: SolarArchitecture; phases: string;
  contractedPowerKw: number; requestedExportKw: number; annualConsumptionKwh: number; targetPowerKwp: number;
  quoteValidDays: number; warrantyMonths: number; totalDurationDays: number;
  gridApplicationStatus: SolarDocumentStatus; connectionNoticeStatus: SolarDocumentStatus;
  electricalProjectStatus: SolarDocumentStatus; coordinationStatus: SolarDocumentStatus;
  structuralAssessmentStatus: SolarDocumentStatus; supplierContractStatus: SolarDocumentStatus;
  commissioningStatus: SolarDocumentStatus; shadingReviewed: boolean; fireSafetyReviewed: boolean;
  fallProtectionIncluded: boolean; lightningProtectionReviewed: boolean; groundingMeasured: boolean;
  antiIslandingConfirmed: boolean; labelsIncluded: boolean; testReportIncluded: boolean;
  asBuiltIncluded: boolean; warrantiesIncluded: boolean; monitoringHandoverIncluded: boolean;
  zones: SolarZone[]; panels: SolarPanel[]; inverters: SolarInverter[]; batteries: SolarBattery[];
  optimizers: SolarOptimizer[]; strings: SolarString[]; routes: SolarRoute[]; protections: SolarProtection[];
  workItems: SolarWorkItem[]; milestones: SolarMilestone[];
};

type JsonRecord = Record<string, unknown>;
const record = (value: unknown): JsonRecord | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as JsonRecord : null;
const text = (value: unknown, fallback = '', max = 240) =>
  typeof value === 'string' ? value.slice(0, max) : fallback;
const number = (value: unknown, max = 10_000_000, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(-max, Math.min(max, value)) : fallback;
const positive = (value: unknown, max = 10_000_000, fallback = 0) =>
  Math.max(0, number(value, max, fallback));
const integer = (value: unknown, max = 1_000_000, fallback = 0) =>
  Math.round(positive(value, max, fallback));
const bool = (value: unknown) => value === true;
const choice = <T extends string>(value: unknown, values: readonly T[], fallback: T): T =>
  values.includes(value as T) ? value as T : fallback;
const list = <T>(value: unknown, limit: number, parse: (item: JsonRecord, index: number) => T): T[] =>
  Array.isArray(value)
    ? value.slice(0, limit).flatMap((raw, index) => {
        const item = record(raw);
        return item ? [parse(item, index)] : [];
      })
    : [];
const id = (source: JsonRecord, fallback: string) => text(source.id, fallback, 64);
const statuses = ['unknown', 'not_required', 'required_missing', 'submitted', 'available'] as const;
const parseStatus = (value: unknown) => choice(value, statuses, 'unknown');

export function readSolarProject(value: unknown): SolarProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;

  const zones = list(source.zones, 100, (item, index) => ({
    id: id(item, `zone-${index}`), name: text(item.name, '', 160),
    mountingType: text(item.mountingType, 'pitched_roof', 40), usableAreaM2: positive(item.usableAreaM2),
    tiltDeg: positive(item.tiltDeg, 90), azimuthDeg: number(item.azimuthDeg, 360, 180),
    shadingPct: positive(item.shadingPct, 100), roofCovering: text(item.roofCovering, '', 120),
    structureConfirmed: bool(item.structureConfirmed), fireAccessConfirmed: bool(item.fireAccessConfirmed),
    waterproofingConfirmed: bool(item.waterproofingConfirmed), railLengthM: positive(item.railLengthM),
    anchorCount: integer(item.anchorCount), ballastKg: positive(item.ballastKg), notes: text(item.notes),
    railMaterialUnitPriceMdl: positive(item.railMaterialUnitPriceMdl, 100_000_000),
    railLaborUnitPriceMdl: positive(item.railLaborUnitPriceMdl, 100_000_000),
    anchorMaterialUnitPriceMdl: positive(item.anchorMaterialUnitPriceMdl, 100_000_000),
    anchorLaborUnitPriceMdl: positive(item.anchorLaborUnitPriceMdl, 100_000_000),
    ballastMaterialUnitPriceMdl: positive(item.ballastMaterialUnitPriceMdl, 100_000_000),
  }));
  const panels = list(source.panels, 200, (item, index) => ({
    id: id(item, `panel-${index}`), zoneId: text(item.zoneId, '', 64),
    manufacturer: text(item.manufacturer, '', 120), model: text(item.model, '', 120),
    count: integer(item.count), powerW: positive(item.powerW, 5_000),
    vocV: positive(item.vocV, 5_000), vmpV: positive(item.vmpV, 5_000),
    iscA: positive(item.iscA, 1_000), impA: positive(item.impA, 1_000),
    tempCoeffVocPctC: number(item.tempCoeffVocPctC, 10), tempCoeffVmpPctC: number(item.tempCoeffVmpPctC, 10),
    bifacial: bool(item.bifacial), supplyUnitPriceMdl: positive(item.supplyUnitPriceMdl, 100_000_000),
    installationUnitPriceMdl: positive(item.installationUnitPriceMdl, 100_000_000),
    supplier: text(item.supplier, '', 160), quoteDate: text(item.quoteDate, '', 32),
    priceSource: text(item.priceSource, 'unknown', 40), sourceCurrency: text(item.sourceCurrency, 'MDL', 8),
    sourceUnitPrice: positive(item.sourceUnitPrice, 100_000_000),
    sourceExchangeRate: positive(item.sourceExchangeRate, 100_000, 1),
    warrantyYears: positive(item.warrantyYears, 100), documentsConfirmed: bool(item.documentsConfirmed),
  }));
  const inverters = list(source.inverters, 100, (item, index) => ({
    id: id(item, `inverter-${index}`),
    kind: choice(item.kind, ['string', 'hybrid', 'microinverter'] as const, 'string'),
    manufacturer: text(item.manufacturer, '', 120), model: text(item.model, '', 120),
    count: integer(item.count), acPowerKw: positive(item.acPowerKw, 1_000_000),
    maxDcVoltageV: positive(item.maxDcVoltageV, 100_000), mpptMinV: positive(item.mpptMinV, 100_000),
    mpptMaxV: positive(item.mpptMaxV, 100_000), maxInputCurrentA: positive(item.maxInputCurrentA, 100_000),
    mpptCount: integer(item.mpptCount, 1_000), inputsPerMppt: integer(item.inputsPerMppt, 1_000),
    phases: text(item.phases, 'unknown', 20),
    supplyUnitPriceMdl: positive(item.supplyUnitPriceMdl, 100_000_000),
    installationUnitPriceMdl: positive(item.installationUnitPriceMdl, 100_000_000),
    supplier: text(item.supplier, '', 160), quoteDate: text(item.quoteDate, '', 32),
    priceSource: text(item.priceSource, 'unknown', 40), sourceCurrency: text(item.sourceCurrency, 'MDL', 8),
    sourceUnitPrice: positive(item.sourceUnitPrice, 100_000_000),
    sourceExchangeRate: positive(item.sourceExchangeRate, 100_000, 1),
    warrantyYears: positive(item.warrantyYears, 100), gridCodeConfirmed: bool(item.gridCodeConfirmed),
    documentsConfirmed: bool(item.documentsConfirmed),
  }));
  const optimizers = list(source.optimizers, 200, (item, index) => ({
    id: id(item, `optimizer-${index}`), panelId: text(item.panelId, '', 64), zoneId: text(item.zoneId, '', 64),
    manufacturer: text(item.manufacturer, '', 120), model: text(item.model, '', 120), count: integer(item.count),
    supplyUnitPriceMdl: positive(item.supplyUnitPriceMdl, 100_000_000),
    installationUnitPriceMdl: positive(item.installationUnitPriceMdl, 100_000_000),
  }));
  const batteries = list(source.batteries, 100, (item, index) => ({
    id: id(item, `battery-${index}`), manufacturer: text(item.manufacturer, '', 120),
    model: text(item.model, '', 120), chemistry: text(item.chemistry, '', 40), count: integer(item.count),
    nominalCapacityKwh: positive(item.nominalCapacityKwh, 1_000_000),
    usableCapacityKwh: positive(item.usableCapacityKwh, 1_000_000),
    chargePowerKw: positive(item.chargePowerKw, 1_000_000),
    dischargePowerKw: positive(item.dischargePowerKw, 1_000_000),
    bmsIncluded: bool(item.bmsIncluded), backupIncluded: bool(item.backupIncluded), indoor: item.indoor !== false,
    ipRating: text(item.ipRating, '', 32), supplyUnitPriceMdl: positive(item.supplyUnitPriceMdl, 100_000_000),
    installationUnitPriceMdl: positive(item.installationUnitPriceMdl, 100_000_000),
    supplier: text(item.supplier, '', 160), quoteDate: text(item.quoteDate, '', 32),
    priceSource: text(item.priceSource, 'unknown', 40), warrantyYears: positive(item.warrantyYears, 100),
    compatibleWithInverter: bool(item.compatibleWithInverter),
  }));
  const strings = list(source.strings, 500, (item, index) => ({
    id: id(item, `string-${index}`), name: text(item.name, '', 120),
    panelId: text(item.panelId, '', 64), inverterId: text(item.inverterId, '', 64),
    zoneId: text(item.zoneId, '', 64), panelCount: integer(item.panelCount),
    mpptNumber: integer(item.mpptNumber, 1_000, 1), parallelStrings: integer(item.parallelStrings, 1_000, 1),
    minDesignTempC: number(item.minDesignTempC, 100, -20), maxCellTempC: number(item.maxCellTempC, 200, 70),
  }));
  const routes = list(source.routes, 500, (item, index) => ({
    id: id(item, `route-${index}`), name: text(item.name, '', 120),
    kind: choice(item.kind, ['dc', 'ac', 'grounding', 'communication'] as const, 'dc'),
    lengthM: positive(item.lengthM), conductorMaterial: text(item.conductorMaterial, 'copper', 20),
    sectionMm2: positive(item.sectionMm2, 10_000), cores: integer(item.cores, 1_000),
    designCurrentA: positive(item.designCurrentA, 100_000), voltageDropPct: positive(item.voltageDropPct, 100),
    installationMethod: text(item.installationMethod, '', 120),
    materialUnitPriceMdl: positive(item.materialUnitPriceMdl, 100_000_000),
    laborUnitPriceMdl: positive(item.laborUnitPriceMdl, 100_000_000),
  }));
  const protections = list(source.protections, 500, (item, index) => ({
    id: id(item, `protection-${index}`), name: text(item.name, '', 160),
    side: choice(item.side, ['dc', 'ac', 'grounding', 'fire'] as const, 'dc'),
    protectionType: text(item.protectionType, '', 100), rating: text(item.rating, '', 100),
    count: integer(item.count), materialUnitPriceMdl: positive(item.materialUnitPriceMdl, 100_000_000),
    installationUnitPriceMdl: positive(item.installationUnitPriceMdl, 100_000_000),
  }));
  const workItems = list(source.workItems, 500, (item, index) => ({
    id: id(item, `work-${index}`),
    phase: choice(item.phase, ['survey', 'design', 'permits', 'mounting', 'grid', 'monitoring', 'commissioning', 'handover', 'logistics', 'other'] as const, 'other'),
    name: text(item.name, '', 160),
    resourceType: choice(item.resourceType, ['labor', 'material', 'equipment', 'subcontract'] as const, 'labor'),
    unit: text(item.unit, 'lump', 20), quantity: positive(item.quantity),
    unitPriceMdl: positive(item.unitPriceMdl, 100_000_000), supplier: text(item.supplier, '', 160),
    quoteDate: text(item.quoteDate, '', 32), acceptanceCriteria: text(item.acceptanceCriteria),
  }));
  const milestones = list(source.milestones, 50, (item, index) => ({
    id: id(item, `milestone-${index}`), name: text(item.name, '', 160),
    paymentPct: positive(item.paymentPct, 100), durationDays: positive(item.durationDays, 3_650),
    acceptance: text(item.acceptance),
  }));

  return {
    version: 1, mode: choice(source.mode, ['lite', 'pro'] as const, 'lite'),
    title: text(source.title, '', 160), location: text(source.location, '', 200),
    consumerType: text(source.consumerType, 'household', 30), dso: text(source.dso, 'premier', 30),
    connectionMode: choice(source.connectionMode, ['grid', 'hybrid', 'off_grid'] as const, 'grid'),
    architecture: choice(source.architecture, ['string', 'string_optimizers', 'microinverter'] as const, 'string'),
    phases: text(source.phases, 'unknown', 20), contractedPowerKw: positive(source.contractedPowerKw, 1_000_000),
    requestedExportKw: positive(source.requestedExportKw, 1_000_000),
    annualConsumptionKwh: positive(source.annualConsumptionKwh, 10_000_000),
    targetPowerKwp: positive(source.targetPowerKwp, 1_000_000),
    quoteValidDays: positive(source.quoteValidDays, 3_650, 7),
    warrantyMonths: positive(source.warrantyMonths, 1_200),
    totalDurationDays: positive(source.totalDurationDays, 3_650),
    gridApplicationStatus: parseStatus(source.gridApplicationStatus),
    connectionNoticeStatus: parseStatus(source.connectionNoticeStatus),
    electricalProjectStatus: parseStatus(source.electricalProjectStatus),
    coordinationStatus: parseStatus(source.coordinationStatus),
    structuralAssessmentStatus: parseStatus(source.structuralAssessmentStatus),
    supplierContractStatus: parseStatus(source.supplierContractStatus),
    commissioningStatus: parseStatus(source.commissioningStatus),
    shadingReviewed: bool(source.shadingReviewed), fireSafetyReviewed: bool(source.fireSafetyReviewed),
    fallProtectionIncluded: bool(source.fallProtectionIncluded),
    lightningProtectionReviewed: bool(source.lightningProtectionReviewed),
    groundingMeasured: bool(source.groundingMeasured), antiIslandingConfirmed: bool(source.antiIslandingConfirmed),
    labelsIncluded: bool(source.labelsIncluded), testReportIncluded: bool(source.testReportIncluded),
    asBuiltIncluded: bool(source.asBuiltIncluded), warrantiesIncluded: bool(source.warrantiesIncluded),
    monitoringHandoverIncluded: bool(source.monitoringHandoverIncluded),
    zones, panels, inverters, batteries, optimizers, strings, routes, protections, workItems, milestones,
  };
}

const stageForWork: Record<SolarWorkPhase, [string, string]> = {
  survey: ['inspectie', 'survey'], design: ['proiectare', 'engineering'], permits: ['avize', 'permits'],
  mounting: ['structura', 'mounting_structure'], grid: ['racordare', 'grid_connection'],
  monitoring: ['monitorizare', 'monitoring'], commissioning: ['punere_in_functiune', 'commissioning'],
  handover: ['predare', 'handover'], logistics: ['logistica', 'logistics'], other: ['predare', 'handover'],
};
const routeMeta = {
  dc: ['cablare_dc', 'dc_cabling'], ac: ['cablare_ac', 'ac_cabling'],
  grounding: ['impamantare', 'grounding'], communication: ['monitorizare', 'monitoring'],
} as const;
const protectionMeta = {
  dc: ['protectii', 'protection'], ac: ['protectii', 'protection'],
  grounding: ['impamantare', 'grounding'], fire: ['protectii', 'protection'],
} as const;
const unitMap: Record<string, EstimateMeasurementUnit> = {
  pcs: 'buc', m: 'm', m2: 'm²', kg: 'kg', hours: 'ore', days: 'zi',
  trip: 'cursă', set: 'set', lump: 'lot',
};
type Entry = {
  stageCode: string; moduleKey: string; description: string; descriptionRu: string;
  unit: EstimateMeasurementUnit; quantity: number; unitPrice: number; kind: 'labor' | 'material';
  resourceType?: SolarResourceType;
};
const named = (manufacturer: string, model: string, fallback: string) =>
  [manufacturer, model].filter(Boolean).join(' ') || fallback;

function addPricedPair(
  entries: Entry[],
  base: Omit<Entry, 'description' | 'descriptionRu' | 'unitPrice' | 'kind' | 'resourceType'>,
  name: string,
  supplyPrice: number,
  installationPrice: number,
): void {
  if (base.quantity <= 0) return;
  entries.push({
    ...base, description: `${name} — furnizare`, descriptionRu: `${name} — поставка`,
    unitPrice: supplyPrice, kind: 'material', resourceType: 'equipment',
  });
  entries.push({
    ...base, description: `${name} — montaj`, descriptionRu: `${name} — монтаж`,
    unitPrice: installationPrice, kind: 'labor', resourceType: 'labor',
  });
}

function projectEntries(project: SolarProject): Entry[] {
  const entries: Entry[] = [];
  for (const item of project.panels) {
    addPricedPair(entries, { stageCode: 'panouri', moduleKey: 'panels', unit: 'buc', quantity: item.count },
      named(item.manufacturer, item.model, 'Panou fotovoltaic'),
      item.supplyUnitPriceMdl, item.installationUnitPriceMdl);
  }
  for (const item of project.inverters) {
    addPricedPair(entries, { stageCode: 'invertoare', moduleKey: 'inverters', unit: 'buc', quantity: item.count },
      named(item.manufacturer, item.model, 'Invertor'),
      item.supplyUnitPriceMdl, item.installationUnitPriceMdl);
  }
  for (const item of project.batteries) {
    addPricedPair(entries, { stageCode: 'acumulatori', moduleKey: 'batteries', unit: 'buc', quantity: item.count },
      named(item.manufacturer, item.model, 'Acumulator'),
      item.supplyUnitPriceMdl, item.installationUnitPriceMdl);
  }
  for (const item of project.optimizers) {
    addPricedPair(entries, { stageCode: 'optimizare', moduleKey: 'optimizers', unit: 'buc', quantity: item.count },
      named(item.manufacturer, item.model, 'Optimizator'),
      item.supplyUnitPriceMdl, item.installationUnitPriceMdl);
  }
  for (const zone of project.zones) {
    const zoneLabel = zone.name || 'Zonă';
    if (zone.railLengthM > 0) {
      entries.push({
        stageCode: 'structura', moduleKey: 'mounting_structure', unit: 'm', quantity: zone.railLengthM,
        description: `${zoneLabel} — șină montaj — material`,
        descriptionRu: `${zoneLabel} — направляющая — материал`,
        unitPrice: zone.railMaterialUnitPriceMdl, kind: 'material', resourceType: 'material',
      });
      entries.push({
        stageCode: 'structura', moduleKey: 'mounting_structure', unit: 'm', quantity: zone.railLengthM,
        description: `${zoneLabel} — șină montaj — montaj`,
        descriptionRu: `${zoneLabel} — направляющая — монтаж`,
        unitPrice: zone.railLaborUnitPriceMdl, kind: 'labor', resourceType: 'labor',
      });
    }
    if (zone.anchorCount > 0) {
      addPricedPair(
        entries,
        { stageCode: 'structura', moduleKey: 'mounting_structure', unit: 'buc', quantity: zone.anchorCount },
        `${zoneLabel} — ancora / cârlig`,
        zone.anchorMaterialUnitPriceMdl,
        zone.anchorLaborUnitPriceMdl,
      );
    }
    if (zone.ballastKg > 0) {
      entries.push({
        stageCode: 'structura', moduleKey: 'mounting_structure', unit: 'kg', quantity: zone.ballastKg,
        description: `${zoneLabel} — balast — material`,
        descriptionRu: `${zoneLabel} — балласт — материал`,
        unitPrice: zone.ballastMaterialUnitPriceMdl, kind: 'material', resourceType: 'material',
      });
    }
  }
  for (const item of project.routes) {
    const [stageCode, moduleKey] = routeMeta[item.kind];
    const details = [item.sectionMm2 ? `${item.sectionMm2} mm²` : '', item.installationMethod]
      .filter(Boolean).join(' · ');
    const name = item.name || 'Traseu';
    if (item.lengthM > 0) entries.push({
      stageCode, moduleKey, description: `${name} — material${details ? ` · ${details}` : ''}`,
      descriptionRu: `${item.name || 'Трасса'} — материал${details ? ` · ${details}` : ''}`,
      unit: 'm', quantity: item.lengthM, unitPrice: item.materialUnitPriceMdl,
      kind: 'material', resourceType: 'material',
    });
    if (item.lengthM > 0) entries.push({
      stageCode, moduleKey, description: `${name} — pozare`,
      descriptionRu: `${item.name || 'Трасса'} — прокладка`,
      unit: 'm', quantity: item.lengthM, unitPrice: item.laborUnitPriceMdl,
      kind: 'labor', resourceType: 'labor',
    });
  }
  for (const item of project.protections) {
    const [stageCode, moduleKey] = protectionMeta[item.side];
    addPricedPair(entries, { stageCode, moduleKey, unit: 'buc', quantity: item.count },
      [item.name, item.protectionType, item.rating].filter(Boolean).join(' · ') || 'Protecție',
      item.materialUnitPriceMdl, item.installationUnitPriceMdl);
  }
  for (const item of project.workItems) {
    const [stageCode, moduleKey] = stageForWork[item.phase];
    const details = [item.supplier, item.quoteDate, item.acceptanceCriteria ? `acceptare: ${item.acceptanceCriteria}` : '']
      .filter(Boolean).join(' · ');
    entries.push({
      stageCode, moduleKey, description: `${item.name || 'Poziție'}${details ? ` — ${details}` : ''}`,
      descriptionRu: `${item.name || 'Позиция'}${details ? ` — ${details}` : ''}`,
      unit: unitMap[item.unit] ?? 'lot', quantity: item.quantity, unitPrice: item.unitPriceMdl,
      kind: item.resourceType === 'material' || item.resourceType === 'equipment' ? 'material' : 'labor',
      resourceType: item.resourceType,
    });
  }
  return entries.filter((entry) => entry.quantity > 0);
}

export function appendSolarProjectPricing(
  measurements: MeasurementMap,
  project: SolarProject,
): BlueprintPricingRule[] {
  return projectEntries(project).map((entry, index) => {
    const key = `solarProjectLine${index}`;
    measurements[key] = entry.quantity;
    return {
      stageCode: entry.stageCode, moduleKey: entry.moduleKey,
      description: entry.description, descriptionRu: entry.descriptionRu,
      unit: entry.unit, qtyKey: key, priceKey: `solar-project#${key}`,
      unitPrice: entry.unitPrice, kind: entry.kind, resourceType: entry.resourceType,
    };
  });
}

export function solarProjectModules(_project: SolarProject): string[] {
  return [
    'survey', 'engineering', 'permits', 'mounting_structure', 'panels', 'optimizers',
    'inverters', 'batteries', 'dc_cabling', 'ac_cabling', 'protection', 'grounding',
    'grid_connection', 'monitoring', 'commissioning', 'handover', 'ev_charger', 'logistics',
  ];
}
export const solarDcPowerKwp = (project: SolarProject) =>
  project.panels.reduce((sum, item) => sum + item.count * item.powerW / 1_000, 0);
export const solarAcPowerKw = (project: SolarProject) =>
  project.inverters.reduce((sum, item) => sum + item.count * item.acPowerKw, 0);
export const solarBatteryUsableKwh = (project: SolarProject) =>
  project.batteries.reduce((sum, item) => sum + item.count * item.usableCapacityKwh, 0);

export function solarStringValues(project: SolarProject, item: SolarString) {
  const panel = project.panels.find((candidate) => candidate.id === item.panelId);
  const inverter = project.inverters.find((candidate) => candidate.id === item.inverterId);
  if (!panel) return { vocColdV: 0, vmpHotV: 0, currentA: 0, inverter };
  return {
    vocColdV: panel.vocV * item.panelCount *
      (1 + Math.abs(panel.tempCoeffVocPctC) / 100 * (25 - item.minDesignTempC)),
    vmpHotV: panel.vmpV * item.panelCount *
      (1 - Math.abs(panel.tempCoeffVmpPctC) / 100 * (item.maxCellTempC - 25)),
    currentA: panel.iscA * Math.max(1, item.parallelStrings),
    inverter,
  };
}

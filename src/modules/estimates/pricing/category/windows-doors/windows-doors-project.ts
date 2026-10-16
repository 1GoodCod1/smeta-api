import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type WindowsDoorsMode = 'lite' | 'pro';
export type WindowsDoorsWorkType = 'new' | 'replacement' | 'repair';
export type JoineryKind = 'window' | 'balcony_block' | 'exterior_door' | 'sliding_door' | 'interior_door' | 'service';
export type JoineryMaterial = 'pvc' | 'aluminium' | 'timber' | 'steel' | 'other';
export type InstallationType = 'standard' | 'warm' | 'service';
export type JoinerySubstrate = 'unknown' | 'concrete' | 'brick' | 'aac' | 'timber' | 'metal' | 'mixed';
export type DocumentStatus = 'unknown' | 'not_required' | 'required_missing' | 'available';
export type JoineryCurrency = 'MDL' | 'EUR' | 'USD' | 'RON';
export type JoineryExtraPhase = 'measurement' | 'protection' | 'logistics' | 'access' | 'quality_handover' | 'other';
export type JoineryResourceType = 'labor' | 'material' | 'equipment' | 'subcontract';
export type JoineryExtraUnit = 'm2' | 'm' | 'pcs' | 'hours' | 'days' | 'trip' | 'set' | 'lump';

export type JoineryProduct = {
  id: string; name: string; kind: JoineryKind; material: JoineryMaterial; installationType: InstallationType;
  supplyIncluded: boolean; installationIncluded: boolean; widthMm: number; heightMm: number;
  openingWidthMm: number; openingHeightMm: number; quantity: number; substrate: JoinerySubstrate;
  revealDepthMm: number; sillSideAllowanceMm: number; dripSideAllowanceMm: number;
  sealingLengthMOverride: number; warmInnerTapeLengthMOverride: number; warmOuterTapeLengthMOverride: number;
  interiorSillLengthMOverride: number; exteriorDripLengthMOverride: number; slopeAreaM2Override: number;
  foamTubes: number; fixingCount: number; fixingSpacingMm: number;
  dismantleExisting: boolean; disposalIncluded: boolean; interiorSill: boolean; exteriorDrip: boolean;
  slopesIncluded: boolean; mosquitoNet: boolean; mosquitoNetQuantity: number; highAccess: boolean;
  productUnitPriceMdl: number; installationUnitPriceMdl: number; dismantlingUnitPriceMdl: number; disposalUnitPriceMdl: number;
  sealingPriceMdlPerM: number; foamUnitPriceMdl: number; fixingUnitPriceMdl: number;
  warmInnerTapePriceMdlPerM: number; warmOuterTapePriceMdlPerM: number;
  interiorSillPriceMdlPerM: number; exteriorDripPriceMdlPerM: number; slopePriceMdlPerM2: number; mosquitoNetUnitPriceMdl: number;
  profileSystem: string; profileDepthMm: number; chambersCount: number; reinforcementSpec: string;
  glassSpec: string; openingSpec: string; hardwareBrand: string; colorInterior: string; colorExterior: string;
  uwWm2k: number; ugWm2k: number; solarFactor: number; acousticRwDb: number;
  airPermeabilityClass: string; watertightnessClass: string; windResistanceClass: string;
  safetyGlass: boolean; childSafetyIncluded: boolean; microVentilationIncluded: boolean;
  thresholdSpec: string; lockSpec: string; documentsConfirmed: boolean;
  supplier: string; quoteDate: string; priceSource: 'supplier_offer' | 'catalog' | 'contract' | 'estimator' | 'unknown';
  sourceCurrency: JoineryCurrency; sourceUnitPrice: number; sourceExchangeRate: number;
  acceptanceCriteria: string; notes: string;
};

export type JoineryExtraItem = {
  id: string; phase: JoineryExtraPhase; name: string; resourceType: JoineryResourceType;
  unit: JoineryExtraUnit; quantity: number; unitPriceMdl: number; acceptanceCriteria: string;
};

export type WindowsDoorsProject = {
  version: 1; mode: WindowsDoorsMode; title: string; location: string; workType: WindowsDoorsWorkType;
  quoteValidDays: number; warrantyMonths: number; totalDurationDays: number;
  measurementStatus: DocumentStatus; joinerySpecificationStatus: DocumentStatus; installationMethodStatus: DocumentStatus;
  materialCertificatesIncluded: boolean; hiddenWorksRecordsIncluded: boolean; photoRecordsIncluded: boolean;
  handoverIncluded: boolean; products: JoineryProduct[]; extras: JoineryExtraItem[];
};

const set = <T extends string>(values: T[]) => new Set<T>(values);
const MODES = set<WindowsDoorsMode>(['lite', 'pro']);
const WORK_TYPES = set<WindowsDoorsWorkType>(['new', 'replacement', 'repair']);
const KINDS = set<JoineryKind>(['window', 'balcony_block', 'exterior_door', 'sliding_door', 'interior_door', 'service']);
const MATERIALS = set<JoineryMaterial>(['pvc', 'aluminium', 'timber', 'steel', 'other']);
const INSTALLATIONS = set<InstallationType>(['standard', 'warm', 'service']);
const SUBSTRATES = set<JoinerySubstrate>(['unknown', 'concrete', 'brick', 'aac', 'timber', 'metal', 'mixed']);
const DOCUMENTS = set<DocumentStatus>(['unknown', 'not_required', 'required_missing', 'available']);
const PRICE_SOURCES = set<JoineryProduct['priceSource']>(['supplier_offer', 'catalog', 'contract', 'estimator', 'unknown']);
const CURRENCIES = set<JoineryCurrency>(['MDL', 'EUR', 'USD', 'RON']);
const EXTRA_PHASES = set<JoineryExtraPhase>(['measurement', 'protection', 'logistics', 'access', 'quality_handover', 'other']);
const RESOURCES = set<JoineryResourceType>(['labor', 'material', 'equipment', 'subcontract']);
const EXTRA_UNITS = set<JoineryExtraUnit>(['m2', 'm', 'pcs', 'hours', 'days', 'trip', 'set', 'lump']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 1000): string { return typeof value === 'string' ? value.trim().slice(0, max) || fallback : fallback; }
function number(value: unknown, max: number, fallback = 0): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : fallback; return Math.round(Math.max(0, Math.min(max, parsed)) * 10000) / 10000; }
function integer(value: unknown, max: number, fallback = 0): number { return Math.round(number(value, max, fallback)); }
function bool(value: unknown, fallback = false): boolean { return typeof value === 'boolean' ? value : fallback; }
function choice<T extends string>(value: unknown, choices: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && choices.has(value as T) ? value as T : fallback; }

export function readWindowsDoorsProject(value: unknown): WindowsDoorsProject | null {
  const source = record(value); if (!source || source.version !== 1) return null;
  const products = (Array.isArray(source.products) ? source.products : []).slice(0, 500).flatMap((raw, index) => {
    const item = record(raw); if (!item) return [];
    const kind = choice(item.kind, KINDS, 'window');
    return [{
      id: text(item.id, `joinery-${index}`, 64), name: text(item.name, '', 160), kind,
      material: choice(item.material, MATERIALS, 'pvc'), installationType: choice(item.installationType, INSTALLATIONS, kind === 'service' ? 'service' : 'standard'),
      supplyIncluded: bool(item.supplyIncluded, true), installationIncluded: bool(item.installationIncluded, true),
      widthMm: number(item.widthMm, 20_000), heightMm: number(item.heightMm, 20_000), openingWidthMm: number(item.openingWidthMm, 20_000), openingHeightMm: number(item.openingHeightMm, 20_000), quantity: integer(item.quantity, 10_000), substrate: choice(item.substrate, SUBSTRATES, 'unknown'),
      revealDepthMm: number(item.revealDepthMm, 5000), sillSideAllowanceMm: number(item.sillSideAllowanceMm, 2000), dripSideAllowanceMm: number(item.dripSideAllowanceMm, 2000),
      sealingLengthMOverride: number(item.sealingLengthMOverride, 1_000_000), warmInnerTapeLengthMOverride: number(item.warmInnerTapeLengthMOverride, 1_000_000), warmOuterTapeLengthMOverride: number(item.warmOuterTapeLengthMOverride, 1_000_000), interiorSillLengthMOverride: number(item.interiorSillLengthMOverride, 1_000_000), exteriorDripLengthMOverride: number(item.exteriorDripLengthMOverride, 1_000_000), slopeAreaM2Override: number(item.slopeAreaM2Override, 1_000_000),
      foamTubes: number(item.foamTubes, 100_000), fixingCount: integer(item.fixingCount, 1_000_000), fixingSpacingMm: number(item.fixingSpacingMm, 10_000),
      dismantleExisting: bool(item.dismantleExisting), disposalIncluded: bool(item.disposalIncluded), interiorSill: bool(item.interiorSill), exteriorDrip: bool(item.exteriorDrip), slopesIncluded: bool(item.slopesIncluded), mosquitoNet: bool(item.mosquitoNet), mosquitoNetQuantity: number(item.mosquitoNetQuantity, 1_000_000), highAccess: bool(item.highAccess),
      productUnitPriceMdl: number(item.productUnitPriceMdl, 100_000_000), installationUnitPriceMdl: number(item.installationUnitPriceMdl, 100_000_000), dismantlingUnitPriceMdl: number(item.dismantlingUnitPriceMdl, 100_000_000), disposalUnitPriceMdl: number(item.disposalUnitPriceMdl, 100_000_000), sealingPriceMdlPerM: number(item.sealingPriceMdlPerM, 100_000_000), foamUnitPriceMdl: number(item.foamUnitPriceMdl, 100_000_000), fixingUnitPriceMdl: number(item.fixingUnitPriceMdl, 100_000_000), warmInnerTapePriceMdlPerM: number(item.warmInnerTapePriceMdlPerM, 100_000_000), warmOuterTapePriceMdlPerM: number(item.warmOuterTapePriceMdlPerM, 100_000_000), interiorSillPriceMdlPerM: number(item.interiorSillPriceMdlPerM, 100_000_000), exteriorDripPriceMdlPerM: number(item.exteriorDripPriceMdlPerM, 100_000_000), slopePriceMdlPerM2: number(item.slopePriceMdlPerM2, 100_000_000), mosquitoNetUnitPriceMdl: number(item.mosquitoNetUnitPriceMdl, 100_000_000),
      profileSystem: text(item.profileSystem, '', 160), profileDepthMm: number(item.profileDepthMm, 1000), chambersCount: integer(item.chambersCount, 30), reinforcementSpec: text(item.reinforcementSpec, '', 240), glassSpec: text(item.glassSpec, '', 240), openingSpec: text(item.openingSpec, '', 240), hardwareBrand: text(item.hardwareBrand, '', 160), colorInterior: text(item.colorInterior, '', 120), colorExterior: text(item.colorExterior, '', 120),
      uwWm2k: number(item.uwWm2k, 20), ugWm2k: number(item.ugWm2k, 20), solarFactor: number(item.solarFactor, 1), acousticRwDb: number(item.acousticRwDb, 100), airPermeabilityClass: text(item.airPermeabilityClass, '', 80), watertightnessClass: text(item.watertightnessClass, '', 80), windResistanceClass: text(item.windResistanceClass, '', 80), safetyGlass: bool(item.safetyGlass), childSafetyIncluded: bool(item.childSafetyIncluded), microVentilationIncluded: bool(item.microVentilationIncluded), thresholdSpec: text(item.thresholdSpec, '', 200), lockSpec: text(item.lockSpec, '', 200), documentsConfirmed: bool(item.documentsConfirmed),
      supplier: text(item.supplier, '', 160), quoteDate: text(item.quoteDate, '', 32), priceSource: choice(item.priceSource, PRICE_SOURCES, 'unknown'), sourceCurrency: choice(item.sourceCurrency, CURRENCIES, 'MDL'), sourceUnitPrice: number(item.sourceUnitPrice, 100_000_000), sourceExchangeRate: number(item.sourceExchangeRate, 100_000, 1), acceptanceCriteria: text(item.acceptanceCriteria, '', 1000), notes: text(item.notes, '', 1200),
    }];
  });
  const extras = (Array.isArray(source.extras) ? source.extras : []).slice(0, 500).flatMap((raw, index) => { const item = record(raw); if (!item) return []; return [{ id: text(item.id, `extra-${index}`, 64), phase: choice(item.phase, EXTRA_PHASES, 'other'), name: text(item.name, '', 160), resourceType: choice(item.resourceType, RESOURCES, 'labor'), unit: choice(item.unit, EXTRA_UNITS, 'lump'), quantity: number(item.quantity, 100_000_000), unitPriceMdl: number(item.unitPriceMdl, 100_000_000), acceptanceCriteria: text(item.acceptanceCriteria, '', 1000) }]; });
  return {
    version: 1, mode: choice(source.mode, MODES, 'lite'), title: text(source.title, '', 160), location: text(source.location, '', 240), workType: choice(source.workType, WORK_TYPES, 'replacement'), quoteValidDays: integer(source.quoteValidDays, 365, 7), warrantyMonths: integer(source.warrantyMonths, 600), totalDurationDays: integer(source.totalDurationDays, 3650),
    measurementStatus: choice(source.measurementStatus, DOCUMENTS, 'unknown'), joinerySpecificationStatus: choice(source.joinerySpecificationStatus, DOCUMENTS, 'unknown'), installationMethodStatus: choice(source.installationMethodStatus, DOCUMENTS, 'unknown'), materialCertificatesIncluded: bool(source.materialCertificatesIncluded), hiddenWorksRecordsIncluded: bool(source.hiddenWorksRecordsIncluded), photoRecordsIncluded: bool(source.photoRecordsIncluded), handoverIncluded: bool(source.handoverIncluded), products, extras,
  };
}

function rounded(value: number): number { return Math.round(value * 100) / 100; }
export function joineryArea(product: JoineryProduct): number { return rounded(product.widthMm * product.heightMm * product.quantity / 1_000_000); }
export function joineryPerimeter(product: JoineryProduct): number { return rounded((product.widthMm + product.heightMm) * 2 * product.quantity / 1000); }
export function joineryOpeningArea(product: JoineryProduct): number { return rounded(product.openingWidthMm * product.openingHeightMm * product.quantity / 1_000_000); }
export function joinerySealingLength(product: JoineryProduct): number { return product.sealingLengthMOverride > 0 ? product.sealingLengthMOverride : joineryPerimeter(product); }
export function joineryInnerTapeLength(product: JoineryProduct): number { return product.warmInnerTapeLengthMOverride > 0 ? product.warmInnerTapeLengthMOverride : joineryPerimeter(product); }
export function joineryOuterTapeLength(product: JoineryProduct): number { return product.warmOuterTapeLengthMOverride > 0 ? product.warmOuterTapeLengthMOverride : joineryPerimeter(product); }
export function joinerySillLength(product: JoineryProduct): number { return product.interiorSillLengthMOverride > 0 ? product.interiorSillLengthMOverride : rounded((product.widthMm + product.sillSideAllowanceMm * 2) * product.quantity / 1000); }
export function joineryDripLength(product: JoineryProduct): number { return product.exteriorDripLengthMOverride > 0 ? product.exteriorDripLengthMOverride : rounded((product.widthMm + product.dripSideAllowanceMm * 2) * product.quantity / 1000); }
export function joinerySlopeArea(product: JoineryProduct): number { if (product.slopeAreaM2Override > 0) return product.slopeAreaM2Override; const width = product.openingWidthMm || product.widthMm; const height = product.openingHeightMm || product.heightMm; return rounded((width + height * 2) * product.revealDepthMm * product.quantity / 1_000_000); }

type Entry = { key: string; stageCode: string; moduleKey: string; description: string; descriptionRu: string; unit: 'm²' | 'm' | 'buc' | 'ore' | 'zi' | 'cursă' | 'set' | 'lot'; quantity: number; unitPrice: number; kind: 'labor' | 'material'; resourceType: JoineryResourceType };
function productEntries(product: JoineryProduct, index: number): Entry[] {
  const prefix = `joineryProjectLine${index}`; const supplier = product.supplier ? ` (${product.supplier}${product.quoteDate ? `, ${product.quoteDate}` : ''})` : '';
  const title = product.name || 'Poziție tâmplărie'; const titleRu = product.name || 'Позиция остекления'; const isDoor = ['exterior_door', 'sliding_door', 'interior_door'].includes(product.kind);
  const primaryStage = product.kind === 'service' ? 'reglaj' : isDoor ? 'montaj_usi' : 'montaj_ferestre'; const primaryModule = product.kind === 'service' ? 'adjustment' : isDoor ? 'doors' : 'windows'; const list: Entry[] = [];
  if (product.supplyIncluded) list.push({ key: `${prefix}Product`, stageCode: primaryStage, moduleKey: primaryModule, description: `${title} — ${product.kind === 'service' ? 'piese/materiale' : 'produs'}${supplier}`, descriptionRu: `${titleRu} — ${product.kind === 'service' ? 'запчасти/материалы' : 'изделие'}${supplier}`, unit: 'buc', quantity: product.quantity, unitPrice: product.productUnitPriceMdl, kind: 'material', resourceType: 'material' });
  if (product.installationIncluded) list.push({ key: `${prefix}Install`, stageCode: primaryStage, moduleKey: primaryModule, description: `${title} — ${product.kind === 'service' ? 'service' : 'montaj'}`, descriptionRu: `${titleRu} — ${product.kind === 'service' ? 'сервис' : 'монтаж'}`, unit: 'buc', quantity: product.quantity, unitPrice: product.installationUnitPriceMdl, kind: 'labor', resourceType: 'labor' });
  if (product.dismantleExisting) list.push({ key: `${prefix}Removal`, stageCode: 'demontare', moduleKey: 'removal', description: `${title} — demontare`, descriptionRu: `${titleRu} — демонтаж`, unit: 'buc', quantity: product.quantity, unitPrice: product.dismantlingUnitPriceMdl, kind: 'labor', resourceType: 'labor' });
  if (product.disposalIncluded) list.push({ key: `${prefix}Disposal`, stageCode: 'evacuare', moduleKey: 'disposal', description: `${title} — evacuare`, descriptionRu: `${titleRu} — вывоз`, unit: 'buc', quantity: product.quantity, unitPrice: product.disposalUnitPriceMdl, kind: 'labor', resourceType: 'subcontract' });
  if (product.installationIncluded && product.installationType !== 'service') {
    list.push({ key: `${prefix}Sealing`, stageCode: 'etansare', moduleKey: 'sealing', description: `${title} — etanșare rost`, descriptionRu: `${titleRu} — герметизация шва`, unit: 'm', quantity: joinerySealingLength(product), unitPrice: product.sealingPriceMdlPerM, kind: 'labor', resourceType: 'labor' });
    if (product.foamTubes > 0) list.push({ key: `${prefix}Foam`, stageCode: 'etansare', moduleKey: 'sealing', description: `${title} — spumă PU`, descriptionRu: `${titleRu} — монтажная пена`, unit: 'buc', quantity: product.foamTubes, unitPrice: product.foamUnitPriceMdl, kind: 'material', resourceType: 'material' });
    if (product.fixingCount > 0) list.push({ key: `${prefix}Fixings`, stageCode: primaryStage, moduleKey: primaryModule, description: `${title} — fixări mecanice`, descriptionRu: `${titleRu} — механический крепёж`, unit: 'buc', quantity: product.fixingCount, unitPrice: product.fixingUnitPriceMdl, kind: 'material', resourceType: 'material' });
  }
  if (product.installationIncluded && product.installationType === 'warm') list.push({ key: `${prefix}InnerTape`, stageCode: 'montaj_termic', moduleKey: 'warm_installation', description: `${title} — bandă interioară`, descriptionRu: `${titleRu} — внутренняя лента`, unit: 'm', quantity: joineryInnerTapeLength(product), unitPrice: product.warmInnerTapePriceMdlPerM, kind: 'material', resourceType: 'material' }, { key: `${prefix}OuterTape`, stageCode: 'montaj_termic', moduleKey: 'warm_installation', description: `${title} — bandă exterioară`, descriptionRu: `${titleRu} — наружная лента`, unit: 'm', quantity: joineryOuterTapeLength(product), unitPrice: product.warmOuterTapePriceMdlPerM, kind: 'material', resourceType: 'material' });
  if (product.interiorSill) list.push({ key: `${prefix}Sill`, stageCode: 'pervazuri_interioare', moduleKey: 'interior_sills', description: `${title} — glaf interior`, descriptionRu: `${titleRu} — внутренний подоконник`, unit: 'm', quantity: joinerySillLength(product), unitPrice: product.interiorSillPriceMdlPerM, kind: 'material', resourceType: 'material' });
  if (product.exteriorDrip) list.push({ key: `${prefix}Drip`, stageCode: 'glafuri_exterioare', moduleKey: 'exterior_sills', description: `${title} — glaf exterior`, descriptionRu: `${titleRu} — наружный отлив`, unit: 'm', quantity: joineryDripLength(product), unitPrice: product.exteriorDripPriceMdlPerM, kind: 'material', resourceType: 'material' });
  if (product.slopesIncluded) list.push({ key: `${prefix}Slopes`, stageCode: 'spaleti', moduleKey: 'slopes', description: `${title} — pante interioare`, descriptionRu: `${titleRu} — внутренние откосы`, unit: 'm²', quantity: joinerySlopeArea(product), unitPrice: product.slopePriceMdlPerM2, kind: 'labor', resourceType: 'labor' });
  if (product.mosquitoNet) list.push({ key: `${prefix}Net`, stageCode: 'plase', moduleKey: 'nets', description: `${title} — plasă anti-insecte`, descriptionRu: `${titleRu} — москитная сетка`, unit: 'buc', quantity: product.mosquitoNetQuantity > 0 ? product.mosquitoNetQuantity : product.quantity, unitPrice: product.mosquitoNetUnitPriceMdl, kind: 'material', resourceType: 'material' });
  return list;
}

const EXTRA_META: Record<JoineryExtraPhase, { stage: string; module: string; ro: string; ru: string }> = {
  measurement: { stage: 'masurare', module: 'measurement', ro: 'Măsurători', ru: 'Обмер' }, protection: { stage: 'demontare', module: 'removal', ro: 'Protecția încăperii', ru: 'Защита помещения' }, logistics: { stage: 'logistica', module: 'logistics', ro: 'Logistică', ru: 'Логистика' }, access: { stage: 'logistica', module: 'logistics', ro: 'Acces și ridicare', ru: 'Доступ и подъём' }, quality_handover: { stage: 'reglaj', module: 'adjustment', ro: 'Control și predare', ru: 'Контроль и сдача' }, other: { stage: 'reglaj', module: 'adjustment', ro: 'Alte lucrări', ru: 'Другие работы' },
};
const EXTRA_UNITS_LABELS = { m2: 'm²', m: 'm', pcs: 'buc', hours: 'ore', days: 'zi', trip: 'cursă', set: 'set', lump: 'lot' } as const;
function extraEntries(project: WindowsDoorsProject): Entry[] { return project.extras.map((item, index) => { const meta = EXTRA_META[item.phase]; return { key: `joineryExtraLine${index}`, stageCode: meta.stage, moduleKey: meta.module, description: `${meta.ro}: ${item.name || 'Poziție'}`, descriptionRu: `${meta.ru}: ${item.name || 'Позиция'}`, unit: EXTRA_UNITS_LABELS[item.unit], quantity: item.quantity, unitPrice: item.unitPriceMdl, kind: item.resourceType === 'material' || item.resourceType === 'equipment' ? 'material' : 'labor', resourceType: item.resourceType }; }); }
function allEntries(project: WindowsDoorsProject): Entry[] { return [...project.products.flatMap(productEntries), ...extraEntries(project)]; }

export function appendWindowsDoorsProjectPricing(measurements: MeasurementMap, project: WindowsDoorsProject): BlueprintPricingRule[] { return allEntries(project).flatMap((entry) => { if (entry.quantity <= 0) return []; measurements[entry.key] = entry.quantity; return [{ stageCode: entry.stageCode, moduleKey: entry.moduleKey, description: entry.description, descriptionRu: entry.descriptionRu, unit: entry.unit, qtyKey: entry.key, unitPrice: entry.unitPrice, priceKey: `windows-doors-project#${entry.key}`, kind: entry.kind, resourceType: entry.resourceType }]; }); }
export function windowsDoorsProjectModules(project: WindowsDoorsProject): string[] { return [...new Set(allEntries(project).filter((entry) => entry.quantity > 0).map((entry) => entry.moduleKey))]; }

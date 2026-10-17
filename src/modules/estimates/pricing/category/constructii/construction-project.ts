import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type ConstructionWorkType = 'new' | 'extension' | 'reconstruction' | 'repair';
export type ConstructionObjectType = 'house' | 'multi_residential' | 'commercial' | 'industrial' | 'civil_works' | 'other';
export type ConstructionCustomerType = 'private' | 'business' | 'public';
export type ConstructionPhaseType = 'engineering' | 'site_setup' | 'demolition' | 'site_clearance' | 'excavation' | 'subbase' | 'foundations' | 'piles' | 'basement' | 'waterproofing' | 'drainage' | 'ground_floor' | 'concrete_frame' | 'slabs' | 'precast' | 'masonry' | 'stairs' | 'retaining_walls' | 'roof_structure' | 'rough_utilities' | 'quality_control' | 'equipment' | 'logistics' | 'handover' | 'other';
export type ConstructionResourceType = 'labor' | 'material' | 'equipment' | 'subcontract';
export type ConstructionUnit = 'm2' | 'm3' | 'm' | 'kg' | 'pcs' | 'hours' | 'days' | 'trip' | 'set' | 'lump';
export type ConstructionQuantitySource = 'drawings' | 'takeoff' | 'site_measurement' | 'supplier' | 'estimate' | 'unknown';
export type ConstructionPriceSource = 'supplier_offer' | 'catalog' | 'contract' | 'estimator' | 'unknown';
export type ConstructionDocumentStatus = 'unknown' | 'not_required' | 'required_missing' | 'available';
export type ConstructionProjectStatus = 'missing' | 'concept' | 'execution' | 'verified';
export type ConstructionCurrency = 'MDL' | 'EUR' | 'USD' | 'RON';

export type ConstructionItem = {
  id: string;
  name: string;
  resourceType: ConstructionResourceType;
  unit: ConstructionUnit;
  quantity: number;
  reservePct: number;
  unitPriceMdl: number;
  description: string;
  acceptanceCriteria: string;
  quantitySource: ConstructionQuantitySource;
  priceSource: ConstructionPriceSource;
  supplier: string;
  quoteDate: string;
  sourceCurrency: ConstructionCurrency;
  sourceUnitPrice: number;
  sourceExchangeRate: number;
};

export type ConstructionPhase = {
  id: string;
  type: ConstructionPhaseType;
  name: string;
  notes: string;
  durationDays: number;
  items: ConstructionItem[];
};

export type ConstructionMilestone = { id: string; name: string; paymentPct: number; durationDays: number; acceptance: string };

export type ConstructionProject = {
  version: 1;
  title: string;
  location: string;
  objectType: ConstructionObjectType;
  workType: ConstructionWorkType;
  customerType: ConstructionCustomerType;
  grossAreaM2: number;
  floors: number;
  quoteValidDays: number;
  totalDurationDays: number;
  projectStatus: ConstructionProjectStatus;
  geotechnicalStatus: ConstructionDocumentStatus;
  topographicStatus: ConstructionDocumentStatus;
  urbanismCertificateStatus: ConstructionDocumentStatus;
  buildingPermitStatus: ConstructionDocumentStatus;
  landRightsConfirmed: boolean;
  technicalSupervisorAssigned: boolean;
  responsibleTechnicalExecutorAssigned: boolean;
  authorSupervisionIncluded: boolean;
  healthSafetyPlanIncluded: boolean;
  technicalBookIncluded: boolean;
  hiddenWorksRecordsIncluded: boolean;
  materialCertificatesIncluded: boolean;
  receptionAtCompletionIncluded: boolean;
  finalReceptionIncluded: boolean;
  phases: ConstructionPhase[];
  milestones: ConstructionMilestone[];
};

const WORK_TYPES = new Set<ConstructionWorkType>(['new','extension','reconstruction','repair']);
const OBJECT_TYPES = new Set<ConstructionObjectType>(['house','multi_residential','commercial','industrial','civil_works','other']);
const CUSTOMER_TYPES = new Set<ConstructionCustomerType>(['private','business','public']);
const PHASE_TYPES = new Set<ConstructionPhaseType>(['engineering','site_setup','demolition','site_clearance','excavation','subbase','foundations','piles','basement','waterproofing','drainage','ground_floor','concrete_frame','slabs','precast','masonry','stairs','retaining_walls','roof_structure','rough_utilities','quality_control','equipment','logistics','handover','other']);
const PHASE_ORDER: ConstructionPhaseType[] = ['engineering','site_setup','demolition','site_clearance','excavation','piles','subbase','foundations','basement','waterproofing','drainage','ground_floor','concrete_frame','slabs','precast','masonry','stairs','retaining_walls','roof_structure','rough_utilities','equipment','logistics','quality_control','handover','other'];
const PHASE_ORDER_INDEX = new Map(PHASE_ORDER.map((type,index)=>[type,index]));
const RESOURCE_TYPES = new Set<ConstructionResourceType>(['labor','material','equipment','subcontract']);
const UNITS = new Set<ConstructionUnit>(['m2','m3','m','kg','pcs','hours','days','trip','set','lump']);
const QUANTITY_SOURCES = new Set<ConstructionQuantitySource>(['drawings','takeoff','site_measurement','supplier','estimate','unknown']);
const PRICE_SOURCES = new Set<ConstructionPriceSource>(['supplier_offer','catalog','contract','estimator','unknown']);
const DOCUMENT_STATUSES = new Set<ConstructionDocumentStatus>(['unknown','not_required','required_missing','available']);
const PROJECT_STATUSES = new Set<ConstructionProjectStatus>(['missing','concept','execution','verified']);
const CURRENCIES = new Set<ConstructionCurrency>(['MDL','EUR','USD','RON']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 1000): string { return typeof value === 'string' ? value.trim().slice(0, max) || fallback : fallback; }
function number(value: unknown, max: number, fallback = 0): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : fallback; return Math.round(Math.max(0, Math.min(max, parsed)) * 10000) / 10000; }
function integer(value: unknown, max: number, fallback = 0): number { return Math.round(number(value, max, fallback)); }
function bool(value: unknown): boolean { return value === true; }
function choice<T extends string>(value: unknown, values: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && values.has(value as T) ? value as T : fallback; }

export function readConstructionProject(value: unknown): ConstructionProject | null {
  const source = record(value); if (!source || source.version !== 1) return null;
  const phases = (Array.isArray(source.phases) ? source.phases : []).slice(0, 100).flatMap((rawPhase, phaseIndex) => {
    const phase = record(rawPhase); if (!phase) return [];
    const type = choice(phase.type, PHASE_TYPES, 'other');
    const items = (Array.isArray(phase.items) ? phase.items : []).slice(0, 500).flatMap((rawItem, itemIndex) => {
      const item = record(rawItem); if (!item) return [];
      const resourceType = choice(item.resourceType, RESOURCE_TYPES, 'labor');
      return [{
        id: text(item.id, `item-${phaseIndex}-${itemIndex}`, 64), name: text(item.name, '', 160), resourceType,
        unit: choice(item.unit, UNITS, 'pcs'), quantity: number(item.quantity, 100_000_000), reservePct: resourceType === 'material' ? number(item.reservePct, 100) : 0,
        unitPriceMdl: number(item.unitPriceMdl, 100_000_000), description: text(item.description, '', 1200), acceptanceCriteria: text(item.acceptanceCriteria, '', 1000),
        quantitySource: choice(item.quantitySource, QUANTITY_SOURCES, 'unknown'), priceSource: choice(item.priceSource, PRICE_SOURCES, 'unknown'), supplier: text(item.supplier, '', 160), quoteDate: text(item.quoteDate, '', 32),
        sourceCurrency: choice(item.sourceCurrency, CURRENCIES, 'MDL'), sourceUnitPrice: number(item.sourceUnitPrice, 100_000_000), sourceExchangeRate: number(item.sourceExchangeRate, 100_000),
      }];
    });
    return [{ id: text(phase.id, `phase-${phaseIndex}`, 64), type, name: text(phase.name, '', 160), notes: text(phase.notes, '', 1500), durationDays: number(phase.durationDays, 3650), items }];
  }).map((phase,index)=>({phase,index})).sort((a,b)=>(PHASE_ORDER_INDEX.get(a.phase.type)??999)-(PHASE_ORDER_INDEX.get(b.phase.type)??999)||a.index-b.index).map(({phase})=>phase);
  const milestones = (Array.isArray(source.milestones) ? source.milestones : []).slice(0, 50).flatMap((raw, index) => {
    const item = record(raw); return item ? [{ id: text(item.id, `milestone-${index}`, 64), name: text(item.name, '', 160), paymentPct: number(item.paymentPct, 100), durationDays: number(item.durationDays, 3650), acceptance: text(item.acceptance, '', 700) }] : [];
  });
  return {
    version: 1, title: text(source.title, '', 160), location: text(source.location, '', 240), objectType: choice(source.objectType, OBJECT_TYPES, 'house'), workType: choice(source.workType, WORK_TYPES, 'new'), customerType: choice(source.customerType, CUSTOMER_TYPES, 'private'), grossAreaM2: number(source.grossAreaM2, 10_000_000), floors: integer(source.floors, 500), quoteValidDays: integer(source.quoteValidDays, 365, 7), totalDurationDays: number(source.totalDurationDays, 3650),
    projectStatus: choice(source.projectStatus, PROJECT_STATUSES, 'missing'), geotechnicalStatus: choice(source.geotechnicalStatus, DOCUMENT_STATUSES, 'unknown'), topographicStatus: choice(source.topographicStatus, DOCUMENT_STATUSES, 'unknown'), urbanismCertificateStatus: choice(source.urbanismCertificateStatus, DOCUMENT_STATUSES, 'unknown'), buildingPermitStatus: choice(source.buildingPermitStatus, DOCUMENT_STATUSES, 'unknown'),
    landRightsConfirmed: bool(source.landRightsConfirmed), technicalSupervisorAssigned: bool(source.technicalSupervisorAssigned), responsibleTechnicalExecutorAssigned: bool(source.responsibleTechnicalExecutorAssigned), authorSupervisionIncluded: bool(source.authorSupervisionIncluded), healthSafetyPlanIncluded: bool(source.healthSafetyPlanIncluded), technicalBookIncluded: bool(source.technicalBookIncluded), hiddenWorksRecordsIncluded: bool(source.hiddenWorksRecordsIncluded), materialCertificatesIncluded: bool(source.materialCertificatesIncluded), receptionAtCompletionIncluded: bool(source.receptionAtCompletionIncluded), finalReceptionIncluded: bool(source.finalReceptionIncluded), phases, milestones,
  };
}

const PHASE_META: Record<ConstructionPhaseType, { stage: string; module: string; ro: string; ru: string }> = {
  engineering:{stage:'proiectare',module:'engineering',ro:'Proiectare și trasare',ru:'Проектирование и разбивка'}, site_setup:{stage:'organizare_santier',module:'site_setup',ro:'Organizare de șantier',ru:'Организация площадки'}, demolition:{stage:'demolari',module:'demolition',ro:'Demolări',ru:'Демонтаж'}, site_clearance:{stage:'curatare_teren',module:'site_clearance',ro:'Pregătirea terenului',ru:'Подготовка участка'}, excavation:{stage:'terasamente',module:'excavation',ro:'Terasamente',ru:'Земляные работы'}, subbase:{stage:'straturi_baza',module:'subbase',ro:'Straturi de bază',ru:'Основания'}, foundations:{stage:'fundatii',module:'foundations',ro:'Fundații',ru:'Фундаменты'}, piles:{stage:'piloti',module:'piles',ro:'Piloți',ru:'Сваи'}, basement:{stage:'subsol',module:'basement',ro:'Subsol',ru:'Подвал'}, waterproofing:{stage:'hidroizolatii',module:'waterproofing',ro:'Hidroizolații',ru:'Гидроизоляция'}, drainage:{stage:'drenaj',module:'drainage',ro:'Drenaj',ru:'Дренаж'}, ground_floor:{stage:'placa_sol',module:'ground_floor',ro:'Placă pe sol',ru:'Плита по грунту'}, concrete_frame:{stage:'cadru_beton',module:'concrete_frame',ro:'Cadru din beton',ru:'Железобетонный каркас'}, slabs:{stage:'plansee',module:'slabs',ro:'Planșee',ru:'Перекрытия'}, precast:{stage:'prefabricate',module:'precast',ro:'Prefabricate',ru:'Сборные конструкции'}, masonry:{stage:'zidarie',module:'masonry',ro:'Zidărie',ru:'Кладка'}, stairs:{stage:'scari',module:'stairs',ro:'Scări',ru:'Лестницы'}, retaining_walls:{stage:'ziduri_sprijin',module:'retaining_walls',ro:'Ziduri de sprijin',ru:'Подпорные стены'}, roof_structure:{stage:'structura_acoperis',module:'roof_structure',ro:'Structura acoperișului',ru:'Конструкция кровли'}, rough_utilities:{stage:'retele_exterioare',module:'rough_utilities',ro:'Rețele exterioare',ru:'Наружные сети'}, quality_control:{stage:'control_calitate',module:'quality_control',ro:'Controlul calității',ru:'Контроль качества'}, equipment:{stage:'utilaje',module:'equipment',ro:'Utilaje',ru:'Техника'}, logistics:{stage:'logistica',module:'logistics',ro:'Logistică',ru:'Логистика'}, handover:{stage:'predare',module:'handover',ro:'Predare',ru:'Сдача объекта'}, other:{stage:'proiectare',module:'engineering',ro:'Alte lucrări',ru:'Другие работы'},
};

const UNIT_LABELS = { m2:'m²',m3:'m³',m:'m',kg:'kg',pcs:'buc',hours:'ore',days:'zi',trip:'cursă',set:'set',lump:'lot' } as const satisfies Record<ConstructionUnit, 'm²' | 'm³' | 'm' | 'kg' | 'buc' | 'ore' | 'zi' | 'cursă' | 'set' | 'lot'>;

export function constructionItemQuantity(item: ConstructionItem): number {
  return item.quantity * (item.resourceType === 'material' ? 1 + item.reservePct / 100 : 1);
}

export function buildConstructionProjectPricingRules(measurements: MeasurementMap, project: ConstructionProject): BlueprintPricingRule[] {
  const next: BlueprintPricingRule[] = [];
  let line = 0;
  for (const phase of project.phases) {
    const meta = PHASE_META[phase.type];
    for (const item of phase.items) {
      const quantity = constructionItemQuantity(item);
      if (quantity <= 0) continue;
      const key = `constructionProjectLine${line++}`;
      measurements[key] = quantity;
      const detailsRo = [item.description, item.acceptanceCriteria ? `acceptare: ${item.acceptanceCriteria}` : ''].filter(Boolean).join(' · ');
      const detailsRu = [item.description, item.acceptanceCriteria ? `приёмка: ${item.acceptanceCriteria}` : ''].filter(Boolean).join(' · ');
      const source = item.supplier ? ` (${item.supplier}${item.quoteDate ? `, ${item.quoteDate}` : ''})` : '';
      const kind = item.resourceType === 'material' || item.resourceType === 'equipment' ? 'material' : 'labor';
      next.push({
        stageCode: meta.stage,
        moduleKey: meta.module,
        description: `${phase.name || meta.ro}: ${item.name || 'Poziție'}${source}${detailsRo ? ` — ${detailsRo}` : ''}`,
        descriptionRu: `${phase.name || meta.ru}: ${item.name || 'Позиция'}${source}${detailsRu ? ` — ${detailsRu}` : ''}`,
        unit: UNIT_LABELS[item.unit],
        qtyKey: key,
        priceKey: `construction-project#${key}`,
        unitPrice: item.unitPriceMdl,
        kind,
        resourceType: item.resourceType,
      });
    }
  }
  return next;
}

/** @deprecated Prefer buildConstructionProjectPricingRules — structured rows replace the catalogue. */
export function appendConstructionProjectPricing(measurements: MeasurementMap, rules: BlueprintPricingRule[], project: ConstructionProject): BlueprintPricingRule[] {
  return [...rules, ...buildConstructionProjectPricingRules(measurements, project)];
}

export function constructionProjectModules(project: ConstructionProject): string[] {
  return [...new Set(project.phases.filter((phase) => phase.items.some((item) => item.quantity > 0)).map((phase) => PHASE_META[phase.type].module))];
}

export function constructionStageDurations(project: ConstructionProject): Map<string, number> {
  const result = new Map<string, number>();
  for (const phase of project.phases) {
    if (phase.durationDays <= 0 || !phase.items.some((item) => item.quantity > 0)) continue;
    const stage = PHASE_META[phase.type].stage;
    result.set(stage, Math.round(((result.get(stage) ?? 0) + phase.durationDays) * 100) / 100);
  }
  return result;
}

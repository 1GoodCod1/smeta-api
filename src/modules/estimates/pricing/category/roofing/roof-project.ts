import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type RoofMode = 'lite' | 'pro';
export type RoofWorkType = 'new' | 'replacement' | 'repair';
export type RoofSystem = 'pitched' | 'flat' | 'mixed';
export type RoofShape = 'gable' | 'hip' | 'shed' | 'flat' | 'complex' | 'other';
export type RoofGeometryMode = 'measured' | 'rectangle';
export type RoofPhaseType = 'survey_safety' | 'demolition' | 'waste' | 'temporary_protection' | 'structure' | 'deck' | 'vapor_control' | 'insulation' | 'underlay' | 'ventilation' | 'covering' | 'waterproofing' | 'sheet_metal' | 'fasteners' | 'drainage' | 'penetrations' | 'snow_safety' | 'access' | 'logistics' | 'fire_protection' | 'quality_handover' | 'other';
export type RoofResourceType = 'labor' | 'material' | 'equipment' | 'subcontract';
export type RoofUnit = 'm2' | 'm3' | 'm' | 'kg' | 'pcs' | 'hours' | 'days' | 'trip' | 'set' | 'lump';
export type RoofQuantityBasis = 'manual' | 'roof_area' | 'repair_area' | 'asbestos_area' | 'ridge' | 'hips' | 'valleys' | 'eaves' | 'verges' | 'wall_junctions' | 'parapets' | 'gutters' | 'downpipes' | 'drains' | 'overflows' | 'chimneys' | 'skylights' | 'penetrations';
export type RoofDocumentStatus = 'unknown' | 'not_required' | 'required_missing' | 'available';
export type RoofCurrency = 'MDL' | 'EUR' | 'USD' | 'RON';
export type RoofCoveringType = 'unknown' | 'metal_tile' | 'standing_seam' | 'ceramic_tile' | 'concrete_tile' | 'bituminous_shingle' | 'pvc_membrane' | 'tpo_membrane' | 'epdm_membrane' | 'bituminous_roll' | 'other';
export type RoofExistingCovering = 'none' | 'unknown' | 'asbestos_cement' | 'metal' | 'tile' | 'bituminous' | 'membrane' | 'other';

export type RoofZone = {
  id: string; name: string; system: 'pitched' | 'flat'; shape: RoofShape; geometryMode: RoofGeometryMode;
  widthM: number; lengthM: number; overhangM: number; slopeDegrees: number; measuredAreaM2: number; repairAreaM2: number;
  coveringType: RoofCoveringType; existingCovering: RoofExistingCovering; asbestosAreaM2: number;
  insulationThicknessMm: number; insulationLambdaWmk: number; flatSlopePct: number; drainDiameterMm: number;
  ridgeM: number; hipsM: number; valleysM: number; eavesM: number; vergesM: number;
  wallJunctionsM: number; parapetsM: number; guttersM: number; downpipesM: number;
  drainsCount: number; emergencyOverflowsCount: number; chimneysCount: number; skylightsCount: number; penetrationsCount: number; notes: string;
};

export type RoofItem = {
  id: string; templateKey: string; zoneId: string; phaseType: RoofPhaseType; name: string; resourceType: RoofResourceType;
  unit: RoofUnit; quantityBasis: RoofQuantityBasis; quantity: number; quantityFactor: number; reservePct: number; unitPriceMdl: number;
  description: string; acceptanceCriteria: string; quantitySource: 'drawings' | 'measurement' | 'manufacturer' | 'estimate' | 'unknown';
  priceSource: 'supplier_offer' | 'catalog' | 'contract' | 'estimator' | 'unknown'; supplier: string; quoteDate: string;
  sourceCurrency: RoofCurrency; sourceUnitPrice: number; sourceExchangeRate: number;
};

export type RoofMilestone = { id: string; name: string; paymentPct: number; durationDays: number; acceptance: string };

export type RoofProject = {
  version: 1; mode: RoofMode; title: string; location: string; workType: RoofWorkType; roofSystem: RoofSystem;
  buildingHeightM: number; totalDurationDays: number; quoteValidDays: number; warrantyMonths: number;
  projectStatus: RoofDocumentStatus; permitStatus: RoofDocumentStatus; structuralAssessmentStatus: RoofDocumentStatus;
  snowWindLoadsConfirmed: boolean; thermalDesignConfirmed: boolean; drainageDesignConfirmed: boolean;
  fireSolutionConfirmed: boolean; materialCompatibilityConfirmed: boolean; manufacturerInstructionsIncluded: boolean;
  asbestosSurveyStatus: RoofDocumentStatus; asbestosHandlingIncluded: boolean; asbestosTransportIncluded: boolean; asbestosDisposalEvidenceIncluded: boolean;
  fallProtectionPlanIncluded: boolean; temporaryWeatherProtectionIncluded: boolean; substrateAccepted: boolean;
  moistureAccepted: boolean; hiddenWorksRecordsIncluded: boolean; materialCertificatesIncluded: boolean;
  photoRecordsIncluded: boolean; watertightnessTestIncluded: boolean; handoverIncluded: boolean;
  zones: RoofZone[]; items: RoofItem[]; milestones: RoofMilestone[];
};

const MODES = new Set<RoofMode>(['lite','pro']);
const WORK_TYPES = new Set<RoofWorkType>(['new','replacement','repair']);
const SYSTEMS = new Set<RoofSystem>(['pitched','flat','mixed']);
const SHAPES = new Set<RoofShape>(['gable','hip','shed','flat','complex','other']);
const GEOMETRIES = new Set<RoofGeometryMode>(['measured','rectangle']);
const PHASES = new Set<RoofPhaseType>(['survey_safety','demolition','waste','temporary_protection','structure','deck','vapor_control','insulation','underlay','ventilation','covering','waterproofing','sheet_metal','fasteners','drainage','penetrations','snow_safety','access','logistics','fire_protection','quality_handover','other']);
const RESOURCES = new Set<RoofResourceType>(['labor','material','equipment','subcontract']);
const UNITS = new Set<RoofUnit>(['m2','m3','m','kg','pcs','hours','days','trip','set','lump']);
const BASES = new Set<RoofQuantityBasis>(['manual','roof_area','repair_area','asbestos_area','ridge','hips','valleys','eaves','verges','wall_junctions','parapets','gutters','downpipes','drains','overflows','chimneys','skylights','penetrations']);
const DOCUMENTS = new Set<RoofDocumentStatus>(['unknown','not_required','required_missing','available']);
const QTY_SOURCES = new Set<RoofItem['quantitySource']>(['drawings','measurement','manufacturer','estimate','unknown']);
const PRICE_SOURCES = new Set<RoofItem['priceSource']>(['supplier_offer','catalog','contract','estimator','unknown']);
const CURRENCIES = new Set<RoofCurrency>(['MDL','EUR','USD','RON']);
const COVERINGS = new Set<RoofCoveringType>(['unknown','metal_tile','standing_seam','ceramic_tile','concrete_tile','bituminous_shingle','pvc_membrane','tpo_membrane','epdm_membrane','bituminous_roll','other']);
const EXISTING_COVERINGS = new Set<RoofExistingCovering>(['none','unknown','asbestos_cement','metal','tile','bituminous','membrane','other']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 1000): string { return typeof value === 'string' ? value.trim().slice(0,max) || fallback : fallback; }
function number(value: unknown, max: number, fallback = 0): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : fallback; return Math.round(Math.max(0,Math.min(max,parsed))*10000)/10000; }
function integer(value: unknown, max: number, fallback = 0): number { return Math.round(number(value,max,fallback)); }
function bool(value: unknown): boolean { return value === true; }
function choice<T extends string>(value: unknown, set: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && set.has(value as T) ? value as T : fallback; }
function roofBasisUnit(basis: RoofQuantityBasis): RoofUnit { if(basis==='roof_area'||basis==='repair_area'||basis==='asbestos_area')return'm2';if(['drains','overflows','chimneys','skylights','penetrations'].includes(basis))return'pcs';if(basis==='manual')return'pcs';return'm'; }

export function readRoofProject(value: unknown): RoofProject | null {
  const source=record(value); if(!source||source.version!==1)return null;
  const zones=(Array.isArray(source.zones)?source.zones:[]).slice(0,50).flatMap((raw,index)=>{const zone=record(raw);if(!zone)return[];const system=choice(zone.system,new Set<RoofZone['system']>(['pitched','flat']),'pitched');return [{
    id:text(zone.id,`zone-${index}`,64),name:text(zone.name,`Acoperiș ${index+1}`,160),system,shape:choice(zone.shape,SHAPES,system==='flat'?'flat':'gable'),geometryMode:choice(zone.geometryMode,GEOMETRIES,'measured'),
    widthM:number(zone.widthM,10_000),lengthM:number(zone.lengthM,10_000),overhangM:number(zone.overhangM,20),slopeDegrees:number(zone.slopeDegrees,75),measuredAreaM2:number(zone.measuredAreaM2,100_000_000),repairAreaM2:number(zone.repairAreaM2,100_000_000),
    coveringType:choice(zone.coveringType,COVERINGS,'unknown'),existingCovering:choice(zone.existingCovering,EXISTING_COVERINGS,'unknown'),asbestosAreaM2:number(zone.asbestosAreaM2,100_000_000),insulationThicknessMm:number(zone.insulationThicknessMm,2000),insulationLambdaWmk:number(zone.insulationLambdaWmk,10),flatSlopePct:number(zone.flatSlopePct,100),drainDiameterMm:number(zone.drainDiameterMm,2000),
    ridgeM:number(zone.ridgeM,1_000_000),hipsM:number(zone.hipsM,1_000_000),valleysM:number(zone.valleysM,1_000_000),eavesM:number(zone.eavesM,1_000_000),vergesM:number(zone.vergesM,1_000_000),wallJunctionsM:number(zone.wallJunctionsM,1_000_000),parapetsM:number(zone.parapetsM,1_000_000),guttersM:number(zone.guttersM,1_000_000),downpipesM:number(zone.downpipesM,1_000_000),
    drainsCount:integer(zone.drainsCount,100_000),emergencyOverflowsCount:integer(zone.emergencyOverflowsCount,100_000),chimneysCount:integer(zone.chimneysCount,100_000),skylightsCount:integer(zone.skylightsCount,100_000),penetrationsCount:integer(zone.penetrationsCount,100_000),notes:text(zone.notes,'',1200),
  }];});
  const items=(Array.isArray(source.items)?source.items:[]).slice(0,2000).flatMap((raw,index)=>{const item=record(raw);if(!item)return[];const resourceType=choice(item.resourceType,RESOURCES,'labor');const quantityBasis=choice(item.quantityBasis,BASES,'manual');const hasFactor=typeof item.quantityFactor==='number'&&Number.isFinite(item.quantityFactor);return [{
    id:text(item.id,`item-${index}`,64),templateKey:text(item.templateKey,'',120),zoneId:text(item.zoneId,'',64),phaseType:choice(item.phaseType,PHASES,'other'),name:text(item.name,'',180),resourceType,unit:hasFactor||quantityBasis==='manual'?choice(item.unit,UNITS,'pcs'):roofBasisUnit(quantityBasis),quantityBasis,quantity:number(item.quantity,100_000_000),quantityFactor:number(item.quantityFactor,1_000_000,1),reservePct:resourceType==='material'?number(item.reservePct,100):0,unitPriceMdl:number(item.unitPriceMdl,100_000_000),description:text(item.description,'',1200),acceptanceCriteria:text(item.acceptanceCriteria,'',1000),quantitySource:choice(item.quantitySource,QTY_SOURCES,'unknown'),priceSource:choice(item.priceSource,PRICE_SOURCES,'unknown'),supplier:text(item.supplier,'',160),quoteDate:text(item.quoteDate,'',32),sourceCurrency:choice(item.sourceCurrency,CURRENCIES,'MDL'),sourceUnitPrice:number(item.sourceUnitPrice,100_000_000),sourceExchangeRate:number(item.sourceExchangeRate,100_000),
  }];});
  const milestones=(Array.isArray(source.milestones)?source.milestones:[]).slice(0,50).flatMap((raw,index)=>{const item=record(raw);return item?[{id:text(item.id,`milestone-${index}`,64),name:text(item.name,'',160),paymentPct:number(item.paymentPct,100),durationDays:number(item.durationDays,3650),acceptance:text(item.acceptance,'',700)}]:[];});
  const zoneSystems=new Set(zones.map((zone)=>zone.system));
  const roofSystem:RoofSystem=zoneSystems.size>1?'mixed':zoneSystems.has('flat')?'flat':'pitched';
  return {version:1,mode:'pro',title:text(source.title,'',160),location:text(source.location,'',240),workType:choice(source.workType,WORK_TYPES,'replacement'),roofSystem,buildingHeightM:number(source.buildingHeightM,1000),totalDurationDays:number(source.totalDurationDays,3650),quoteValidDays:integer(source.quoteValidDays,365,7),warrantyMonths:integer(source.warrantyMonths,600),projectStatus:choice(source.projectStatus,DOCUMENTS,'unknown'),permitStatus:choice(source.permitStatus,DOCUMENTS,'unknown'),structuralAssessmentStatus:choice(source.structuralAssessmentStatus,DOCUMENTS,'unknown'),snowWindLoadsConfirmed:bool(source.snowWindLoadsConfirmed),thermalDesignConfirmed:bool(source.thermalDesignConfirmed),drainageDesignConfirmed:bool(source.drainageDesignConfirmed),fireSolutionConfirmed:bool(source.fireSolutionConfirmed),materialCompatibilityConfirmed:bool(source.materialCompatibilityConfirmed),manufacturerInstructionsIncluded:bool(source.manufacturerInstructionsIncluded),asbestosSurveyStatus:choice(source.asbestosSurveyStatus,DOCUMENTS,'unknown'),asbestosHandlingIncluded:bool(source.asbestosHandlingIncluded),asbestosTransportIncluded:bool(source.asbestosTransportIncluded),asbestosDisposalEvidenceIncluded:bool(source.asbestosDisposalEvidenceIncluded),fallProtectionPlanIncluded:bool(source.fallProtectionPlanIncluded),temporaryWeatherProtectionIncluded:bool(source.temporaryWeatherProtectionIncluded),substrateAccepted:bool(source.substrateAccepted),moistureAccepted:bool(source.moistureAccepted),hiddenWorksRecordsIncluded:bool(source.hiddenWorksRecordsIncluded),materialCertificatesIncluded:bool(source.materialCertificatesIncluded),photoRecordsIncluded:bool(source.photoRecordsIncluded),watertightnessTestIncluded:bool(source.watertightnessTestIncluded),handoverIncluded:bool(source.handoverIncluded),zones,items,milestones};
}

export function roofZoneArea(zone: RoofZone): number {
  if(zone.geometryMode==='measured')return zone.measuredAreaM2;
  const footprint=Math.max(0,zone.widthM+zone.overhangM*2)*Math.max(0,zone.lengthM+zone.overhangM*2);
  if(zone.system==='flat')return Math.round(footprint*10000)/10000;
  const cos=Math.cos(Math.min(75,zone.slopeDegrees)*Math.PI/180);
  return cos>0.1?Math.round(footprint/cos*10000)/10000:0;
}

export function roofBasisQuantity(item: RoofItem, zones: RoofZone[]): number {
  if(item.quantityBasis==='manual')return item.quantity;
  const zone=zones.find((candidate)=>candidate.id===item.zoneId); if(!zone)return 0;
  const values:Record<Exclude<RoofQuantityBasis,'manual'>,number>={roof_area:roofZoneArea(zone),repair_area:zone.repairAreaM2,asbestos_area:zone.asbestosAreaM2,ridge:zone.ridgeM,hips:zone.hipsM,valleys:zone.valleysM,eaves:zone.eavesM,verges:zone.vergesM,wall_junctions:zone.wallJunctionsM,parapets:zone.parapetsM,gutters:zone.guttersM,downpipes:zone.downpipesM,drains:zone.drainsCount,overflows:zone.emergencyOverflowsCount,chimneys:zone.chimneysCount,skylights:zone.skylightsCount,penetrations:zone.penetrationsCount};
  return values[item.quantityBasis];
}

export function roofItemQuantity(item: RoofItem, zones: RoofZone[]): number { const base=roofBasisQuantity(item,zones);const converted=item.quantityBasis==='manual'?base:base*Math.max(0,item.quantityFactor);const reserveApplies=item.resourceType==='material'&&['m2','m3','m','kg','pcs','set'].includes(item.unit);return Math.round(converted*(reserveApplies?1+item.reservePct/100:1)*100)/100; }

const META: Record<RoofPhaseType, { stage: string; module: string; ro: string; ru: string }> = {
  survey_safety: { stage: 'roof_survey', module: 'scaffolding', ro: 'Releveu și siguranță', ru: 'Обследование и безопасность' },
  demolition: { stage: 'demontare', module: 'demolition', ro: 'Demontare', ru: 'Демонтаж' },
  waste: { stage: 'roof_waste', module: 'demolition', ro: 'Deșeuri și evacuare', ru: 'Отходы и вывоз' },
  temporary_protection: { stage: 'roof_temporary', module: 'demolition', ro: 'Protecție temporară', ru: 'Временная защита' },
  structure: { stage: 'structura', module: 'timber_structure', ro: 'Structură portantă', ru: 'Несущая конструкция' },
  deck: { stage: 'roof_deck', module: 'timber_structure', ro: 'Astereală / suport', ru: 'Настил / основание' },
  vapor_control: { stage: 'roof_vapor', module: 'insulation', ro: 'Controlul vaporilor', ru: 'Пароизоляция' },
  insulation: { stage: 'izolare', module: 'insulation', ro: 'Termoizolație', ru: 'Теплоизоляция' },
  underlay: { stage: 'membrana', module: 'membrane', ro: 'Membrană suport', ru: 'Подкровельная мембрана' },
  ventilation: { stage: 'roof_ventilation', module: 'membrane', ro: 'Ventilarea acoperișului', ru: 'Вентиляция кровли' },
  covering: { stage: 'invelitoare', module: 'covering', ro: 'Învelitoare', ru: 'Кровельное покрытие' },
  waterproofing: { stage: 'roof_waterproofing', module: 'covering', ro: 'Hidroizolație', ru: 'Гидроизоляция' },
  sheet_metal: { stage: 'roof_sheet_metal', module: 'wall_flashing', ro: 'Tinichigerie și racorduri', ru: 'Доборные элементы и примыкания' },
  fasteners: { stage: 'roof_fasteners', module: 'covering', ro: 'Elemente de fixare', ru: 'Крепёжные элементы' },
  drainage: { stage: 'scurgere', module: 'gutters', ro: 'Evacuarea apelor', ru: 'Водоотвод' },
  penetrations: { stage: 'roof_penetrations', module: 'chimneys', ro: 'Străpungeri și ferestre', ru: 'Проходки и окна' },
  snow_safety: { stage: 'parazapezi', module: 'snow_guards', ro: 'Siguranță zăpadă', ru: 'Снегобезопасность' },
  access: { stage: 'schela', module: 'scaffolding', ro: 'Acces la înălțime', ru: 'Высотный доступ' },
  logistics: { stage: 'roof_logistics', module: 'scaffolding', ro: 'Logistică', ru: 'Логистика' },
  fire_protection: { stage: 'roof_fire', module: 'testing', ro: 'Protecție la incendiu', ru: 'Пожарная защита' },
  quality_handover: { stage: 'verificare', module: 'testing', ro: 'Control și predare', ru: 'Контроль и сдача' },
  other: { stage: 'roof_other', module: 'testing', ro: 'Alte lucrări', ru: 'Другие работы' },
};
const UNIT_LABELS = { m2: 'm²', m3: 'm³', m: 'm', kg: 'kg', pcs: 'buc', hours: 'ore', days: 'zi', trip: 'cursă', set: 'set', lump: 'lot' } as const;

export function appendRoofProjectPricing(measurements:MeasurementMap,project:RoofProject):BlueprintPricingRule[]{const rules:BlueprintPricingRule[]=[];let line=0;for(const item of project.items){const quantity=roofItemQuantity(item,project.zones);if(quantity<=0)continue;const meta=META[item.phaseType];const zone=project.zones.find((candidate)=>candidate.id===item.zoneId);const key=`roofProjectLine${line++}`;measurements[key]=quantity;const source=item.supplier?` (${item.supplier}${item.quoteDate?`, ${item.quoteDate}`:''})`:'';const detailsRo=[item.description,item.acceptanceCriteria?`acceptare: ${item.acceptanceCriteria}`:''].filter(Boolean).join(' · ');const detailsRu=[item.description,item.acceptanceCriteria?`приёмка: ${item.acceptanceCriteria}`:''].filter(Boolean).join(' · ');rules.push({stageCode:meta.stage,moduleKey:meta.module,description:`${zone?.name||meta.ro}: ${item.name||'Poziție'}${source}${detailsRo?` — ${detailsRo}`:''}`,descriptionRu:`${zone?.name||meta.ru}: ${item.name||'Позиция'}${source}${detailsRu?` — ${detailsRu}`:''}`,unit:UNIT_LABELS[item.unit],qtyKey:key,priceKey:`roof-project#${item.id}`,unitPrice:item.unitPriceMdl,kind:item.resourceType==='material'||item.resourceType==='equipment'?'material':'labor',resourceType:item.resourceType});}return rules;}
export function roofProjectModules(project:RoofProject):string[]{return [...new Set(project.items.filter((item)=>roofItemQuantity(item,project.zones)>0).map((item)=>META[item.phaseType].module))];}

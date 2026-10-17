export type PavingWorkType = 'new' | 'replacement' | 'repair' | 'relaying';
export type PavingUsage = 'pedestrian' | 'car' | 'heavy' | 'mixed';
export type PavingAreaSource = 'measurement' | 'dimensions' | 'project';
export type PavingDocumentStatus = 'unknown' | 'not_required' | 'required_missing' | 'available';
export type PavingModuleKey = 'removal' | 'excavation' | 'geotextile' | 'gravel' | 'sand' | 'concrete_base' | 'borders' | 'paving' | 'steps' | 'drainage' | 'manholes' | 'compaction';

export const PAVING_MODULE_FIELDS = {
  removal: ['oldPavingRemovalAreaM2', 'oldConcreteRemovalAreaM2', 'removalWasteM3'],
  excavation: ['mechanicalExcavationM3', 'manualExcavationM3', 'soilHaulageM3', 'subgradePreparationAreaM2'],
  geotextile: ['geotextileAreaM2'],
  gravel: ['gravelSupplyVolumeM3', 'gravelCompactionVolumeM3'],
  sand: ['beddingSandVolumeM3', 'sandScreedingAreaM2'],
  concrete_base: ['concreteBaseFormworkM2', 'concreteBaseConcreteM3', 'concreteBaseRebarKg'],
  borders: ['borderLengthM', 'borderConcreteM3'],
  paving: ['pavementAreaM2', 'paverSupplyAreaM2', 'paverCutLengthM'],
  steps: ['stepsLengthM', 'stepFoundationConcreteM3', 'stepCount'],
  drainage: ['drainageChannelLengthM', 'drainOutletCount', 'drainageConcreteM3'],
  manholes: ['manholeAdjustmentCount', 'manholeReplacementCount'],
  compaction: ['jointSandAreaM2', 'finalCompactionAreaM2', 'cleaningAreaM2', 'handoverHours'],
} as const satisfies Record<PavingModuleKey, readonly string[]>;

export const PAVING_MODULES = Object.keys(PAVING_MODULE_FIELDS) as PavingModuleKey[];
export type PavingQuantityKey = typeof PAVING_MODULE_FIELDS[PavingModuleKey][number];

export type PavingZone = {
  id: string; name: string; usage: PavingUsage; areaSource: PavingAreaSource;
  lengthM: number; widthM: number; enabledModules: PavingModuleKey[];
  quantities: Record<PavingQuantityKey, number>;
  paverType: string; manufacturer: string; model: string; thicknessMm: number; layingPattern: string;
  confirmedWastePct: number; gravelThicknessCm: number; gravelSupplyFactor: number; sandThicknessCm: number;
  soilCondition: string; slopePct: number; slopeDirection: string; quantitySource: string; notes: string;
};

export type PavingProject = {
  version: 1; title: string; location: string; workType: PavingWorkType;
  locality: string; outsideCityKm: number;
  measurementStatus: PavingDocumentStatus; specificationStatus: PavingDocumentStatus;
  drainagePlanStatus: PavingDocumentStatus; permitStatus: PavingDocumentStatus;
  materialCertificatesIncluded: boolean; hiddenWorksRecordsIncluded: boolean;
  photoRecordsIncluded: boolean; handoverIncluded: boolean; zones: PavingZone[];
};

const set = <T extends string>(values: T[]) => new Set<T>(values);
const WORK_TYPES = set<PavingWorkType>(['new', 'replacement', 'repair', 'relaying']);
const USAGES = set<PavingUsage>(['pedestrian', 'car', 'heavy', 'mixed']);
const AREA_SOURCES = set<PavingAreaSource>(['measurement', 'dimensions', 'project']);
const DOCUMENTS = set<PavingDocumentStatus>(['unknown', 'not_required', 'required_missing', 'available']);
const MODULES = new Set<PavingModuleKey>(PAVING_MODULES);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 1000): string { return typeof value === 'string' ? value.trim().slice(0, max) || fallback : fallback; }
function number(value: unknown, max: number): number { return typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(0, Math.min(max, value)) * 10000) / 10000 : 0; }
function bool(value: unknown): boolean { return value === true; }
function choice<T extends string>(value: unknown, choices: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && choices.has(value as T) ? value as T : fallback; }

export function readPavingProject(value: unknown): PavingProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;
  const zones = (Array.isArray(source.zones) ? source.zones : []).slice(0, 100).flatMap((raw, index) => {
    const item = record(raw); if (!item) return [];
    const rawQuantities = record(item.quantities);
    const quantities = Object.fromEntries(Object.values(PAVING_MODULE_FIELDS).flat().map((key) => [key, number(rawQuantities?.[key], 10_000_000)])) as Record<PavingQuantityKey, number>;
    const enabledModules = [...new Set((Array.isArray(item.enabledModules) ? item.enabledModules : []).filter((key): key is PavingModuleKey => typeof key === 'string' && MODULES.has(key as PavingModuleKey)))];
    return [{
      id: text(item.id, `paving-zone-${index}`, 80), name: text(item.name, '', 120),
      usage: choice(item.usage, USAGES, 'pedestrian'), areaSource: choice(item.areaSource, AREA_SOURCES, 'measurement'),
      lengthM: number(item.lengthM, 100_000), widthM: number(item.widthM, 100_000), enabledModules, quantities,
      paverType: text(item.paverType, '', 120), manufacturer: text(item.manufacturer, '', 120), model: text(item.model, '', 120),
      thicknessMm: number(item.thicknessMm, 1000), layingPattern: text(item.layingPattern, '', 120), confirmedWastePct: number(item.confirmedWastePct, 100),
      gravelThicknessCm: number(item.gravelThicknessCm, 500), gravelSupplyFactor: number(item.gravelSupplyFactor, 10), sandThicknessCm: number(item.sandThicknessCm, 500),
      soilCondition: text(item.soilCondition, '', 160), slopePct: number(item.slopePct, 100), slopeDirection: text(item.slopeDirection, '', 160),
      quantitySource: text(item.quantitySource, '', 160), notes: text(item.notes, '', 240),
    }];
  });
  return {
    version: 1, title: text(source.title, '', 160), location: text(source.location, '', 240),
    workType: choice(source.workType, WORK_TYPES, 'new'), locality: text(source.locality, '', 120), outsideCityKm: number(source.outsideCityKm, 10_000),
    measurementStatus: choice(source.measurementStatus, DOCUMENTS, 'unknown'), specificationStatus: choice(source.specificationStatus, DOCUMENTS, 'unknown'),
    drainagePlanStatus: choice(source.drainagePlanStatus, DOCUMENTS, 'unknown'), permitStatus: choice(source.permitStatus, DOCUMENTS, 'unknown'),
    materialCertificatesIncluded: bool(source.materialCertificatesIncluded), hiddenWorksRecordsIncluded: bool(source.hiddenWorksRecordsIncluded),
    photoRecordsIncluded: bool(source.photoRecordsIncluded), handoverIncluded: bool(source.handoverIncluded), zones,
  };
}

export function pavingProjectModules(project: PavingProject): PavingModuleKey[] {
  return [...new Set(project.zones.flatMap((zone) => zone.enabledModules))];
}

export function pavingProjectMeasurements(project: PavingProject): Record<PavingQuantityKey, number> {
  const totals = Object.fromEntries(Object.values(PAVING_MODULE_FIELDS).flat().map((key) => [key, 0])) as Record<PavingQuantityKey, number>;
  for (const zone of project.zones) for (const module of zone.enabledModules) for (const key of PAVING_MODULE_FIELDS[module]) totals[key] = Math.round((totals[key] + zone.quantities[key]) * 100) / 100;
  return totals;
}

export function repeatedPavingQuantities(project: PavingProject): string[] {
  const repeated: string[] = [];
  const keys = [...new Set(Object.values(PAVING_MODULE_FIELDS).flat())];
  for (const key of keys) {
    const values: number[] = [];
    for (const zone of project.zones) {
      const active = zone.enabledModules.some((module) =>
        (PAVING_MODULE_FIELDS[module] as readonly string[]).includes(key),
      );
      if (!active) continue;
      const qty = zone.quantities[key as PavingQuantityKey];
      if (qty > 0) values.push(qty);
    }
    if (values.length > 1 && values.every((value) => value === values[0])) repeated.push(key);
  }
  return repeated;
}

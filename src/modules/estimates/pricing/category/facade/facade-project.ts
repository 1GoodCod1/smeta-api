export type FacadeMode = 'simple' | 'professional';
export type FacadeZoneType = 'north' | 'south' | 'east' | 'west' | 'courtyard' | 'plinth' | 'other';
export type FacadeWorkType =
  | 'scaffolding' | 'demolition' | 'preparation' | 'repairs' | 'insulation' | 'mesh'
  | 'slopes' | 'decorative_plaster' | 'painting' | 'plinth' | 'window_sills' | 'drip_edge';
export type FacadeLinearType = 'slopes' | 'window_sills' | 'drip_edge';
export type FacadeQuantityScope = 'zone' | 'project';
export type FacadeFastenerMode = 'zone' | 'rate' | 'project';
export type FacadeGeometryMode = 'dimensions' | 'manual';

export type FacadeOpening = {
  id: string;
  kind: 'window' | 'door';
  widthM: number;
  heightM: number;
  quantity: number;
};
export type FacadeWork = {
  id: string;
  type: FacadeWorkType;
  quantity: number;
  note: string;
  scope?: FacadeQuantityScope;
  manual?: boolean;
  generated?: boolean;
};
export type FacadeZone = {
  id: string;
  name: string;
  type: FacadeZoneType;
  lengthM: number;
  heightM: number;
  openingsAreaM2: number;
  grossAreaM2: number;
  netAreaM2: number;
  insulationThicknessCm: number;
  dowelQty: number;
  geometryMode?: FacadeGeometryMode;
  openingsMode?: 'total' | 'detailed';
  openings?: FacadeOpening[];
  works: FacadeWork[];
};
export type FacadeProject = {
  version: 1;
  mode: FacadeMode;
  objectType: 'house' | 'apartment_block' | 'commercial' | 'other';
  workType: 'new' | 'renovation' | 'repair' | 'painting';
  locality: string;
  outsideCityKm: number;
  handoverIncluded: boolean;
  title?: string;
  client?: string;
  description?: string;
  fastenerMode?: FacadeFastenerMode;
  fastenerRatePerM2?: number;
  projectDowelQty?: number;
  linearScope?: Partial<Record<FacadeLinearType, FacadeQuantityScope>>;
  projectLinear?: Partial<Record<FacadeLinearType, number>>;
  zones: FacadeZone[];
};

const ZONE_TYPES = new Set<FacadeZoneType>(['north','south','east','west','courtyard','plinth','other']);
const WORK_TYPES = new Set<FacadeWorkType>(['scaffolding','demolition','preparation','repairs','insulation','mesh','slopes','decorative_plaster','painting','plinth','window_sills','drip_edge']);
const LINEAR_TYPES = new Set<FacadeLinearType>(['slopes', 'window_sills', 'drip_edge']);

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function text(value: unknown, fallback: string, max = 120): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
}
function number(value: unknown, max: number): number {
  const parsed = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.round(Math.max(0, Math.min(max, parsed)) * 100) / 100;
}
function choice<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T {
  return typeof value === 'string' && allowed.has(value as T) ? value as T : fallback;
}
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function readOpenings(value: unknown): FacadeOpening[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 200).flatMap((raw, index) => {
    const opening = record(raw);
    if (!opening) return [];
    return [{
      id: text(opening.id, `opening-${index}`, 64),
      kind: opening.kind === 'door' ? 'door' as const : 'window' as const,
      widthM: number(opening.widthM, 100),
      heightM: number(opening.heightM, 100),
      quantity: Math.round(number(opening.quantity, 10_000)),
    }];
  });
}

function readLinearMap(value: unknown): Partial<Record<FacadeLinearType, number>> | undefined {
  const source = record(value);
  if (!source) return undefined;
  const result: Partial<Record<FacadeLinearType, number>> = {};
  for (const type of LINEAR_TYPES) {
    if (typeof source[type] === 'number' && Number.isFinite(source[type])) result[type] = number(source[type], 100_000);
  }
  return Object.keys(result).length ? result : undefined;
}

function readLinearScope(value: unknown): Partial<Record<FacadeLinearType, FacadeQuantityScope>> | undefined {
  const source = record(value);
  if (!source) return undefined;
  const result: Partial<Record<FacadeLinearType, FacadeQuantityScope>> = {};
  for (const type of LINEAR_TYPES) {
    if (source[type] === 'project' || source[type] === 'zone') result[type] = source[type];
  }
  return Object.keys(result).length ? result : undefined;
}

export function readFacadeProject(value: unknown): FacadeProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;
  const zones = (Array.isArray(source.zones) ? source.zones : []).slice(0, 100).flatMap((rawZone, zoneIndex) => {
    const zone = record(rawZone);
    if (!zone) return [];
    const works = (Array.isArray(zone.works) ? zone.works : []).slice(0, 300).flatMap((rawWork, workIndex) => {
      const work = record(rawWork);
      if (!work) return [];
      return [{
        id: text(work.id, `work-${zoneIndex}-${workIndex}`, 64),
        type: choice(work.type, WORK_TYPES, 'preparation'),
        quantity: number(work.quantity, 100_000),
        note: text(work.note, '', 160),
        ...(work.scope === 'project' || work.scope === 'zone' ? { scope: work.scope as FacadeQuantityScope } : {}),
        ...(work.manual === true ? { manual: true } : {}),
        ...(work.generated === true ? { generated: true } : {}),
      }];
    });
    const openings = readOpenings(zone.openings);
    const geometryMode: FacadeGeometryMode | undefined = zone.geometryMode === 'dimensions' || zone.geometryMode === 'manual' ? zone.geometryMode : undefined;
    const openingsMode: 'total' | 'detailed' | undefined = zone.openingsMode === 'detailed' || zone.openingsMode === 'total' ? zone.openingsMode : undefined;
    return [{
      id: text(zone.id, `zone-${zoneIndex}`, 64),
      name: text(zone.name, `Fațadă ${zoneIndex + 1}`, 80),
      type: choice(zone.type, ZONE_TYPES, 'other'),
      lengthM: number(zone.lengthM, 2_000),
      heightM: number(zone.heightM, 200),
      openingsAreaM2: number(zone.openingsAreaM2, 100_000),
      grossAreaM2: number(zone.grossAreaM2, 100_000),
      netAreaM2: number(zone.netAreaM2, 100_000),
      insulationThicknessCm: number(zone.insulationThicknessCm, 40),
      dowelQty: Math.round(number(zone.dowelQty, 1_000_000)),
      ...(geometryMode ? { geometryMode } : {}),
      ...(openingsMode ? { openingsMode } : {}),
      ...(openings.length ? { openings } : {}),
      works,
    }];
  });
  const fastenerMode = source.fastenerMode === 'rate' || source.fastenerMode === 'project' || source.fastenerMode === 'zone'
    ? source.fastenerMode
    : undefined;
  return {
    version: 1,
    mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'apartment_block' || source.objectType === 'commercial' || source.objectType === 'other' ? source.objectType : 'house',
    workType: source.workType === 'new' || source.workType === 'repair' || source.workType === 'painting' ? source.workType : 'renovation',
    locality: text(source.locality, 'Chișinău', 80),
    outsideCityKm: number(source.outsideCityKm, 1_000),
    handoverIncluded: source.handoverIncluded === true,
    ...(typeof source.title === 'string' ? { title: text(source.title, '', 120) } : {}),
    ...(typeof source.client === 'string' ? { client: text(source.client, '', 120) } : {}),
    ...(typeof source.description === 'string' ? { description: text(source.description, '', 500) } : {}),
    ...(fastenerMode ? { fastenerMode } : {}),
    ...(typeof source.fastenerRatePerM2 === 'number' ? { fastenerRatePerM2: number(source.fastenerRatePerM2, 100) } : {}),
    ...(typeof source.projectDowelQty === 'number' ? { projectDowelQty: Math.round(number(source.projectDowelQty, 1_000_000)) } : {}),
    ...(readLinearScope(source.linearScope) ? { linearScope: readLinearScope(source.linearScope) } : {}),
    ...(readLinearMap(source.projectLinear) ? { projectLinear: readLinearMap(source.projectLinear) } : {}),
    zones,
  };
}

export function effectiveFacadeAreas(zone: FacadeZone): { grossAreaM2: number; openingsAreaM2: number; netAreaM2: number } {
  if (zone.geometryMode !== 'dimensions') {
    return { grossAreaM2: zone.grossAreaM2, openingsAreaM2: zone.openingsAreaM2, netAreaM2: zone.netAreaM2 };
  }
  const openingsAreaM2 = zone.openingsMode === 'detailed'
    ? round2((zone.openings ?? []).reduce((sum, opening) => sum + opening.widthM * opening.heightM * opening.quantity, 0))
    : zone.openingsAreaM2;
  const grossAreaM2 = round2(zone.lengthM * zone.heightM);
  return { grossAreaM2, openingsAreaM2, netAreaM2: round2(Math.max(0, grossAreaM2 - openingsAreaM2)) };
}

export function facadeInsulationArea(zone: FacadeZone): number {
  return zone.works.filter((work) => work.type === 'insulation').reduce((sum, work) => sum + work.quantity, 0);
}

export function aggregateFacadeWorkQuantity(project: FacadeProject, type: FacadeWorkType): number {
  if ((type === 'slopes' || type === 'window_sills' || type === 'drip_edge') && project.linearScope?.[type] === 'project') {
    return project.projectLinear?.[type] ?? 0;
  }
  return project.zones.reduce((sum, zone) => sum + zone.works.filter((work) => work.type === type && work.scope !== 'project').reduce((workSum, work) => workSum + work.quantity, 0), 0);
}

export function aggregateFacadeDowelQty(project: FacadeProject): number {
  const insulated = project.zones.filter((zone) => facadeInsulationArea(zone) > 0);
  if (project.fastenerMode === 'project') return project.projectDowelQty ?? 0;
  if (project.fastenerMode === 'rate') {
    const rate = project.fastenerRatePerM2 ?? 0;
    return insulated.reduce((sum, zone) => sum + Math.round(effectiveFacadeAreas(zone).netAreaM2 * rate), 0);
  }
  return insulated.reduce((sum, zone) => sum + zone.dowelQty, 0);
}

export function repeatedFacadeQuantities(project: FacadeProject): string[] {
  const issues: string[] = [];
  if ((project.fastenerMode ?? 'zone') === 'zone') {
    const counts = project.zones.map((zone) => zone.dowelQty).filter((value) => value > 0);
    if (counts.length > 1 && counts.every((value) => value === counts[0])) issues.push('dowelQty');
  }
  for (const type of LINEAR_TYPES) {
    if (project.linearScope?.[type] === 'project') continue;
    const quantities = project.zones.flatMap((zone) => zone.works.filter((work) => work.type === type && work.quantity > 0).map((work) => work.quantity));
    if (quantities.length > 1 && quantities.every((value) => value === quantities[0])) issues.push(type);
  }
  return issues;
}

export const FACADE_WORK_QTY_KEYS: Record<FacadeWorkType, string> = {
  scaffolding: 'scaffoldingArea', demolition: 'oldPlasterArea', preparation: 'preparationArea',
  repairs: 'repairArea', insulation: 'insulationArea', mesh: 'meshArea', slopes: 'windowSlopeLengthM',
  decorative_plaster: 'decorativePlasterArea', painting: 'paintingArea', plinth: 'basePlinthArea',
  window_sills: 'exteriorSillLengthM', drip_edge: 'facadeDripEdgeLengthM',
};

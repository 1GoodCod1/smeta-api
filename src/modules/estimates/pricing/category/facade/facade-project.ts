export type FacadeMode = 'simple' | 'professional';
export type FacadeZoneType = 'north' | 'south' | 'east' | 'west' | 'courtyard' | 'plinth' | 'other';
export type FacadeWorkType =
  | 'scaffolding' | 'demolition' | 'preparation' | 'repairs' | 'insulation' | 'mesh'
  | 'slopes' | 'decorative_plaster' | 'painting' | 'plinth' | 'window_sills' | 'drip_edge';

export type FacadeWork = { id: string; type: FacadeWorkType; quantity: number; note: string };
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
  works: FacadeWork[];
};
export type FacadeProject = {
  version: 1;
  mode: FacadeMode;
  objectType: 'house' | 'apartment_block' | 'commercial';
  workType: 'new' | 'renovation' | 'repair';
  locality: string;
  outsideCityKm: number;
  handoverIncluded: boolean;
  zones: FacadeZone[];
};

const ZONE_TYPES = new Set<FacadeZoneType>(['north','south','east','west','courtyard','plinth','other']);
const WORK_TYPES = new Set<FacadeWorkType>(['scaffolding','demolition','preparation','repairs','insulation','mesh','slopes','decorative_plaster','painting','plinth','window_sills','drip_edge']);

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
      }];
    });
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
      works,
    }];
  });
  return {
    version: 1,
    mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'apartment_block' || source.objectType === 'commercial' ? source.objectType : 'house',
    workType: source.workType === 'new' || source.workType === 'repair' ? source.workType : 'renovation',
    locality: text(source.locality, 'Chișinău', 80),
    outsideCityKm: number(source.outsideCityKm, 1_000),
    handoverIncluded: source.handoverIncluded === true,
    zones,
  };
}

export const FACADE_WORK_QTY_KEYS: Record<FacadeWorkType, string> = {
  scaffolding: 'scaffoldingArea', demolition: 'oldPlasterArea', preparation: 'preparationArea',
  repairs: 'repairArea', insulation: 'insulationArea', mesh: 'meshArea', slopes: 'windowSlopeLengthM',
  decorative_plaster: 'decorativePlasterArea', painting: 'paintingArea', plinth: 'basePlinthArea',
  window_sills: 'exteriorSillLengthM', drip_edge: 'facadeDripEdgeLengthM',
};

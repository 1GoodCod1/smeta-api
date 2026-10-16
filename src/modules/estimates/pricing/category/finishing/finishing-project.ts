export type FinishingMode = 'simple' | 'professional';
export type FinishingRoomType = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'hallway' | 'office' | 'technical' | 'other';
export type FinishingWorkType =
  | 'demolition' | 'preparation' | 'plaster' | 'partition' | 'putty' | 'paint'
  | 'decorative_plaster' | 'wallpaper' | 'ceiling_finish' | 'drywall' | 'stretch_ceiling'
  | 'waterproofing' | 'tile' | 'screed' | 'flooring' | 'parquet' | 'baseboards'
  | 'slopes' | 'joint_tape' | 'frame_profile' | 'cleaning';

export type FinishingSurface = 'walls' | 'floor' | 'ceiling' | 'linear' | 'other';
export type FinishingWork = { id: string; type: FinishingWorkType; surface: FinishingSurface; quantity: number; note: string };
export type FinishingRoom = {
  id: string;
  name: string;
  type: FinishingRoomType;
  lengthM: number;
  widthM: number;
  heightM: number;
  openingsAreaM2: number;
  wallAreaM2: number;
  floorAreaM2: number;
  ceilingAreaM2: number;
  perimeterM: number;
  works: FinishingWork[];
};
export type FinishingProject = {
  version: 1;
  mode: FinishingMode;
  objectType: 'apartment' | 'house' | 'commercial';
  workType: 'new' | 'renovation' | 'repair';
  locality: string;
  outsideCityKm: number;
  rooms: FinishingRoom[];
};

const ROOM_TYPES = new Set<FinishingRoomType>(['living','bedroom','kitchen','bathroom','hallway','office','technical','other']);
const WORK_TYPES = new Set<FinishingWorkType>(['demolition','preparation','plaster','partition','putty','paint','decorative_plaster','wallpaper','ceiling_finish','drywall','stretch_ceiling','waterproofing','tile','screed','flooring','parquet','baseboards','slopes','joint_tape','frame_profile','cleaning']);
const SURFACES = new Set<FinishingSurface>(['walls','floor','ceiling','linear','other']);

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

export function readFinishingProject(value: unknown): FinishingProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;
  const rooms = (Array.isArray(source.rooms) ? source.rooms : []).slice(0, 100).flatMap((rawRoom, roomIndex) => {
    const room = record(rawRoom);
    if (!room) return [];
    const works = (Array.isArray(room.works) ? room.works : []).slice(0, 300).flatMap((rawWork, workIndex) => {
      const work = record(rawWork);
      if (!work) return [];
      return [{
        id: text(work.id, `work-${roomIndex}-${workIndex}`, 64),
        type: choice(work.type, WORK_TYPES, 'preparation'),
        surface: choice(work.surface, SURFACES, 'other'),
        quantity: number(work.quantity, 100_000),
        note: text(work.note, '', 160),
      }];
    });
    return [{
      id: text(room.id, `room-${roomIndex}`, 64),
      name: text(room.name, `Încăpere ${roomIndex + 1}`, 80),
      type: choice(room.type, ROOM_TYPES, 'other'),
      lengthM: number(room.lengthM, 1_000),
      widthM: number(room.widthM, 1_000),
      heightM: number(room.heightM, 100),
      openingsAreaM2: number(room.openingsAreaM2, 10_000),
      wallAreaM2: number(room.wallAreaM2, 100_000),
      floorAreaM2: number(room.floorAreaM2, 100_000),
      ceilingAreaM2: number(room.ceilingAreaM2, 100_000),
      perimeterM: number(room.perimeterM, 100_000),
      works,
    }];
  });
  return {
    version: 1,
    mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'house' || source.objectType === 'commercial' ? source.objectType : 'apartment',
    workType: source.workType === 'new' || source.workType === 'repair' ? source.workType : 'renovation',
    locality: text(source.locality, 'Chișinău', 80),
    outsideCityKm: number(source.outsideCityKm, 1_000),
    rooms,
  };
}

export const FINISHING_WORK_QTY_KEYS: Record<FinishingWorkType, string> = {
  demolition: 'demolitionArea', preparation: 'preparationArea', plaster: 'plasterArea', partition: 'partitionArea',
  putty: 'puttyArea', paint: 'paintArea', decorative_plaster: 'decorativePlasterArea', wallpaper: 'wallpaperArea',
  ceiling_finish: 'ceilingArea', drywall: 'drywallArea', stretch_ceiling: 'stretchCeilingArea',
  waterproofing: 'waterproofingArea', tile: 'tileArea', screed: 'screedArea', flooring: 'flooringArea', parquet: 'parquetArea',
  baseboards: 'baseboardLengthM', slopes: 'doorSlopeLengthM', joint_tape: 'jointTapeLengthM', frame_profile: 'frameProfileLengthM', cleaning: 'cleaningArea',
};

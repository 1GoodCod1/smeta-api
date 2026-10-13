export type ClimateMode = 'simple' | 'professional';
export type ClimateSystemType = 'split' | 'multi_split' | 'heat_pump' | 'other';
export type ClimateRefrigerant = 'unknown' | 'r32' | 'r410a' | 'r290' | 'other';
export type ClimateAccess = 'ground' | 'balcony' | 'ladder' | 'lift' | 'rope';

export type ClimateRoute = {
  id: string;
  name: string;
  refrigerantLengthM: number;
  drainLengthM: number;
  wallCoreDrillingCount: number;
  heightWorkHours: number;
  note: string;
};
export type ClimateSystem = {
  id: string;
  name: string;
  type: ClimateSystemType;
  capacityKw: number;
  refrigerant: ClimateRefrigerant;
  refrigerantChargeKg: number;
  additionalRefrigerantKg: number;
  indoorUnitCount: number;
  outdoorUnitCount: number;
  pumpCount: number;
  installationIncluded: boolean;
  commissioningCount: number;
  maintenanceCount: number;
  access: ClimateAccess;
  powerSupplyConfirmed: boolean;
  drainTestConfirmed: boolean;
  leakTestConfirmed: boolean;
  vacuumConfirmed: boolean;
  certifiedOperatorConfirmed: boolean;
  placementReviewed: boolean;
  routes: ClimateRoute[];
};
export type ClimateProject = {
  version: 1;
  mode: ClimateMode;
  objectType: 'apartment' | 'house' | 'commercial';
  workType: 'new' | 'replacement' | 'service';
  locality: string;
  outsideCityKm: number;
  inspectionHours: number;
  systems: ClimateSystem[];
};

const SYSTEM_TYPES = new Set<ClimateSystemType>(['split','multi_split','heat_pump','other']);
const REFRIGERANTS = new Set<ClimateRefrigerant>(['unknown','r32','r410a','r290','other']);
const ACCESS = new Set<ClimateAccess>(['ground','balcony','ladder','lift','rope']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback: string, max = 120): string { return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback; }
function number(value: unknown, max: number): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : 0; return Math.round(Math.max(0, Math.min(max, parsed)) * 100) / 100; }
function integer(value: unknown, max: number): number { return Math.round(number(value, max)); }
function choice<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && allowed.has(value as T) ? value as T : fallback; }

export function readClimateProject(value: unknown): ClimateProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;
  const systems = (Array.isArray(source.systems) ? source.systems : []).slice(0, 100).flatMap((rawSystem, systemIndex) => {
    const system = record(rawSystem); if (!system) return [];
    const routes = (Array.isArray(system.routes) ? system.routes : []).slice(0, 300).flatMap((rawRoute, routeIndex) => {
      const route = record(rawRoute); if (!route) return [];
      return [{ id: text(route.id, `route-${systemIndex}-${routeIndex}`, 64), name: text(route.name, `Traseu ${routeIndex + 1}`, 80), refrigerantLengthM: number(route.refrigerantLengthM, 5_000), drainLengthM: number(route.drainLengthM, 5_000), wallCoreDrillingCount: integer(route.wallCoreDrillingCount, 500), heightWorkHours: number(route.heightWorkHours, 2_000), note: text(route.note, '', 160) }];
    });
    return [{
      id: text(system.id, `system-${systemIndex}`, 64), name: text(system.name, `Sistem ${systemIndex + 1}`, 80),
      type: choice(system.type, SYSTEM_TYPES, 'split'), capacityKw: number(system.capacityKw, 10_000),
      refrigerant: choice(system.refrigerant, REFRIGERANTS, 'unknown'), refrigerantChargeKg: number(system.refrigerantChargeKg, 10_000), additionalRefrigerantKg: number(system.additionalRefrigerantKg, 10_000),
      indoorUnitCount: integer(system.indoorUnitCount, 500), outdoorUnitCount: integer(system.outdoorUnitCount, 500), pumpCount: integer(system.pumpCount, 500),
      installationIncluded: system.installationIncluded !== false, commissioningCount: integer(system.commissioningCount, 500), maintenanceCount: integer(system.maintenanceCount, 1_000),
      access: choice(system.access, ACCESS, 'ground'), powerSupplyConfirmed: system.powerSupplyConfirmed === true, drainTestConfirmed: system.drainTestConfirmed === true,
      leakTestConfirmed: system.leakTestConfirmed === true, vacuumConfirmed: system.vacuumConfirmed === true, certifiedOperatorConfirmed: system.certifiedOperatorConfirmed === true,
      placementReviewed: system.placementReviewed === true,
      routes,
    }];
  });
  return {
    version: 1, mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'house' || source.objectType === 'commercial' ? source.objectType : 'apartment',
    workType: source.workType === 'new' || source.workType === 'service' ? source.workType : 'replacement',
    locality: text(source.locality, 'Chișinău', 80), outsideCityKm: number(source.outsideCityKm, 1_000), inspectionHours: number(source.inspectionHours, 200), systems,
  };
}

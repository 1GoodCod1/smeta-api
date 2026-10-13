export type PlumbingMode = 'simple' | 'professional';
export type PlumbingObjectType = 'apartment' | 'house' | 'commercial';
export type PlumbingWorkType = 'new' | 'replacement' | 'repair';
export type PlumbingZoneType = 'bathroom' | 'toilet' | 'kitchen' | 'technical' | 'other';
export type PlumbingFixtureType =
  | 'toilet_floor'
  | 'toilet_wall'
  | 'bidet'
  | 'basin'
  | 'kitchen_sink'
  | 'bath'
  | 'shower_cabin'
  | 'shower_tray'
  | 'mixer'
  | 'washing_machine'
  | 'dishwasher'
  | 'boiler'
  | 'filter'
  | 'water_meter'
  | 'pump';
export type PlumbingRouteSystem = 'cold' | 'hot' | 'recirculation' | 'drain';
export type PlumbingPipeMaterial = 'ppr' | 'pex' | 'multilayer' | 'copper' | 'pvc' | 'pp' | 'other';
export type PlumbingInstallationType = 'exposed' | 'concealed';
export type PlumbingWallMaterial = 'none' | 'brick' | 'concrete' | 'bca' | 'drywall';

export type PlumbingFixture = {
  id: string;
  type: PlumbingFixtureType;
  count: number;
  includeInstallation: boolean;
  includeConnections: boolean;
  includeMixer: boolean;
  complexity: 'standard' | 'complex';
};

export type PlumbingRoute = {
  id: string;
  system: PlumbingRouteSystem;
  material: PlumbingPipeMaterial;
  diameterMm: number;
  lengthM: number;
  demolitionLengthM: number;
  fittingsCount: number;
  installation: PlumbingInstallationType;
  wallMaterial: PlumbingWallMaterial;
};

export type PlumbingZone = {
  id: string;
  name: string;
  type: PlumbingZoneType;
  fixtures: PlumbingFixture[];
  routes: PlumbingRoute[];
};

export type PlumbingProject = {
  version: 1;
  mode: PlumbingMode;
  objectType: PlumbingObjectType;
  workType: PlumbingWorkType;
  locality: string;
  outsideCityKm: number;
  waterSource: 'central' | 'well';
  sewerType: 'central' | 'septic';
  hotWaterSource: 'central' | 'boiler' | 'gas_boiler';
  includeTesting: boolean;
  includeFlushing: boolean;
  zones: PlumbingZone[];
};

const FIXTURE_TYPES = new Set<PlumbingFixtureType>([
  'toilet_floor', 'toilet_wall', 'bidet', 'basin', 'kitchen_sink', 'bath',
  'shower_cabin', 'shower_tray', 'mixer', 'washing_machine', 'dishwasher',
  'boiler', 'filter', 'water_meter', 'pump',
]);
const ZONE_TYPES = new Set<PlumbingZoneType>(['bathroom', 'toilet', 'kitchen', 'technical', 'other']);
const ROUTE_SYSTEMS = new Set<PlumbingRouteSystem>(['cold', 'hot', 'recirculation', 'drain']);
const PIPE_MATERIALS = new Set<PlumbingPipeMaterial>(['ppr', 'pex', 'multilayer', 'copper', 'pvc', 'pp', 'other']);
const WALL_MATERIALS = new Set<PlumbingWallMaterial>(['none', 'brick', 'concrete', 'bca', 'drywall']);

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown, fallback: string, max = 120): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
}

function number(value: unknown, max: number, integer = false): number {
  const parsed = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const bounded = Math.max(0, Math.min(max, parsed));
  return integer ? Math.round(bounded) : Math.round(bounded * 100) / 100;
}

function choice<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T {
  return typeof value === 'string' && allowed.has(value as T) ? value as T : fallback;
}

export function readPlumbingProject(value: unknown): PlumbingProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;

  const zones = (Array.isArray(source.zones) ? source.zones : []).slice(0, 30).flatMap((rawZone, zoneIndex) => {
    const zone = record(rawZone);
    if (!zone) return [];
    const fixtures = (Array.isArray(zone.fixtures) ? zone.fixtures : []).slice(0, 100).flatMap((rawFixture, fixtureIndex) => {
      const fixture = record(rawFixture);
      if (!fixture) return [];
      return [{
        id: text(fixture.id, `fixture-${zoneIndex}-${fixtureIndex}`, 64),
        type: choice(fixture.type, FIXTURE_TYPES, 'basin'),
        count: number(fixture.count, 100, true),
        includeInstallation: fixture.includeInstallation !== false,
        includeConnections: fixture.includeConnections !== false,
        includeMixer: fixture.includeMixer === true,
        complexity: fixture.complexity === 'complex' ? 'complex' as const : 'standard' as const,
      }];
    });
    const routes = (Array.isArray(zone.routes) ? zone.routes : []).slice(0, 100).flatMap((rawRoute, routeIndex) => {
      const route = record(rawRoute);
      if (!route) return [];
      return [{
        id: text(route.id, `route-${zoneIndex}-${routeIndex}`, 64),
        system: choice(route.system, ROUTE_SYSTEMS, 'cold'),
        material: choice(route.material, PIPE_MATERIALS, 'ppr'),
        diameterMm: number(route.diameterMm, 500),
        lengthM: number(route.lengthM, 5_000),
        demolitionLengthM: number(route.demolitionLengthM, 5_000),
        fittingsCount: number(route.fittingsCount, 10_000, true),
        installation: route.installation === 'concealed' ? 'concealed' as const : 'exposed' as const,
        wallMaterial: choice(route.wallMaterial, WALL_MATERIALS, 'none'),
      }];
    });
    return [{
      id: text(zone.id, `zone-${zoneIndex}`, 64),
      name: text(zone.name, `Zona ${zoneIndex + 1}`, 80),
      type: choice(zone.type, ZONE_TYPES, 'other'),
      fixtures,
      routes,
    }];
  });

  return {
    version: 1,
    mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'house' || source.objectType === 'commercial' ? source.objectType : 'apartment',
    workType: source.workType === 'new' || source.workType === 'repair' ? source.workType : 'replacement',
    locality: text(source.locality, 'Chișinău', 80),
    outsideCityKm: number(source.outsideCityKm, 1_000),
    waterSource: source.waterSource === 'well' ? 'well' : 'central',
    sewerType: source.sewerType === 'septic' ? 'septic' : 'central',
    hotWaterSource: source.hotWaterSource === 'boiler' || source.hotWaterSource === 'gas_boiler'
      ? source.hotWaterSource
      : 'central',
    includeTesting: source.includeTesting !== false,
    includeFlushing: source.includeFlushing === true,
    zones,
  };
}

export const FIXTURE_CONNECTIONS: Record<PlumbingFixtureType, { water: number; drain: number }> = {
  toilet_floor: { water: 1, drain: 1 },
  toilet_wall: { water: 1, drain: 1 },
  bidet: { water: 2, drain: 1 },
  basin: { water: 2, drain: 1 },
  kitchen_sink: { water: 2, drain: 1 },
  bath: { water: 2, drain: 1 },
  shower_cabin: { water: 2, drain: 1 },
  shower_tray: { water: 2, drain: 1 },
  mixer: { water: 0, drain: 0 },
  washing_machine: { water: 1, drain: 1 },
  dishwasher: { water: 1, drain: 1 },
  boiler: { water: 2, drain: 0 },
  filter: { water: 1, drain: 0 },
  water_meter: { water: 1, drain: 0 },
  pump: { water: 1, drain: 0 },
};

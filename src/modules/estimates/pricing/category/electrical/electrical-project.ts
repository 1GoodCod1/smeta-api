export type ElectricalMode = 'simple' | 'professional';
export type ElectricalRoomType = 'kitchen' | 'bathroom' | 'bedroom' | 'living' | 'hallway' | 'technical' | 'office' | 'other';
export type ElectricalDeviceType = 'socket' | 'switch' | 'light' | 'junction_box' | 'internet_tv' | 'cooktop' | 'oven' | 'boiler' | 'air_conditioner' | 'washing_machine' | 'dishwasher' | 'pump' | 'ev_charger' | 'other';

export type ElectricalDevice = {
  id: string;
  type: ElectricalDeviceType;
  count: number;
  includeInstallation: boolean;
  dedicatedLine: boolean;
  powerKw: number;
};

export type ElectricalRoom = {
  id: string;
  name: string;
  type: ElectricalRoomType;
  devices: ElectricalDevice[];
};

export type ElectricalCircuit = {
  id: string;
  name: string;
  roomId: string;
  purpose: 'sockets' | 'lighting' | 'dedicated' | 'other';
  phase: 'unknown' | 'l1' | 'l2' | 'l3' | 'three_phase';
  cableType: string;
  cableCores: number;
  cableSectionMm2: number;
  lengthM: number;
  demolitionLengthM: number;
  chasingLengthM: number;
  wallMaterial: 'none' | 'brick' | 'concrete' | 'bca' | 'drywall';
};

export type ElectricalProject = {
  version: 1;
  mode: ElectricalMode;
  objectType: 'apartment' | 'house' | 'commercial';
  workType: 'new' | 'replacement' | 'repair';
  scope: 'internal' | 'new_connection' | 'power_increase';
  locality: string;
  outsideCityKm: number;
  supplyType: 'unknown' | 'single_phase' | 'three_phase';
  contractedPowerKw: number;
  measuredCableLengthM: number;
  measuredChasingLengthM: number;
  demolitionLengthM: number;
  coreDrillingCount: number;
  panelCount: number;
  panelModules: number;
  stabilizerCount: number;
  groundingCount: number;
  includeTesting: boolean;
  includeDocumentation: boolean;
  rooms: ElectricalRoom[];
  circuits: ElectricalCircuit[];
};

const ROOM_TYPES = new Set<ElectricalRoomType>(['kitchen', 'bathroom', 'bedroom', 'living', 'hallway', 'technical', 'office', 'other']);
const DEVICE_TYPES = new Set<ElectricalDeviceType>(['socket', 'switch', 'light', 'junction_box', 'internet_tv', 'cooktop', 'oven', 'boiler', 'air_conditioner', 'washing_machine', 'dishwasher', 'pump', 'ev_charger', 'other']);
const PURPOSES = new Set<ElectricalCircuit['purpose']>(['sockets', 'lighting', 'dedicated', 'other']);
const PHASES = new Set<ElectricalCircuit['phase']>(['unknown', 'l1', 'l2', 'l3', 'three_phase']);
const WALLS = new Set<ElectricalCircuit['wallMaterial']>(['none', 'brick', 'concrete', 'bca', 'drywall']);

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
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

export function readElectricalProject(value: unknown): ElectricalProject | null {
  const source = record(value);
  if (!source || source.version !== 1) return null;

  const rooms = (Array.isArray(source.rooms) ? source.rooms : []).slice(0, 50).flatMap((rawRoom, roomIndex) => {
    const room = record(rawRoom);
    if (!room) return [];
    const devices = (Array.isArray(room.devices) ? room.devices : []).slice(0, 150).flatMap((rawDevice, deviceIndex) => {
      const device = record(rawDevice);
      if (!device) return [];
      return [{
        id: text(device.id, `device-${roomIndex}-${deviceIndex}`, 64),
        type: choice(device.type, DEVICE_TYPES, 'socket'),
        count: number(device.count, 500, true),
        includeInstallation: device.includeInstallation !== false,
        dedicatedLine: device.dedicatedLine === true,
        powerKw: number(device.powerKw, 1_000),
      }];
    });
    return [{ id: text(room.id, `room-${roomIndex}`, 64), name: text(room.name, `Camera ${roomIndex + 1}`, 80), type: choice(room.type, ROOM_TYPES, 'other'), devices }];
  });

  const circuits = (Array.isArray(source.circuits) ? source.circuits : []).slice(0, 300).flatMap((rawCircuit, circuitIndex) => {
    const circuit = record(rawCircuit);
    if (!circuit) return [];
    return [{
      id: text(circuit.id, `circuit-${circuitIndex}`, 64),
      name: text(circuit.name, `Circuit ${circuitIndex + 1}`, 80),
      roomId: text(circuit.roomId, '', 64),
      purpose: choice(circuit.purpose, PURPOSES, 'other'),
      phase: choice(circuit.phase, PHASES, 'unknown'),
      cableType: text(circuit.cableType, '', 40),
      cableCores: number(circuit.cableCores, 12, true),
      cableSectionMm2: number(circuit.cableSectionMm2, 300),
      lengthM: number(circuit.lengthM, 20_000),
      demolitionLengthM: number(circuit.demolitionLengthM, 20_000),
      chasingLengthM: number(circuit.chasingLengthM, 20_000),
      wallMaterial: choice(circuit.wallMaterial, WALLS, 'none'),
    }];
  });

  return {
    version: 1,
    mode: source.mode === 'professional' ? 'professional' : 'simple',
    objectType: source.objectType === 'house' || source.objectType === 'commercial' ? source.objectType : 'apartment',
    workType: source.workType === 'new' || source.workType === 'repair' ? source.workType : 'replacement',
    scope: source.scope === 'new_connection' || source.scope === 'power_increase' ? source.scope : 'internal',
    locality: text(source.locality, 'Chișinău', 80),
    outsideCityKm: number(source.outsideCityKm, 1_000),
    supplyType: source.supplyType === 'single_phase' || source.supplyType === 'three_phase' ? source.supplyType : 'unknown',
    contractedPowerKw: number(source.contractedPowerKw, 10_000),
    measuredCableLengthM: number(source.measuredCableLengthM, 20_000),
    measuredChasingLengthM: number(source.measuredChasingLengthM, 20_000),
    demolitionLengthM: number(source.demolitionLengthM, 20_000),
    coreDrillingCount: number(source.coreDrillingCount, 1_000, true),
    panelCount: number(source.panelCount, 100, true),
    panelModules: number(source.panelModules, 2_000, true),
    stabilizerCount: number(source.stabilizerCount, 100, true),
    groundingCount: number(source.groundingCount, 100, true),
    includeTesting: source.includeTesting !== false,
    includeDocumentation: source.includeDocumentation === true,
    rooms,
    circuits,
  };
}

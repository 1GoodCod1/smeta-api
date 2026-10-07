import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';

const FIELDS_BY_MODULE = {
  diagnostic_hw: [
    'desktopDiagnosticCount',
    'laptopDiagnosticCount',
    'serverDiagnosticCount',
    'peripheralDiagnosticCount',
  ],
  core_components: ['cpuCount', 'motherboardCount', 'ramModuleCount', 'gpuCount'],
  storage_components: ['nvmeSsdCount', 'sataSsdCount', 'hddCount', 'externalDriveCount'],
  power_case: ['psuCount', 'caseCount'],
  cooling: ['cpuCoolerCount', 'caseFanCount', 'thermalPasteCount'],
  peripherals: ['monitorCount', 'keyboardMouseSetCount', 'printerCount', 'upsCount'],
  network_equipment: ['routerCount', 'switchCount', 'accessPointCount', 'networkAdapterCount'],
  assembly: ['desktopAssemblyCount', 'workstationAssemblyCount'],
  component_installation: [
    'cpuInstallCount',
    'motherboardInstallCount',
    'ramInstallCount',
    'gpuInstallCount',
    'storageInstallCount',
    'psuInstallCount',
    'coolingInstallCount',
  ],
  repair: ['simpleRepairCount', 'boardRepairCount', 'complexRepairCount', 'replacementPartsCost'],
  maintenance: ['desktopCleaningCount', 'laptopCleaningCount', 'serverCleaningCount'],
  firmware_testing: ['biosUpdateCount', 'stressTestCount'],
  software: [
    'osInstallCount',
    'driverSetupCount',
    'dataMigrationCount',
    'backupSetupCount',
    'softwareLicensesCost',
  ],
  data_recovery: ['logicRecoveryCount', 'damagedDriveRecoveryCount', 'labRecoveryCount'],
  logistics: ['itEquipmentLogisticsCost'],
} as const;

function positiveNumber(
  record: Record<string, unknown> | null | undefined,
  key: string,
): number {
  const value = readNumber(record, key);
  return value != null && value > 0 ? value : 0;
}

function enabledModules(record: Record<string, unknown> | null | undefined): ReadonlySet<string> {
  const raw = record?.enabledWorkModules;
  return new Set(Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []);
}

export function deriveItHardwareMeasurements(
  _plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const enabled = enabledModules(diagnostic);

  for (const [moduleKey, fieldKeys] of Object.entries(FIELDS_BY_MODULE)) {
    const active = enabled.has(moduleKey);
    for (const fieldKey of fieldKeys) {
      measurements[fieldKey] = active ? positiveNumber(diagnostic, fieldKey) : 0;
    }
  }

  return measurements;
}

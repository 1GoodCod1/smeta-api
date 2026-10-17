import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type ItCustomerType = 'private' | 'business';
export type ItServiceLocation = 'workshop' | 'on_site' | 'remote';
export type ItDeviceType = 'desktop' | 'laptop' | 'workstation' | 'server' | 'nas' | 'network' | 'monitor' | 'printer' | 'mobile' | 'other';
export type ItEquipmentType = 'whole_device' | 'cpu' | 'motherboard' | 'ram' | 'gpu' | 'nvme' | 'sata_ssd' | 'hdd' | 'psu' | 'case' | 'cooling' | 'monitor' | 'peripheral' | 'printer' | 'ups' | 'router' | 'firewall' | 'switch' | 'access_point' | 'controller' | 'rack' | 'patch_panel' | 'network_cable' | 'fiber_cable' | 'data_outlet' | 'patch_cord' | 'sfp' | 'license' | 'other';
export type ItEquipmentUnit = 'buc' | 'm';
export type ItEquipmentSource = 'provider' | 'client';
export type ItEquipmentCondition = 'new' | 'refurbished' | 'used' | 'client_owned';
export type ItCurrency = 'MDL' | 'EUR' | 'USD' | 'RON';
export type ItPricingMode = 'markup' | 'fixed';
export type ItServiceType = 'diagnostic' | 'assembly' | 'component_installation' | 'configuration' | 'bios' | 'testing' | 'os_install' | 'drivers' | 'data_migration' | 'backup' | 'repair' | 'maintenance' | 'data_recovery' | 'network' | 'onsite' | 'delivery' | 'data_wipe' | 'recycling' | 'other';
export type ItServiceUnit = 'buc' | 'ore' | 'MDL';
export type ItLicenseStatus = 'not_applicable' | 'included' | 'client_license' | 'subscription' | 'not_included';
export type ItBackupStatus = 'confirmed' | 'not_required' | 'customer_responsibility' | 'not_confirmed';

export type ItEquipmentLine = {
  id: string;
  type: ItEquipmentType;
  name: string;
  brand: string;
  model: string;
  sku: string;
  serial: string;
  source: ItEquipmentSource;
  condition: ItEquipmentCondition;
  unit: ItEquipmentUnit;
  quantity: number;
  supplier: string;
  purchaseCurrency: ItCurrency;
  purchaseUnitPrice: number;
  exchangeRate: number;
  pricingMode: ItPricingMode;
  markupPct: number;
  saleUnitPriceMdl: number;
  warrantyMonths: number;
};

export type ItServiceLine = {
  id: string;
  type: ItServiceType;
  description: string;
  unit: ItServiceUnit;
  quantity: number;
  unitPriceMdl: number;
};

export type ItDevice = {
  id: string;
  name: string;
  type: ItDeviceType;
  owner: ItEquipmentSource;
  brand: string;
  model: string;
  serial: string;
  notes: string;
  licenseStatus: ItLicenseStatus;
  compatibilityConfirmed: boolean;
  powerSizingConfirmed: boolean;
  networkTestingConfirmed: boolean;
  repairApproved: boolean;
  equipment: ItEquipmentLine[];
  services: ItServiceLine[];
};

export type ItProject = {
  version: 1;
  customerType: ItCustomerType;
  serviceLocation: ItServiceLocation;
  locality: string;
  quoteValidDays: number;
  defaultCurrency: ItCurrency;
  defaultExchangeRate: number;
  dataAccessAuthorized: boolean;
  backupStatus: ItBackupStatus;
  dataRetentionDays: number;
  deleteTemporaryData: boolean;
  credentialsTransferredSeparately: boolean;
  serialsRecorded: boolean;
  functionalTestCompleted: boolean;
  licensesDelivered: boolean;
  warrantyDocumentsDelivered: boolean;
  acceptanceConfirmed: boolean;
  devices: ItDevice[];
  generalServices: ItServiceLine[];
};

const DEVICE_TYPES = new Set<ItDeviceType>(['desktop','laptop','workstation','server','nas','network','monitor','printer','mobile','other']);
const EQUIPMENT_TYPES = new Set<ItEquipmentType>(['whole_device','cpu','motherboard','ram','gpu','nvme','sata_ssd','hdd','psu','case','cooling','monitor','peripheral','printer','ups','router','firewall','switch','access_point','controller','rack','patch_panel','network_cable','fiber_cable','data_outlet','patch_cord','sfp','license','other']);
const EQUIPMENT_UNITS = new Set<ItEquipmentUnit>(['buc','m']);
const CONDITIONS = new Set<ItEquipmentCondition>(['new','refurbished','used','client_owned']);
const CURRENCIES = new Set<ItCurrency>(['MDL','EUR','USD','RON']);
const SERVICE_TYPES = new Set<ItServiceType>(['diagnostic','assembly','component_installation','configuration','bios','testing','os_install','drivers','data_migration','backup','repair','maintenance','data_recovery','network','onsite','delivery','data_wipe','recycling','other']);
const SERVICE_UNITS = new Set<ItServiceUnit>(['buc','ore','MDL']);
const LICENSE_STATUSES = new Set<ItLicenseStatus>(['not_applicable','included','client_license','subscription','not_included']);
const BACKUP_STATUSES = new Set<ItBackupStatus>(['confirmed','not_required','customer_responsibility','not_confirmed']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 160): string { return typeof value === 'string' ? value.trim().slice(0, max) || fallback : fallback; }
function number(value: unknown, max: number, fallback = 0): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : fallback; return Math.round(Math.max(0, Math.min(max, parsed)) * 100) / 100; }
function integer(value: unknown, max: number, fallback = 0): number { return Math.round(number(value, max, fallback)); }
function choice<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && allowed.has(value as T) ? value as T : fallback; }

function readEquipment(value: unknown, index: number): ItEquipmentLine | null {
  const source = record(value); if (!source) return null;
  const purchaseCurrency = choice(source.purchaseCurrency, CURRENCIES, 'MDL');
  return {
    id: text(source.id, `equipment-${index}`, 64), type: choice(source.type, EQUIPMENT_TYPES, 'other'), name: text(source.name, '', 120),
    brand: text(source.brand, '', 80), model: text(source.model, '', 120), sku: text(source.sku, '', 100), serial: text(source.serial, '', 120),
    source: source.source === 'client' ? 'client' : 'provider', condition: choice(source.condition, CONDITIONS, source.source === 'client' ? 'client_owned' : 'new'),
    unit: choice(source.unit, EQUIPMENT_UNITS, ['network_cable','fiber_cable'].includes(String(source.type)) ? 'm' : 'buc'),
    quantity: number(source.quantity, 10_000), supplier: text(source.supplier, '', 120), purchaseCurrency,
    purchaseUnitPrice: number(source.purchaseUnitPrice, 100_000_000), exchangeRate: number(source.exchangeRate, 10_000, purchaseCurrency === 'MDL' ? 1 : 0),
    pricingMode: source.pricingMode === 'fixed' ? 'fixed' : 'markup', markupPct: number(source.markupPct, 500),
    saleUnitPriceMdl: number(source.saleUnitPriceMdl, 100_000_000), warrantyMonths: integer(source.warrantyMonths, 240),
  };
}

function readService(value: unknown, index: number): ItServiceLine | null {
  const source = record(value); if (!source) return null;
  return {
    id: text(source.id, `service-${index}`, 64), type: choice(source.type, SERVICE_TYPES, 'other'), description: text(source.description, '', 160),
    unit: choice(source.unit, SERVICE_UNITS, 'buc'), quantity: number(source.quantity, 1_000_000), unitPriceMdl: number(source.unitPriceMdl, 100_000_000),
  };
}

export function readItProject(value: unknown): ItProject | null {
  const source = record(value); if (!source || source.version !== 1) return null;
  const devices = (Array.isArray(source.devices) ? source.devices : []).slice(0, 200).flatMap((raw, index) => {
    const device = record(raw); if (!device) return [];
    const equipment = (Array.isArray(device.equipment) ? device.equipment : []).slice(0, 300).flatMap((item, itemIndex) => {
      const parsed = readEquipment(item, itemIndex); return parsed ? [parsed] : [];
    });
    const services = (Array.isArray(device.services) ? device.services : []).slice(0, 300).flatMap((item, itemIndex) => {
      const parsed = readService(item, itemIndex); return parsed ? [parsed] : [];
    });
    return [{
      id: text(device.id, `device-${index}`, 64), name: text(device.name, `Echipament ${index + 1}`, 100), type: choice(device.type, DEVICE_TYPES, 'other'),
      owner: device.owner === 'provider' ? 'provider' as const : 'client' as const, brand: text(device.brand, '', 80), model: text(device.model, '', 120), serial: text(device.serial, '', 120),
      notes: text(device.notes, '', 500), licenseStatus: choice(device.licenseStatus, LICENSE_STATUSES, 'not_applicable'),
      compatibilityConfirmed: device.compatibilityConfirmed === true, powerSizingConfirmed: device.powerSizingConfirmed === true,
      networkTestingConfirmed: device.networkTestingConfirmed === true, repairApproved: device.repairApproved === true,
      equipment, services,
    }];
  });
  const generalServices = (Array.isArray(source.generalServices) ? source.generalServices : []).slice(0, 300).flatMap((item, index) => {
    const parsed = readService(item, index); return parsed ? [parsed] : [];
  });
  return {
    version: 1, customerType: source.customerType === 'business' ? 'business' : 'private',
    serviceLocation: source.serviceLocation === 'on_site' || source.serviceLocation === 'remote' ? source.serviceLocation : 'workshop',
    locality: text(source.locality, 'Chișinău', 80), quoteValidDays: integer(source.quoteValidDays, 365, 7),
    defaultCurrency: choice(source.defaultCurrency, CURRENCIES, 'MDL'), defaultExchangeRate: number(source.defaultExchangeRate, 10_000, 1),
    dataAccessAuthorized: source.dataAccessAuthorized === true, backupStatus: choice(source.backupStatus, BACKUP_STATUSES, 'not_confirmed'),
    dataRetentionDays: integer(source.dataRetentionDays, 3650), deleteTemporaryData: source.deleteTemporaryData !== false,
    credentialsTransferredSeparately: source.credentialsTransferredSeparately === true, serialsRecorded: source.serialsRecorded === true,
    functionalTestCompleted: source.functionalTestCompleted === true, licensesDelivered: source.licensesDelivered === true,
    warrantyDocumentsDelivered: source.warrantyDocumentsDelivered === true, acceptanceConfirmed: source.acceptanceConfirmed === true,
    devices, generalServices,
  };
}

export function equipmentSaleUnitMdl(item: ItEquipmentLine): number {
  if (item.source === 'client') return 0;
  if (item.pricingMode === 'fixed') return item.saleUnitPriceMdl;
  const rate = item.purchaseCurrency === 'MDL' ? 1 : item.exchangeRate;
  return Math.round(item.purchaseUnitPrice * rate * (1 + item.markupPct / 100) * 100) / 100;
}

const SERVICE_STAGE: Record<ItServiceType, { stage: string; module: string; ro: string; ru: string }> = {
  diagnostic: { stage: 'diagnostic', module: 'diagnostic_hw', ro: 'Diagnosticare', ru: 'Диагностика' },
  assembly: { stage: 'asamblare', module: 'assembly', ro: 'Asamblare', ru: 'Сборка' },
  component_installation: { stage: 'upgrade', module: 'component_installation', ro: 'Montaj componentă', ru: 'Установка компонента' },
  configuration: { stage: 'testare', module: 'firmware_testing', ro: 'Configurare', ru: 'Настройка' },
  bios: { stage: 'testare', module: 'firmware_testing', ro: 'Actualizare BIOS / UEFI', ru: 'Обновление BIOS / UEFI' },
  testing: { stage: 'testare', module: 'firmware_testing', ro: 'Testare și verificare', ru: 'Тестирование и проверка' },
  os_install: { stage: 'software', module: 'software', ro: 'Instalare sistem de operare', ru: 'Установка операционной системы' },
  drivers: { stage: 'software', module: 'software', ro: 'Drivere și actualizări', ru: 'Драйверы и обновления' },
  data_migration: { stage: 'software', module: 'software', ro: 'Migrare date', ru: 'Перенос данных' },
  backup: { stage: 'software', module: 'software', ro: 'Configurare backup', ru: 'Настройка резервного копирования' },
  repair: { stage: 'reparatie', module: 'repair', ro: 'Reparație hardware', ru: 'Ремонт оборудования' },
  maintenance: { stage: 'mentenanta', module: 'maintenance', ro: 'Mentenanță', ru: 'Обслуживание' },
  data_recovery: { stage: 'recuperare', module: 'data_recovery', ro: 'Recuperare date', ru: 'Восстановление данных' },
  network: { stage: 'echipamente_retea', module: 'network_equipment', ro: 'Configurare rețea', ru: 'Настройка сети' },
  onsite: { stage: 'logistica', module: 'logistics', ro: 'Deplasare la client', ru: 'Выезд к клиенту' },
  delivery: { stage: 'logistica', module: 'logistics', ro: 'Livrare și manipulare', ru: 'Доставка и обработка' },
  data_wipe: { stage: 'software', module: 'software', ro: 'Ștergere securizată a datelor', ru: 'Безопасное удаление данных' },
  recycling: { stage: 'logistica', module: 'logistics', ro: 'Predare pentru reciclare', ru: 'Передача на переработку' },
  other: { stage: 'reparatie', module: 'repair', ro: 'Alt serviciu IT', ru: 'Другая IT-услуга' },
};

export function buildItProjectPricingRules(measurements: MeasurementMap, project: ItProject): BlueprintPricingRule[] {
  const next: BlueprintPricingRule[] = [];
  let line = 0;
  const add = (rule: BlueprintPricingRule, quantity: number) => { const key = `itProjectLine${line++}`; measurements[key] = quantity; next.push({ ...rule, qtyKey: key, priceKey: `it-project#${key}` }); };
  for (const device of project.devices) {
    for (const item of device.equipment) {
      if (item.quantity <= 0 || item.source === 'client') continue;
      const model = [item.brand, item.model || item.name].filter(Boolean).join(' ');
      const suffix = device.name ? ` — ${device.name}` : '';
      const serial = item.serial ? `, SN ${item.serial}` : '';
      const warrantyRo = item.warrantyMonths > 0 ? `, garanție ${item.warrantyMonths} luni` : '';
      const warrantyRu = item.warrantyMonths > 0 ? `, гарантия ${item.warrantyMonths} мес.` : '';
      add({ stageCode: 'echipamente_it', description: `${model || 'Echipament IT'}${serial}${warrantyRo}${suffix}`, descriptionRu: `${model || 'IT-оборудование'}${serial}${warrantyRu}${suffix}`, unit: item.unit, qtyKey: '', unitPrice: equipmentSaleUnitMdl(item), kind: 'material', moduleKey: 'equipment_catalog' }, item.quantity);
    }
    for (const service of device.services) {
      if (service.quantity <= 0) continue;
      const meta = SERVICE_STAGE[service.type]; const description = service.description || meta.ro; const descriptionRu = service.description || meta.ru;
      const deviceLabel = [device.name, [device.brand, device.model].filter(Boolean).join(' '), device.serial ? `SN ${device.serial}` : ''].filter(Boolean).join(' · ');
      add({ stageCode: meta.stage, description: `${description} — ${deviceLabel}`, descriptionRu: `${descriptionRu} — ${deviceLabel}`, unit: service.unit, qtyKey: '', unitPrice: service.unitPriceMdl, kind: 'labor', moduleKey: meta.module }, service.quantity);
    }
  }
  for (const service of project.generalServices) {
    if (service.quantity <= 0) continue;
    const meta = SERVICE_STAGE[service.type];
    add({ stageCode: meta.stage, description: service.description || meta.ro, descriptionRu: service.description || meta.ru, unit: service.unit, qtyKey: '', unitPrice: service.unitPriceMdl, kind: 'labor', moduleKey: meta.module }, service.quantity);
  }
  return next;
}

/** @deprecated Structured IT rows replace the legacy catalogue; prefer buildItProjectPricingRules. */
export function appendItProjectPricing(measurements: MeasurementMap, rules: BlueprintPricingRule[], project: ItProject): BlueprintPricingRule[] {
  return [...rules, ...buildItProjectPricingRules(measurements, project)];
}

export function itProjectModules(project: ItProject): string[] {
  const modules = new Set<string>();
  if (project.devices.some((device) => device.equipment.some((item) => item.source === 'provider' && item.quantity > 0))) modules.add('equipment_catalog');
  for (const service of [...project.devices.flatMap((device) => device.services), ...project.generalServices]) if (service.quantity > 0) modules.add(SERVICE_STAGE[service.type].module);
  return [...modules];
}

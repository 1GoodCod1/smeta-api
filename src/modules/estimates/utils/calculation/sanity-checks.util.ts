import type { MeasurementMap } from '../../pricing/pricing-engine.service';
import type { EstimateBlueprintConfig } from '../../../../../prisma/estimates/estimate-blueprint-config.types';
import { readPlumbingProject } from '../../pricing/category/plumbing/plumbing-project';
import { readElectricalProject } from '../../pricing/category/electrical/electrical-project';
import { readFinishingProject } from '../../pricing/category/finishing/finishing-project';
import { aggregateFacadeDowelQty, effectiveFacadeAreas, readFacadeProject, repeatedFacadeQuantities } from '../../pricing/category/facade/facade-project';
import { readClimateProject } from '../../pricing/category/climate/climate-project';
import { equipmentSaleUnitMdl, readItProject } from '../../pricing/category/it-hardware/it-hardware-project';
import { readWebProject } from '../../pricing/category/it-web/web-project';
import { readConstructionProject } from '../../pricing/category/constructii/construction-project';
import { readRoofProject, roofItemQuantity, roofZoneArea } from '../../pricing/category/roofing/roof-project';
import { joineryArea, joineryDripLength, joinerySealingLength, joinerySillLength, joinerySlopeArea, readWindowsDoorsProject } from '../../pricing/category/windows-doors/windows-doors-project';
import { readSolarProject, solarStringValues } from '../../pricing/category/solar/solar-project';
import { PAVING_MODULE_FIELDS, pavingProjectModules, readPavingProject, repeatedPavingQuantities } from '../../pricing/category/pavaj/paving-project';

export type SanityWarningSeverity = 'info' | 'warning';

export type SanityWarningParams = Record<string, string | number>;

export type SanityWarning = {
  key: string;
  severity: SanityWarningSeverity;
  message: string;
  params?: SanityWarningParams;
};

// The message is Romanian and stays the fallback; params let the client re-render the
// same warning in its own language, keyed on the check key.
type CheckResult = string | { message: string; params: SanityWarningParams };

type Check = {
  key: string;
  severity: SanityWarningSeverity;
  test: (
    m: MeasurementMap,
    diagnostic: Record<string, unknown>,
    config?: EstimateBlueprintConfig | null,
  ) => CheckResult | null;
};

// These categories list their own enabled-but-empty modules with richer per-module
// quantity keys; the generic check below would report the same modules twice.
const CATEGORIES_WITH_OWN_MODULE_QUANTITY_CHECK = new Set([
  'it-hardware',
  'pavaj',
]);

function readEnabledModules(d: Record<string, unknown>): string[] | null {
  const pavingProject = readPavingProject(d.pavingProject);
  if (pavingProject) return pavingProjectModules(pavingProject);
  const raw = d.enabledWorkModules;
  if (!Array.isArray(raw)) return null;
  return raw.filter((key): key is string => typeof key === 'string');
}

const CHECKS_BY_SLUG: Record<string, Check[]> = {
  elektrika: [
    {
      key: 'electricalProjectHasNoRooms',
      severity: 'warning',
      test: (_m, d) => {
        const project = readElectricalProject(d.electricalProject);
        return project && project.rooms.length === 0 ? 'Adăugați cel puțin o încăpere.' : null;
      },
    },
    {
      key: 'electricalEmptyRoom',
      severity: 'warning',
      test: (_m, d) => {
        const empty = readElectricalProject(d.electricalProject)?.rooms.filter((room) => room.devices.length === 0) ?? [];
        return empty.length ? { message: `Încăperi fără puncte: ${empty.map((room) => room.name).join(', ')}.`, params: { rooms: empty.map((room) => room.name).join(', ') } } : null;
      },
    },
    {
      key: 'electricalPointsWithoutCable',
      severity: 'warning',
      test: (m, d) => readElectricalProject(d.electricalProject) && (m.electricPoints ?? 0) > 0 && (m.cableLengthM ?? 0) <= 0
        ? 'Sunt puncte electrice, dar lungimea măsurată a cablului este 0.' : null,
    },
    {
      key: 'electricalCircuitIncomplete',
      severity: 'warning',
      test: (_m, d) => {
        const project = readElectricalProject(d.electricalProject);
        if (!project || project.circuits.length === 0) return null;
        const count = project.circuits.filter((circuit) => circuit.lengthM <= 0 || circuit.cableSectionMm2 <= 0 || !circuit.cableType).length;
        return count ? { message: `Circuite fără lungime, tip sau secțiune confirmată: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'electricalPanelModulesWithoutPanel',
      severity: 'warning',
      test: (_m, d) => {
        const project = readElectricalProject(d.electricalProject);
        return project && project.panelModules > 0 && project.panelCount <= 0 ? 'Sunt indicate module de tablou, dar numărul tablourilor este 0.' : null;
      },
    },
    {
      key: 'electricalDeclaredLoadExceedsContract',
      severity: 'warning',
      test: (m) => (m.electricalContractedPowerKw ?? 0) > 0 && (m.electricalDeclaredLoadKw ?? 0) > (m.electricalContractedPowerKw ?? 0)
        ? { message: 'Puterea însumată a receptoarelor depășește puterea contractată. Verificați simultaneitatea și proiectul.', params: { declared: m.electricalDeclaredLoadKw, contracted: m.electricalContractedPowerKw } }
        : null,
    },
    {
      key: 'electricalOperatorScopeReview',
      severity: 'info',
      test: (_m, d) => {
        const project = readElectricalProject(d.electricalProject);
        return project && project.scope !== 'internal' ? 'Racordarea nouă sau majorarea puterii necesită condițiile și actele operatorului de rețea.' : null;
      },
    },
  ],
  santehnika: [
    {
      key: 'plumbingProjectHasNoZones',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPlumbingProject(d.plumbingProject);
        return project && project.zones.length === 0
          ? 'Adăugați cel puțin o încăpere sau zonă sanitară.'
          : null;
      },
    },
    {
      key: 'plumbingEmptyZone',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPlumbingProject(d.plumbingProject);
        const empty = project?.zones.filter((zone) => zone.fixtures.length === 0 && zone.routes.length === 0) ?? [];
        return empty.length
          ? { message: `Zone fără obiecte sau trasee: ${empty.map((zone) => zone.name).join(', ')}.`, params: { zones: empty.map((zone) => zone.name).join(', ') } }
          : null;
      },
    },
    {
      key: 'plumbingWaterConnectionsWithoutRoute',
      severity: 'warning',
      test: (m, d) => readPlumbingProject(d.plumbingProject)
        && (m.detailedWaterConnectionCount ?? 0) > 0
        && (m.detailedPipeLengthM ?? 0) <= 0
        ? 'Sunt puncte de apă, dar nu este introdus niciun traseu de alimentare.'
        : null,
    },
    {
      key: 'plumbingDrainConnectionsWithoutRoute',
      severity: 'warning',
      test: (m, d) => readPlumbingProject(d.plumbingProject)
        && (m.detailedDrainConnectionCount ?? 0) > 0
        && (m.detailedDrainLengthM ?? 0) <= 0
        ? 'Sunt racorduri de canalizare, dar nu este introdus niciun traseu de canalizare.'
        : null,
    },
    {
      key: 'plumbingRouteMissingDiameter',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPlumbingProject(d.plumbingProject);
        const count = project?.zones.flatMap((zone) => zone.routes)
          .filter((route) => route.lengthM > 0 && route.diameterMm <= 0).length ?? 0;
        return count > 0
          ? { message: `Trasee fără diametru confirmat: ${count}.`, params: { count } }
          : null;
      },
    },
    {
      key: 'plumbingMeterRequiresOperatorCheck',
      severity: 'info',
      test: (m) => (m.waterMeterCount ?? 0) > 0
        ? 'Pentru contor verificați cerințele operatorului, sigilarea și aprobările necesare.'
        : null,
    },
    {
      key: 'plumbingWellOrSepticNeedsManualReview',
      severity: 'info',
      test: (_m, d) => {
        const project = readPlumbingProject(d.plumbingProject);
        return project && (project.waterSource === 'well' || project.sewerType === 'septic')
          ? 'Sursa autonomă de apă sau fosa septică necesită verificarea manuală a schemei și echipamentelor.'
          : null;
      },
    },
  ],
  clima: [
    {
      key: 'climateProjectHasNoSystems',
      severity: 'warning',
      test: (_m, d) => {
        const project = readClimateProject(d.climateProject);
        return project && project.systems.length === 0 ? 'Adăugați cel puțin un sistem de climatizare.' : null;
      },
    },
    {
      key: 'climateEmptySystem',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => !system.installationIncluded && system.commissioningCount <= 0 && system.maintenanceCount <= 0 && system.pumpCount <= 0 && system.additionalRefrigerantKg <= 0 && !system.routes.some((route) => route.refrigerantLengthM > 0 || route.drainLengthM > 0 || route.wallCoreDrillingCount > 0 || route.heightWorkHours > 0)) ?? [];
        return systems.length ? { message: `Sisteme fără lucrări: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateCapacityMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && system.capacityKw <= 0) ?? [];
        return systems.length ? { message: `Puterea selectată nu este indicată: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateUnitConfigurationInvalid',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && (
          (system.type === 'split' && (system.indoorUnitCount !== 1 || system.outdoorUnitCount !== 1)) ||
          (system.type === 'multi_split' && (system.indoorUnitCount < 2 || system.outdoorUnitCount < 1)) ||
          (system.type === 'heat_pump' && (system.indoorUnitCount < 1 || system.outdoorUnitCount < 1))
        )) ?? [];
        return systems.length ? { message: `Configurația unităților necesită verificare: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateRouteMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && !system.routes.some((route) => route.refrigerantLengthM > 0)) ?? [];
        return systems.length ? { message: `Lipsește lungimea traseului frigorific: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateDrainMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && system.indoorUnitCount > 0 && !system.routes.some((route) => route.drainLengthM > 0) && system.pumpCount <= 0) ?? [];
        return systems.length ? { message: `Nu este indicat drenajul condensului: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateCommissioningMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && system.commissioningCount <= 0) ?? [];
        return systems.length ? { message: `Nu este inclusă punerea în funcțiune: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateRefrigerantUnknown',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && system.refrigerant === 'unknown') ?? [];
        return systems.length ? { message: `Agentul frigorific nu este indicat: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateCertifiedOperatorMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => ['r32','r410a'].includes(system.refrigerant) && !system.certifiedOperatorConfirmed) ?? [];
        return systems.length ? { message: `Nu este confirmat operatorul atestat pentru gaze F: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateCommissioningChecksIncomplete',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.commissioningCount > 0 && (!system.leakTestConfirmed || !system.vacuumConfirmed)) ?? [];
        return systems.length ? { message: `Lipsesc confirmările de etanșeitate sau vacuumare: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateDrainTestMissing',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => (system.pumpCount > 0 || system.routes.some((route) => route.drainLengthM > 0)) && !system.drainTestConfirmed) ?? [];
        return systems.length ? { message: `Testul drenajului nu este confirmat: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climatePlacementReviewMissing',
      severity: 'info',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && !system.placementReviewed) ?? [];
        return systems.length ? { message: `Nu sunt verificate amplasarea unității exterioare și necesitatea aprobărilor: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climatePowerSupplyUnconfirmed',
      severity: 'info',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => system.installationIncluded && !system.powerSupplyConfirmed) ?? [];
        return systems.length ? { message: `Alimentarea și protecția electrică nu sunt confirmate: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
    {
      key: 'climateHeightAccessIncomplete',
      severity: 'warning',
      test: (_m, d) => {
        const systems = readClimateProject(d.climateProject)?.systems.filter((system) => ['lift','rope'].includes(system.access) && !system.routes.some((route) => route.heightWorkHours > 0)) ?? [];
        return systems.length ? { message: `Accesul la înălțime este selectat fără ore de lucru: ${systems.map((system) => system.name).join(', ')}.`, params: { systems: systems.map((system) => system.name).join(', ') } } : null;
      },
    },
  ],
  'panouri-solare': [
    {
      key: 'solarProjectEmpty', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject); return p && !p.panels.length && !p.inverters.length && !p.batteries.length && !p.workItems.length ? 'Adăugați panouri, invertoare, acumulatori sau lucrări în proiect.' : null; },
    },
    {
      key: 'solarPanelSpecificationMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject); if(!p)return null;const count=p.panels.filter((x)=>x.count<=0||x.powerW<=0||(!x.manufacturer&&!x.model)).length;return count?{message:`Specificația panourilor este incompletă: ${count}.`,params:{count}}:null; },
    },
    {
      key: 'solarProjectPowerConversionMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject); return p&&p.panels.some((x)=>x.count>0)&&!p.inverters.some((x)=>x.count>0)?'Sunt indicate panouri, dar lipsește invertorul sau microinvertorul.':null; },
    },
    {
      key: 'solarArchitectureMismatch', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const micro=p.inverters.some((x)=>x.kind==='microinverter'&&x.count>0);const central=p.inverters.some((x)=>x.kind!=='microinverter'&&x.count>0);return (p.architecture==='microinverter'&&central)||(p.architecture!=='microinverter'&&micro)||micro&&central?'Arhitectura selectată nu corespunde tipurilor de invertoare introduse.':null; },
    },
    {
      key: 'solarZoneMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);return p&&p.panels.some((x)=>x.count>0)&&!p.zones.length?'Adăugați cel puțin o zonă de amplasare pentru panouri.':null; },
    },
    {
      key: 'solarPanelZoneMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const ids=new Set(p.zones.map((x)=>x.id));const count=p.panels.filter((x)=>x.count>0&&!ids.has(x.zoneId)).length;return count?{message:`Loturi de panouri fără zonă validă: ${count}.`,params:{count}}:null; },
    },
    {
      key: 'solarStructuralReviewMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const roof=p.zones.some((x)=>['pitched_roof','flat_roof','carport','bipv'].includes(x.mountingType));return roof&&p.structuralAssessmentStatus!=='available'?'Pentru amplasarea pe clădire nu este confirmată evaluarea structurii portante.':null; },
    },
    {
      key: 'solarStringConfigurationMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);return p&&p.architecture!=='microinverter'&&p.panels.some((x)=>x.count>0)&&!p.strings.length?'Pentru arhitectura string indicați distribuția panourilor pe stringuri și MPPT.':null; },
    },
    {
      key: 'solarStringPanelMismatch', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p||p.architecture==='microinverter')return null;const configured=p.strings.reduce((sum,x)=>sum+x.panelCount*Math.max(1,x.parallelStrings),0);const installed=p.panels.reduce((sum,x)=>sum+x.count,0);return installed>0&&configured!==installed?{message:`În stringuri sunt ${configured} panouri, iar în echipamente ${installed}.`,params:{configured,installed}}:null; },
    },
    {
      key: 'solarStringElectricalLimits', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;let count=0;for(const item of p.strings){const v=solarStringValues(p,item);const inv=v.inverter;if(!inv||item.panelCount<=0||inv.maxDcVoltageV<=0||inv.mpptMinV<=0||inv.mpptMaxV<=0||v.vocColdV>inv.maxDcVoltageV||v.vmpHotV<inv.mpptMinV||v.vmpHotV>inv.mpptMaxV||(inv.maxInputCurrentA>0&&v.currentA>inv.maxInputCurrentA)||item.mpptNumber>inv.mpptCount)count++;}return count?{message:`Stringuri cu date incomplete sau în afara limitelor invertorului: ${count}.`,params:{count}}:null; },
    },
    {
      key: 'solarCableDesignIncomplete', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const required=p.connectionMode==='off_grid'?['dc','ac']:['dc','ac'];const missing=required.filter((kind)=>!p.routes.some((x)=>x.kind===kind&&x.lengthM>0));const incomplete=p.routes.filter((x)=>x.lengthM>0&&(x.sectionMm2<=0||x.materialUnitPriceMdl<=0||x.laborUnitPriceMdl<=0)).length;return missing.length||incomplete?{message:`Trasee lipsă sau incomplete: ${missing.length+incomplete}.`,params:{count:missing.length+incomplete}}:null; },
    },
    {
      key: 'solarProtectionMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p||!p.panels.some((x)=>x.count>0))return null;const dcNeeded=p.architecture!=='microinverter';const missing=(dcNeeded&&!p.protections.some((x)=>x.side==='dc'))||!p.protections.some((x)=>x.side==='ac');return missing?'Nu sunt completate protecțiile electrice necesare pe partea DC/AC.':null; },
    },
    {
      key: 'solarBatteryCompatibilityMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const count=p.batteries.filter((x)=>x.count>0&&(x.usableCapacityKwh<=0||!x.bmsIncluded||!x.compatibleWithInverter)).length;return count?{message:`Configurații de stocare incomplete sau neconfirmate: ${count}.`,params:{count}}:null; },
    },
    {
      key: 'solarOptimizersMissing', severity: 'warning',
      test: (_m,d) => {
        const p=readSolarProject(d.solarProject);
        if(!p||p.architecture!=='string_optimizers')return null;
        const panels=p.panels.reduce((sum,x)=>sum+x.count,0);
        const optimizers=p.optimizers.reduce((sum,x)=>sum+x.count,0);
        if(panels<=0)return null;
        if(optimizers<=0)return 'Arhitectura cu optimizatoare necesită linii de optimizatoare în deviz.';
        if(optimizers!==panels)return {message:`Optimizatoare (${optimizers}) și panouri (${panels}) nu coincid.`,params:{optimizers,panels}};
        return null;
      },
    },
    {
      key: 'solarGridLimitReview', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p||p.connectionMode==='off_grid')return null;return p.contractedPowerKw>0&&p.requestedExportKw>p.contractedPowerKw?'Puterea solicitată pentru export depășește puterea contractată. Verificați avizul și plafonul aplicabil.':null; },
    },
    {
      key: 'solarGridDocumentsMissing', severity: 'info',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p||p.connectionMode==='off_grid')return null;const values=[p.gridApplicationStatus,p.connectionNoticeStatus,p.electricalProjectStatus,p.coordinationStatus,p.supplierContractStatus];return values.some((x)=>x==='unknown'||x==='required_missing')?'Statutul documentelor de racordare/prosumator nu este complet.':null; },
    },
    {
      key: 'solarSafetyReviewMissing', severity: 'info',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);return p&&(!p.fireSafetyReviewed||!p.lightningProtectionReviewed||!p.groundingMeasured)?'Nu sunt confirmate toate verificările de incendiu, protecție la trăsnet și împământare.':null; },
    },
    {
      key: 'solarHandoverMissing', severity: 'info',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);return p&&(!p.testReportIncluded||!p.asBuiltIncluded||!p.warrantiesIncluded)?'Dosarul de predare este incomplet: teste, as-built sau garanții.':null; },
    },
    {
      key: 'solarPriceMissing', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p)return null;const equipment=[...p.panels,...p.inverters,...p.batteries].reduce((sum,x)=>sum+(x.count>0&&x.supplyUnitPriceMdl<=0?1:0)+(x.count>0&&x.installationUnitPriceMdl<=0?1:0),0);const routes=p.routes.reduce((sum,x)=>sum+(x.lengthM>0&&x.materialUnitPriceMdl<=0?1:0)+(x.lengthM>0&&x.laborUnitPriceMdl<=0?1:0),0);const protections=p.protections.reduce((sum,x)=>sum+(x.count>0&&x.materialUnitPriceMdl<=0?1:0)+(x.count>0&&x.installationUnitPriceMdl<=0?1:0),0);const works=p.workItems.filter((x)=>x.quantity>0&&x.unitPriceMdl<=0).length;const count=equipment+routes+protections+works;return count?{message:`Poziții active fără preț: ${count}.`,params:{count}}:null; },
    },
    {
      key: 'solarScheduleMissing', severity: 'info',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);return p&&p.totalDurationDays<=0?'Termenul total trebuie indicat de devizier.':null; },
    },
    {
      key: 'solarMilestonePercentMismatch', severity: 'warning',
      test: (_m,d) => { const p=readSolarProject(d.solarProject);if(!p||!p.milestones.length)return null;const total=p.milestones.reduce((sum,x)=>sum+x.paymentPct,0);return Math.abs(total-100)>.01?{message:`Etapele de plată însumează ${total}% în loc de 100%.`,params:{total}}:null; },
    },
    {
      key: 'solarPowerConversionMissing',
      severity: 'warning',
      test: (m, d) => {
        if (readSolarProject(d.solarProject)) return null;
        const enabled = readEnabledModules(d);
        if (!enabled?.includes('panels') || (m.panelCount ?? 0) <= 0) return null;
        const inverterCount = (m.stringInverterCount ?? 0) +
          (m.hybridInverterCount ?? 0) +
          (m.microinverterCount ?? 0);
        return inverterCount > 0
          ? null
          : 'Sunt indicate panouri, dar nu este indicat niciun invertor sau microinvertor pentru conversia energiei.';
      },
    },
    {
      key: 'solarMountingSystemMissing',
      severity: 'warning',
      test: (m, d) => {
        if (readSolarProject(d.solarProject)) return null;
        const enabled = readEnabledModules(d);
        if (!enabled?.includes('panels') || (m.panelCount ?? 0) <= 0) return null;
        const mountingQuantity = (m.mountingRailLengthM ?? 0) +
          (m.roofAnchorCount ?? 0) +
          (m.ballastSupportCount ?? 0);
        return enabled.includes('mounting_structure') && mountingQuantity > 0
          ? null
          : 'Sunt indicate panouri, dar structura de montaj nu este completată. Verificați șinele, ancorele sau suporții balastați conform proiectului.';
      },
    },
    {
      key: 'solarDcCircuitIncomplete',
      severity: 'warning',
      test: (m, d) => {
        if (readSolarProject(d.solarProject)) return null;
        const enabled = readEnabledModules(d);
        const stringBasedInverters = (m.stringInverterCount ?? 0) + (m.hybridInverterCount ?? 0);
        if (stringBasedInverters <= 0) return null;
        return enabled?.includes('dc_cabling') &&
          (m.dcStringCount ?? 0) > 0 &&
          (m.dcCableLengthM ?? 0) > 0
          ? null
          : 'Pentru invertorul string sau hibrid indicați stringurile DC și lungimea măsurată a cablului DC.';
      },
    },
    {
      key: 'batteryConfigurationIncomplete',
      severity: 'warning',
      test: (m, d) => {
        if (readSolarProject(d.solarProject)) return null;
        if (!readEnabledModules(d)?.includes('batteries')) return null;
        const modules = m.batteryModuleCount ?? 0;
        const capacity = m.batteryCapacityKwh ?? 0;
        return modules > 0 && capacity > 0
          ? null
          : 'Pentru stocare indicați atât numărul modulelor de acumulator, cât și capacitatea totală utilă în kWh.';
      },
    },
    {
      key: 'solarCommissioningIncomplete',
      severity: 'warning',
      test: (m, d) => {
        if (readSolarProject(d.solarProject)) return null;
        if (!readEnabledModules(d)?.includes('commissioning')) return null;
        return (m.electricalTestHours ?? 0) > 0 && (m.commissioningHours ?? 0) > 0
          ? null
          : 'Pentru punerea în funcțiune indicați separat orele de măsurători/teste și orele de configurare finală.';
      },
    },
  ],
  fatade: [
    {
      key: 'facadeProjectHasNoZones',
      severity: 'warning',
      test: (_m, d) => {
        const project = readFacadeProject(d.facadeProject);
        return project && project.zones.length === 0 ? 'Adăugați cel puțin o latură sau zonă de fațadă.' : null;
      },
    },
    {
      key: 'facadeEmptyZone',
      severity: 'warning',
      test: (_m, d) => {
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => zone.works.length === 0) ?? [];
        return zones.length ? { message: `Zone fără lucrări: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } } : null;
      },
    },
    {
      key: 'facadeInvalidGeometry',
      severity: 'warning',
      test: (_m, d) => {
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => {
          const areas = effectiveFacadeAreas(zone);
          return areas.openingsAreaM2 > areas.grossAreaM2 || areas.netAreaM2 > areas.grossAreaM2;
        }) ?? [];
        return zones.length ? { message: `Golurile sau suprafața netă depășesc suprafața brută: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } } : null;
      },
    },
    {
      key: 'facadeWorkWithoutQuantity',
      severity: 'warning',
      test: (_m, d) => {
        const count = readFacadeProject(d.facadeProject)?.zones.flatMap((zone) => zone.works).filter((work) => work.quantity <= 0).length ?? 0;
        return count ? { message: `Poziții de fațadă fără cantitate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'facadeWorkWithoutMeasuredArea',
      severity: 'warning',
      test: (_m, d) => {
        const areaWorks = new Set(['demolition','preparation','repairs','insulation','mesh','decorative_plaster','painting','plinth']);
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => effectiveFacadeAreas(zone).netAreaM2 <= 0 && zone.works.some((work) => areaWorks.has(work.type) && work.quantity > 0)) ?? [];
        return zones.length ? { message: `Sunt lucrări pe suprafață, dar lipsește suprafața netă măsurată: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } } : null;
      },
    },
    {
      key: 'facadeInsulationFixingsMissing',
      severity: 'warning',
      test: (m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (!project) return null;
        const hasInsulation = project.zones.some((zone) =>
          zone.works.some((work) => work.type === 'insulation' && work.quantity > 0),
        );
        if (!hasInsulation) return null;
        if ((m.dowelQty ?? 0) > 0 || aggregateFacadeDowelQty(project) > 0) return null;
        const mode = project.fastenerMode ?? 'zone';
        if (mode === 'rate' && (project.fastenerRatePerM2 ?? 0) > 0) return null;
        if (mode === 'project' && (project.projectDowelQty ?? 0) > 0) return null;
        const zones = project.zones.filter((zone) =>
          zone.works.some((work) => work.type === 'insulation' && work.quantity > 0) && zone.dowelQty <= 0,
        );
        return zones.length
          ? { message: `Nu este confirmat numărul diblurilor: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } }
          : null;
      },
    },
    {
      key: 'facadeInsulationThicknessMissing',
      severity: 'warning',
      test: (m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (project) return project.zones.some((zone) => zone.works.some((work) => work.type === 'insulation' && work.quantity > 0) && zone.insulationThicknessCm <= 0)
          ? 'Pentru termoizolație indicați grosimea proiectată; sistemul nu presupune automat o grosime.' : null;
        if (!readEnabledModules(d)?.includes('insulation')) return null;
        return (m.facadeArea ?? 0) > 0 && (m.insulationThicknessCm ?? 0) <= 0
          ? 'Pentru termoizolație indicați grosimea proiectată; sistemul nu presupune automat o grosime.'
          : null;
      },
    },
    {
      key: 'facadeReinforcementMissing',
      severity: 'warning',
      test: (m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (project) {
          const incomplete = project.zones.filter((zone) => {
            const insulation = zone.works.filter((work) => work.type === 'insulation').reduce((sum, work) => sum + work.quantity, 0);
            const mesh = zone.works.filter((work) => work.type === 'mesh').reduce((sum, work) => sum + work.quantity, 0);
            return insulation > 0 && mesh < insulation;
          });
          return incomplete.length ? { message: `Stratul de armare nu acoperă termoizolația: ${incomplete.map((zone) => zone.name).join(', ')}.`, params: { zones: incomplete.map((zone) => zone.name).join(', ') } } : null;
        }
        const enabled = readEnabledModules(d);
        if (!enabled?.includes('insulation') || (m.facadeArea ?? 0) <= 0) return null;
        return enabled.includes('mesh') && (m.meshArea ?? 0) >= (m.facadeArea ?? 0)
          ? null
          : 'Sistemul termoizolant este activ, dar stratul de armare nu acoperă suprafața termoizolată.';
      },
    },
    {
      key: 'facadeFinishAreaExceedsFacade',
      severity: 'warning',
      test: (m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (project) {
          const zones = project.zones.filter((zone) => {
            const decorative = zone.works.filter((work) => work.type === 'decorative_plaster').reduce((sum, work) => sum + work.quantity, 0);
            const painting = zone.works.filter((work) => work.type === 'painting').reduce((sum, work) => sum + work.quantity, 0);
            return effectiveFacadeAreas(zone).netAreaM2 > 0 && Math.max(decorative, painting) > effectiveFacadeAreas(zone).netAreaM2;
          });
          if (!zones.length) return null;
          const params: SanityWarningParams = { zones: zones.map((zone) => zone.name).join(', ') };
          return { message: `Finisajul depășește suprafața netă: ${params.zones}.`, params };
        }
        const enabled = readEnabledModules(d);
        const facadeArea = m.facadeArea ?? 0;
        if (facadeArea <= 0) return null;
        const decorativeArea = enabled?.includes('decorative_plaster') ? m.decorativePlasterArea ?? 0 : 0;
        const paintingArea = enabled?.includes('painting') ? m.paintingArea ?? 0 : 0;
        const oversized = Math.max(decorativeArea, paintingArea);
        return oversized > facadeArea
          ? {
              message: `Suprafața de finisaj (${oversized} m²) depășește suprafața netă a fațadei (${facadeArea} m²). Verificați dacă zonele sunt măsurate o singură dată.`,
              params: { finishArea: oversized, facadeArea },
            }
          : null;
      },
    },
    {
      key: 'facadeRepairAreaExceedsFacade',
      severity: 'warning',
      test: (m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (project) {
          const zones = project.zones.filter((zone) => {
            const net = effectiveFacadeAreas(zone).netAreaM2;
            return net > 0 && zone.works.filter((work) => work.type === 'repairs').reduce((sum, work) => sum + work.quantity, 0) > net;
          });
          if (!zones.length) return null;
          const params: SanityWarningParams = { zones: zones.map((zone) => zone.name).join(', ') };
          return { message: `Reparațiile depășesc suprafața netă: ${params.zones}.`, params };
        }
        if (!readEnabledModules(d)?.includes('repairs')) return null;
        const facadeArea = m.facadeArea ?? 0;
        const repairArea = m.repairArea ?? 0;
        return facadeArea > 0 && repairArea > facadeArea
          ? {
              message: `Suprafața reparațiilor (${repairArea} m²) depășește suprafața netă a fațadei (${facadeArea} m²).`,
              params: { repairArea, facadeArea },
            }
          : null;
      },
    },
    {
      key: 'facadeRepeatedZoneQuantity',
      severity: 'warning',
      test: (_m, d) => {
        const project = readFacadeProject(d.facadeProject);
        if (!project) return null;
        const repeated = repeatedFacadeQuantities(project);
        return repeated.length
          ? { message: `Aceeași cantitate este introdusă în mai multe zone și va fi însumată: ${repeated.join(', ')}. Pentru un total de proiect folosiți cantitatea unică.`, params: { keys: repeated.join(', ') } }
          : null;
      },
    },
  ],
  pavaj: [
    {
      key: 'pavingProjectHasNoZones',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject);
        return project && project.zones.length === 0 ? 'Adăugați cel puțin o zonă de pavaj.' : null;
      },
    },
    {
      key: 'pavingZoneHasNoWork',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const zones = project.zones.filter((zone) => zone.enabledModules.length === 0).map((zone) => zone.name || zone.id);
        return zones.length ? { message: `Zone fără lucrări selectate: ${zones.join(', ')}.`, params: { zones: zones.join(', ') } } : null;
      },
    },
    {
      key: 'pavingZoneModuleWithoutQuantity',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const count = project.zones.reduce((sum, zone) => sum + zone.enabledModules.filter((module) => PAVING_MODULE_FIELDS[module].every((key) => zone.quantities[key] <= 0)).length, 0);
        return count ? { message: `Etape selectate fără cantități măsurate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'pavingZoneAreaMissing',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const zones = project.zones.filter((zone) => zone.enabledModules.includes('paving') && zone.quantities.pavementAreaM2 <= 0).map((zone) => zone.name || zone.id);
        return zones.length ? { message: `Zone fără suprafață confirmată de montaj: ${zones.join(', ')}.`, params: { zones: zones.join(', ') } } : null;
      },
    },
    {
      key: 'pavingLoadBearingBaseReview',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const zones = project.zones.filter((zone) => ['car', 'heavy', 'mixed'].includes(zone.usage) && zone.enabledModules.includes('paving') && !zone.enabledModules.includes('gravel') && !zone.enabledModules.includes('concrete_base')).map((zone) => zone.name || zone.id);
        return zones.length ? { message: `Verificați structura portantă pentru zonele cu trafic: ${zones.join(', ')}.`, params: { zones: zones.join(', ') } } : null;
      },
    },
    {
      key: 'pavingDrainageOutletMissing',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const zones = project.zones.filter((zone) => zone.enabledModules.includes('drainage') && zone.quantities.drainageChannelLengthM > 0 && zone.quantities.drainOutletCount <= 0).map((zone) => zone.name || zone.id);
        return zones.length ? { message: `Rigole fără punct de evacuare confirmat: ${zones.join(', ')}.`, params: { zones: zones.join(', ') } } : null;
      },
    },
    {
      key: 'pavingProSpecificationMissing',
      severity: 'info',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project) return null;
        const zones = project.zones.filter((zone) => zone.enabledModules.includes('paving') && (!zone.paverType || zone.thicknessMm <= 0 || !zone.quantitySource)).map((zone) => zone.name || zone.id);
        return zones.length ? { message: `Specificație sau sursă de cantități incompletă: ${zones.join(', ')}.`, params: { zones: zones.join(', ') } } : null;
      },
    },
    {
      key: 'pavingProHandoverMissing',
      severity: 'info',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject); if (!project || project.zones.length === 0) return null;
        const count = [project.materialCertificatesIncluded, project.hiddenWorksRecordsIncluded, project.photoRecordsIncluded, project.handoverIncluded].filter((value) => !value).length;
        return count ? { message: `Controale sau documente de predare neconfirmate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'paverSupplyDeficit',
      severity: 'warning',
      test: (m, d) => {
        if (!readEnabledModules(d)?.includes('paving') || d.materialIncluded === false) return null;
        const area = m.pavementAreaM2 ?? 0;
        const supply = m.paverSupplyAreaM2 ?? 0;
        if (area > 0 && supply < area) {
          return {
            message: `Suprafața comandată (${supply} m²) este mai mică decât suprafața pavată (${area} m²). Verificați cantitatea din oferta furnizorului.`,
            params: { supply, area },
          };
        }
        return null;
      },
    },
    {
      key: 'pavingDoubleMaterialRisk',
      severity: 'warning',
      test: (m, d) => {
        if (!readEnabledModules(d)?.includes('paving') || d.materialIncluded === false) return null;
        const quote = typeof d.pavingMaterialQuoteCost === 'number' ? d.pavingMaterialQuoteCost : 0;
        const supply = m.paverSupplyAreaM2 ?? 0;
        return quote > 0 && supply > 0
          ? {
              message: 'Oferta unică pentru pavaj este completată împreună cu suprafața comandată pe m². Folosiți fie preț unitar × m², fie suma din ofertă, nu ambele.',
              params: {},
            }
          : null;
      },
    },
    {
      key: 'pavingRepeatedZoneQuantity',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject);
        if (!project) return null;
        const keys = repeatedPavingQuantities(project);
        return keys.length
          ? {
              message: `Aceeași cantitate este introdusă în mai multe zone și va fi însumată: ${keys.join(', ')}. Pentru un total de proiect folosiți cantitatea unică.`,
              params: { keys: keys.join(', ') },
            }
          : null;
      },
    },
    {
      key: 'pavingConflictingBaseLayers',
      severity: 'warning',
      test: (_m, d) => {
        const project = readPavingProject(d.pavingProject);
        if (!project) return null;
        const zones = project.zones
          .filter((zone) =>
            zone.enabledModules.includes('concrete_base')
            && (zone.enabledModules.includes('gravel') || zone.enabledModules.includes('sand')),
          )
          .map((zone) => zone.name || zone.id);
        return zones.length
          ? {
              message: `Pat de beton împreună cu strat de piatră/nisip în aceeași zonă — verificați tehnologia: ${zones.join(', ')}.`,
              params: { zones: zones.join(', ') },
            }
          : null;
      },
    },
    {
      key: 'bordersMissingConcrete',
      severity: 'warning',
      test: (m, d) => {
        if (!readEnabledModules(d)?.includes('borders') || d.materialIncluded === false) return null;
        const borders = m.borderLengthM ?? 0;
        const concrete = m.borderConcreteM3 ?? 0;
        if (borders >= 10 && concrete === 0) {
          return {
            message: `Pentru ${borders}m de borduri se recomandă beton de poză/reazem (orientativ 0.02-0.03 m³ per metru).`,
            params: { borders },
          };
        }
        return null;
      },
    },
    {
      key: 'gravelSupplyBelowCompacted',
      severity: 'warning',
      test: (m, d) => {
        if (!readEnabledModules(d)?.includes('gravel') || d.materialIncluded === false) return null;
        const supply = m.gravelSupplyVolumeM3 ?? 0;
        const compacted = m.gravelCompactionVolumeM3 ?? 0;
        return compacted > 0 && supply < compacted
          ? {
              message: `Volumul de piatră furnizat (${supply} m³) este mai mic decât volumul compactat (${compacted} m³). Verificați coeficientul de compactare din oferta furnizorului.`,
              params: { supply, compacted },
            }
          : null;
      },
    },
    {
      key: 'subgradeAreaBelowPaving',
      severity: 'warning',
      test: (m, d) => {
        const enabled = readEnabledModules(d);
        if (!enabled?.includes('excavation') || !enabled.includes('paving')) return null;
        const subgrade = m.subgradePreparationAreaM2 ?? 0;
        const paving = m.pavementAreaM2 ?? 0;
        return paving > 0 && subgrade < paving
          ? {
              message: `Suprafața pregătită (${subgrade} m²) este mai mică decât suprafața pavată (${paving} m²).`,
              params: { subgrade, paving },
            }
          : null;
      },
    },
    {
      key: 'finalCompactionBelowPaving',
      severity: 'warning',
      test: (m, d) => {
        const enabled = readEnabledModules(d);
        if (!enabled?.includes('compaction') || !enabled.includes('paving')) return null;
        const compacted = m.finalCompactionAreaM2 ?? 0;
        const paving = m.pavementAreaM2 ?? 0;
        return paving > 0 && compacted < paving
          ? {
              message: `Compactarea finală (${compacted} m²) nu acoperă toată suprafața pavată (${paving} m²).`,
              params: { compacted, paving },
            }
          : null;
      },
    },
  ],
  'okna-dveri': [
    { key: 'joineryProjectEmpty', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); return project && project.products.length === 0 ? 'Adăugați cel puțin un produs: fereastră, ușă sau serviciu.' : null; } },
    { key: 'joineryScopeMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => !item.supplyIncluded && !item.installationIncluded && !item.dismantleExisting && !item.disposalIncluded && !item.interiorSill && !item.exteriorDrip && !item.slopesIncluded && !item.mosquitoNet).map((item) => item.name || item.id); return names.length ? { message: `Poziții fără lucrări incluse: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryDimensionsMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.kind !== 'service' && (item.widthMm <= 0 || item.heightMm <= 0 || item.openingWidthMm <= 0 || item.openingHeightMm <= 0 || item.quantity <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Produse fără dimensiunea produsului, dimensiunea golului sau cantitate: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryOpeningTooSmall', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.kind !== 'service' && item.widthMm > 0 && item.heightMm > 0 && (item.openingWidthMm < item.widthMm || item.openingHeightMm < item.heightMm)).map((item) => item.name || item.id); return names.length ? { message: `Goluri mai mici decât produsul: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryInstallationGapReview', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.kind !== 'service' && item.openingWidthMm > 0 && item.openingHeightMm > 0 && (item.openingWidthMm - item.widthMm > 100 || item.openingHeightMm - item.heightMm > 100)).map((item) => item.name || item.id); return names.length ? { message: `Rost de montaj peste 100 mm de verificat: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryPriceMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const count = project.products.filter((item) => item.quantity > 0 && ((item.supplyIncluded && item.productUnitPriceMdl <= 0) || (item.installationIncluded && item.installationUnitPriceMdl <= 0))).length; return count ? { message: `Poziții fără preț pentru domeniul inclus: ${count}.`, params: { count } } : null; } },
    { key: 'joinerySealingMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.kind !== 'service' && item.installationIncluded && (joinerySealingLength(item) <= 0 || item.sealingPriceMdlPerM <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Etanșare fără cantitate sau preț: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryWarmTapeMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.installationIncluded && item.installationType === 'warm' && (item.warmInnerTapePriceMdlPerM <= 0 || item.warmOuterTapePriceMdlPerM <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Montaj cald fără bandă interioară sau exterioară: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryInstallationConsumablesMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.kind !== 'service' && item.installationIncluded && (item.foamTubes <= 0 || item.fixingCount <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Spuma sau fixările mecanice nu sunt cuantificate: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joinerySubstrateMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro') return null; const names = project.products.filter((item) => item.kind !== 'service' && item.installationIncluded && item.substrate === 'unknown').map((item) => item.name || item.id); return names.length ? { message: `Suportul de fixare nu este indicat: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joinerySlopeQuantityMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.slopesIncluded && (joinerySlopeArea(item) <= 0 || item.slopePriceMdlPerM2 <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Pante fără adâncime/suprafață sau preț: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryAccessoryQuantityMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => (item.interiorSill && (joinerySillLength(item) <= 0 || item.interiorSillPriceMdlPerM <= 0)) || (item.exteriorDrip && (joineryDripLength(item) <= 0 || item.exteriorDripPriceMdlPerM <= 0)) || (item.mosquitoNet && item.mosquitoNetUnitPriceMdl <= 0)).map((item) => item.name || item.id); return names.length ? { message: `Accesorii fără cantitate sau preț: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryRemovalDisposalMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const names = project.products.filter((item) => item.dismantleExisting && !item.disposalIncluded).map((item) => item.name || item.id); return names.length ? { message: `Demontare fără evacuare inclusă; confirmați responsabilul: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryHighAccessCostMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || !project.products.some((item) => item.highAccess)) return null; return project.extras.some((item) => item.phase === 'access' && item.quantity > 0) ? null : 'Este indicat acces dificil/lucru la înălțime, dar nu există o poziție separată de acces sau ridicare.'; } },
    { key: 'joineryExtraIncomplete', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const count = project.extras.filter((item) => !item.name || item.quantity <= 0 || item.unitPriceMdl <= 0).length; return count ? { message: `Poziții suplimentare fără denumire, cantitate sau preț: ${count}.`, params: { count } } : null; } },
    { key: 'joineryDuplicateProducts', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const seen = new Set<string>(); let count = 0; for (const item of project.products) { const key = [item.name.trim().toLocaleLowerCase(), item.kind, item.widthMm, item.heightMm, item.quantity].join('|'); if (seen.has(key)) count += 1; else seen.add(key); } return count ? { message: `Produse posibil dublate: ${count}.`, params: { count } } : null; } },
    { key: 'joineryProEvidenceMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro') return null; const count = project.products.filter((item) => item.quantity > 0 && (item.priceSource === 'unknown' || !item.acceptanceCriteria || (item.priceSource === 'supplier_offer' && (!item.supplier || !item.quoteDate)))).length; return count ? { message: `Poziții Pro fără sursă completă a prețului sau criteriu de recepție: ${count}.`, params: { count } } : null; } },
    { key: 'joineryForeignPriceMismatch', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project) return null; const count = project.products.filter((item) => item.sourceCurrency !== 'MDL' && item.sourceUnitPrice > 0 && (item.sourceExchangeRate <= 0 || Math.abs(item.sourceUnitPrice * item.sourceExchangeRate - item.productUnitPriceMdl) > .02)).length; return count ? { message: `Prețuri MDL care nu corespund sursei valutare și cursului: ${count}.`, params: { count } } : null; } },
    { key: 'joineryTechnicalSpecMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro') return null; const names = project.products.filter((item) => item.kind !== 'service' && item.supplyIncluded && (!item.profileSystem || !item.glassSpec || !item.openingSpec || !item.hardwareBrand)).map((item) => item.name || item.id); return names.length ? { message: `Specificație incompletă a profilului, sticlei, deschiderii sau feroneriei: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryEnvelopePerformanceMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro') return null; const names = project.products.filter((item) => ['window', 'balcony_block', 'exterior_door', 'sliding_door'].includes(item.kind) && item.supplyIncluded && (item.uwWm2k <= 0 || !item.airPermeabilityClass || !item.watertightnessClass || !item.windResistanceClass)).map((item) => item.name || item.id); return names.length ? { message: `Performanța anvelopei (Uw/aer/apă/vânt) nu este completată: ${names.join(', ')}.`, params: { products: names.join(', ') } } : null; } },
    { key: 'joineryProductDocumentsMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro') return null; const count = project.products.filter((item) => item.supplyIncluded && !item.documentsConfirmed).length; return count ? { message: `Documentele produselor nu sunt confirmate: ${count}.`, params: { count } } : null; } },
    { key: 'joineryMeasurementMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); return project && project.mode === 'pro' && !['available', 'not_required'].includes(project.measurementStatus) ? 'Releveul golurilor nu este confirmat.' : null; } },
    { key: 'joineryMethodMissing', severity: 'info', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); return project && project.mode === 'pro' && project.products.some((item) => item.installationIncluded) && !['available', 'not_required'].includes(project.installationMethodStatus) ? 'Detaliul/metoda de montaj nu este confirmată.' : null; } },
    { key: 'joineryQualityHandoverMissing', severity: 'warning', test: (_m, d) => { const project = readWindowsDoorsProject(d.windowsDoorsProject); if (!project || project.mode !== 'pro' || project.products.length === 0) return null; const missing = [project.materialCertificatesIncluded, project.hiddenWorksRecordsIncluded, project.photoRecordsIncluded, project.handoverIncluded].filter((value) => !value).length; return missing ? { message: `Controale sau documente de predare neconfirmate: ${missing}.`, params: { count: missing } } : null; } },
  ],
  acoperis: [
    {
      key: 'interactiveRoofDrawingRequired',
      severity: 'warning',
      test: (m, d) => {
        if (readRoofProject(d.roofProject)) return null;
        if ((m.requiresInteractiveDrawing ?? 0) > 0) {
          return 'Acoperișul are geometrie cu risc (pantă, formă, dolii, coșuri sau ferestre) — completați/verificați desenul înainte de ofertă finală.';
        }
        return null;
      },
    },
    {
      key: 'steepSlopeNoteworthy',
      severity: 'info',
      test: (m, d) => {
        if (readRoofProject(d.roofProject)) return null;
        const slope = m.roofSlope ?? 0;
        if (slope > 60) {
          return {
            message: `Pantă ${slope}° este foarte abruptă — verificare manuală recomandată.`,
            params: { slope },
          };
        }
        return null;
      },
    },
    {
      key: 'snowGuardMissingLength',
      severity: 'warning',
      test: (m, d) => {
        if (readRoofProject(d.roofProject)) return null;
        const enabled = Array.isArray(d.enabledWorkModules) ? d.enabledWorkModules : [];
        if (enabled.includes('snow_guards') && (m.snowGuardTotalM ?? 0) <= 0) {
          return 'Parazăpadă este activată, dar lungimea calculată este 0. Completați lungimea sau dezactivați modulul.';
        }
        return null;
      },
    },
    {
      key: 'valleysMissingLength',
      severity: 'warning',
      test: (m, d) => {
        if (readRoofProject(d.roofProject)) return null;
        const enabled = Array.isArray(d.enabledWorkModules) ? d.enabledWorkModules : [];
        if (enabled.includes('valleys') && (m.valleyLengthM ?? 0) <= 0) {
          return 'Dolii (endova) este activată, dar lungimea este 0. Introduceți lungimea doliilor sau dezactivați modulul.';
        }
        return null;
      },
    },
    {
      key: 'roofProjectEmpty', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);return project&&project.items.length===0?'Adăugați cel puțin o lucrare, un material, un utilaj sau un subcontract.':null;
      },
    },
    {
      key: 'roofZoneAreaMissing', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const used=new Set(project.items.filter((item)=>item.quantityBasis==='roof_area').map((item)=>item.zoneId));const zones=project.zones.filter((zone)=>used.has(zone.id)&&roofZoneArea(zone)<=0).map((zone)=>zone.name);return zones.length?{message:`Zone fără suprafață confirmată: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;
      },
    },
    {
      key: 'roofItemNameMissing', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>!item.name).length;return count?{message:`Poziții fără denumire: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofItemQuantityMissing', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>roofItemQuantity(item,project.zones)<=0).length;return count?{message:`Poziții fără cantitate confirmată: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofItemPriceMissing', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>roofItemQuantity(item,project.zones)>0&&item.unitPriceMdl<=0).length;return count?{message:`Poziții fără preț unitar: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofAcceptanceMissing', severity: 'info', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const count=project.items.filter((item)=>roofItemQuantity(item,project.zones)>0&&!item.acceptanceCriteria).length;return count?{message:`Poziții fără criteriu de acceptare: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofQuantitySourceMissing', severity: 'info', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const count=project.items.filter((item)=>roofItemQuantity(item,project.zones)>0&&item.quantitySource==='unknown').length;return count?{message:`Poziții fără sursa cantității: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofPriceEvidenceMissing', severity: 'info', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const count=project.items.filter((item)=>item.unitPriceMdl>0&&(item.priceSource==='unknown'||(item.priceSource==='supplier_offer'&&(!item.supplier||!item.quoteDate)))).length;return count?{message:`Poziții fără sursă completă a prețului: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofForeignRateMissing', severity: 'warning', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>item.sourceCurrency!=='MDL'&&item.sourceUnitPrice>0&&item.sourceExchangeRate<=0).length;return count?{message:`Oferte în valută fără curs MDL: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofHighReserve', severity: 'info', test: (_m, d) => {
        const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>item.resourceType==='material'&&item.reservePct>25).length;return count?{message:`Materiale cu rezervă peste 25%: ${count}.`,params:{count}}:null;
      },
    },
    {
      key: 'roofScheduleMissing', severity: 'info', test: (_m, d) => {const project=readRoofProject(d.roofProject);return project&&project.totalDurationDays<=0?'Termenul total este stabilit de devizier și nu a fost completat.':null;},
    },
    {
      key: 'roofMilestonePercentMismatch', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||!project.milestones.length)return null;const total=Math.round(project.milestones.reduce((sum,item)=>sum+item.paymentPct,0)*100)/100;return Math.abs(total-100)>.01?{message:`Plățile pe etape însumează ${total}% în loc de 100%.`,params:{total}}:null;},
    },
    {
      key: 'roofSteepOrComplexReview', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.slopeDegrees>60||zone.shape==='complex').map((zone)=>zone.name);return zones.length?{message:`Geometrie care necesită verificare manuală: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofStructuralAssessmentMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const structural=project.items.some((item)=>['structure','deck'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0);return structural&&!['available','not_required'].includes(project.structuralAssessmentStatus)?'Evaluarea/proiectul structurii portante nu este confirmat.':null;},
    },
    {
      key: 'roofSnowWindMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const relevant=project.items.some((item)=>['structure','deck','covering'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0);return relevant&&!project.snowWindLoadsConfirmed?'Verificarea încărcărilor din zăpadă și vânt nu este confirmată.':null;},
    },
    {
      key: 'roofThermalDesignMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const thermal=project.items.some((item)=>['insulation','vapor_control'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0);return thermal&&!project.thermalDesignConfirmed?'Soluția termo-higrometrică nu este confirmată pentru straturile de izolație și control al vaporilor.':null;},
    },
    {
      key: 'roofDrainageDesignMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const relevant=project.zones.some((zone)=>zone.system==='flat')||project.items.some((item)=>item.phaseType==='drainage'&&roofItemQuantity(item,project.zones)>0);return relevant&&!project.drainageDesignConfirmed?'Soluția de evacuare a apelor pluviale nu este confirmată.':null;},
    },
    {
      key: 'roofSafetyMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);return project&&project.mode==='pro'&&project.items.some((item)=>roofItemQuantity(item,project.zones)>0)&&!project.fallProtectionPlanIncluded?'Măsurile de acces și protecție împotriva căderii nu sunt confirmate.':null;},
    },
    {
      key: 'roofTemporaryProtectionMissing', severity: 'info', test: (_m, d) => {const project=readRoofProject(d.roofProject);return project&&project.mode==='pro'&&project.workType==='replacement'&&project.items.some((item)=>item.phaseType==='demolition'&&roofItemQuantity(item,project.zones)>0)&&!project.temporaryWeatherProtectionIncluded?'Protecția provizorie împotriva ploii pe durata demontării nu este confirmată.':null;},
    },
    {
      key: 'roofSystemCompatibilityMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro'||!project.items.some((item)=>['underlay','vapor_control','insulation','covering','waterproofing'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0))return null;return !project.materialCompatibilityConfirmed||!project.manufacturerInstructionsIncluded?'Compatibilitatea straturilor sau instrucțiunile sistemului nu sunt confirmate.':null;},
    },
    {
      key: 'roofSubstrateMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);return project&&project.mode==='pro'&&project.items.some((item)=>['underlay','covering','waterproofing'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0)&&(!project.substrateAccepted||!project.moistureAccepted)?'Starea și umiditatea suportului nu sunt confirmate înainte de acoperire.':null;},
    },
    {
      key: 'roofPitchedLayerRisk', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.system==='pitched').filter((zone)=>{const items=project.items.filter((item)=>item.zoneId===zone.id&&roofItemQuantity(item,project.zones)>0);const phases=new Set(items.map((item)=>item.phaseType));return phases.has('insulation')&&(!phases.has('vapor_control')||!phases.has('ventilation'));}).map((zone)=>zone.name);return zones.length?{message:`Acoperișuri înclinate termoizolate fără control separat al vaporilor și ventilării: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofFlatDrainMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const usedZoneIds=new Set(project.items.filter((item)=>roofItemQuantity(item,project.zones)>0).map((item)=>item.zoneId));const zones=project.zones.filter((zone)=>usedZoneIds.has(zone.id)&&zone.system==='flat'&&zone.drainsCount<=0&&zone.guttersM<=0).map((zone)=>zone.name);return zones.length?{message:`Acoperișuri plate fără receptor sau jgheab măsurat: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofOrphanItems', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zoneIds=new Set(project.zones.map((zone)=>zone.id));const count=project.items.filter((item)=>!zoneIds.has(item.zoneId)).length;return count?{message:`Poziții legate de o zonă inexistentă: ${count}.`,params:{count}}:null;},
    },
    {
      key: 'roofDuplicateItems', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const seen=new Set<string>();let count=0;for(const item of project.items){const key=item.templateKey?`${item.zoneId}|${item.templateKey}`:[item.zoneId,item.phaseType,item.resourceType,item.name.trim().toLocaleLowerCase(),item.quantityBasis].join('|');if(seen.has(key))count+=1;else seen.add(key);}return count?{message:`Poziții posibil dublate în deviz: ${count}.`,params:{count}}:null;},
    },
    {
      key: 'roofSystemZoneMismatch', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.roofSystem==='mixed')return null;const zones=project.zones.filter((zone)=>zone.system!==project.roofSystem).map((zone)=>zone.name);return zones.length?{message:`Tipul zonelor nu corespunde sistemului general: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofRepairAreaMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const used=new Set(project.items.filter((item)=>item.quantityBasis==='repair_area').map((item)=>item.zoneId));const zones=project.zones.filter((zone)=>used.has(zone.id)&&zone.repairAreaM2<=0).map((zone)=>zone.name);return zones.length?{message:`Zone fără suprafața reparației locale: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofRepairAreaExceedsZone', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.repairAreaM2>0&&roofZoneArea(zone)>0&&zone.repairAreaM2>roofZoneArea(zone)+0.01).map((zone)=>zone.name);return zones.length?{message:`Suprafața reparației depășește suprafața zonei: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofPitchedSlopeMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const used=new Set(project.items.filter((item)=>roofItemQuantity(item,project.zones)>0).map((item)=>item.zoneId));const zones=project.zones.filter((zone)=>used.has(zone.id)&&zone.system==='pitched'&&zone.slopeDegrees<=0).map((zone)=>zone.name);return zones.length?{message:`Zone înclinate fără pantă confirmată: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofFlatSlopeMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const used=new Set(project.items.filter((item)=>roofItemQuantity(item,project.zones)>0).map((item)=>item.zoneId));const zones=project.zones.filter((zone)=>used.has(zone.id)&&zone.system==='flat'&&zone.flatSlopePct<=0).map((zone)=>zone.name);return zones.length?{message:`Zone plate fără pantă de proiect confirmată: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofFlatWaterproofingMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.system==='flat'&&project.items.some((item)=>item.zoneId===zone.id&&roofItemQuantity(item,project.zones)>0)&&!project.items.some((item)=>item.zoneId===zone.id&&item.phaseType==='waterproofing'&&roofItemQuantity(item,project.zones)>0)).map((zone)=>zone.name);return zones.length?{message:`Zone plate fără sistem hidroizolant în deviz: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofFlatOverflowUnconfirmed', severity: 'info', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.system==='flat'&&zone.drainsCount>0&&zone.emergencyOverflowsCount<=0).map((zone)=>zone.name);return zones.length?{message:`Preaplinul de urgență nu este confirmat pentru: ${zones.join(', ')}. Verificați soluția proiectată.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofInsulationSpecificationMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>project.items.some((item)=>item.zoneId===zone.id&&item.phaseType==='insulation'&&roofItemQuantity(item,project.zones)>0)&&(zone.insulationThicknessMm<=0||zone.insulationLambdaWmk<=0)).map((zone)=>zone.name);return zones.length?{message:`Zone termoizolate fără grosime și conductivitate λ confirmate: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofAsbestosAreaMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const zones=project.zones.filter((zone)=>zone.existingCovering==='asbestos_cement'&&zone.asbestosAreaM2<=0).map((zone)=>zone.name);return zones.length?{message:`Zone cu azbociment fără suprafață confirmată: ${zones.join(', ')}.`,params:{zones:zones.join(', ')}}:null;},
    },
    {
      key: 'roofAsbestosProfessionalReview', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);return project&&project.mode==='lite'&&project.zones.some((zone)=>zone.existingCovering==='asbestos_cement')?'Azbocimentul necesită plan separat de demontare, ambalare, transport și predare. Treceți în modul Pro.':null;},
    },
    {
      key: 'roofAsbestosControlsMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro'||!project.zones.some((zone)=>zone.existingCovering==='asbestos_cement'))return null;const missing=[['available','not_required'].includes(project.asbestosSurveyStatus),project.asbestosHandlingIncluded,project.asbestosTransportIncluded,project.asbestosDisposalEvidenceIncluded].filter((value)=>!value).length;return missing?{message:`Măsuri/documente pentru azbociment neconfirmate: ${missing}.`,params:{count:missing}}:null;},
    },
    {
      key: 'roofFireSolutionMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro')return null;const relevant=project.items.some((item)=>['structure','deck','insulation','covering','fire_protection'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0);return relevant&&!project.fireSolutionConfirmed?'Soluția de securitate la incendiu nu este confirmată.':null;},
    },
    {
      key: 'roofHighAccessCostMissing', severity: 'info', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.buildingHeightM<6)return null;const access=project.items.some((item)=>['access','logistics','survey_safety'].includes(item.phaseType)&&roofItemQuantity(item,project.zones)>0);return access?null:'Pentru o clădire de cel puțin 6 m nu există o poziție separată de acces, protecție sau ridicare.';},
    },
    {
      key: 'roofForeignPriceMismatch', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project)return null;const count=project.items.filter((item)=>item.sourceCurrency!=='MDL'&&item.sourceUnitPrice>0&&item.sourceExchangeRate>0&&Math.abs(item.sourceUnitPrice*item.sourceExchangeRate-item.unitPriceMdl)>.02).length;return count?{message:`Prețuri finale MDL care nu corespund sursei valutare: ${count}.`,params:{count}}:null;},
    },
    {
      key: 'roofMilestoneDurationMismatch', severity: 'info', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.totalDurationDays<=0||!project.milestones.length)return null;const total=Math.round(project.milestones.reduce((sum,item)=>sum+item.durationDays,0)*100)/100;return Math.abs(total-project.totalDurationDays)>.01?{message:`Durata etapelor este ${total} zile, iar termenul total este ${project.totalDurationDays} zile.`,params:{total,projectTotal:project.totalDurationDays}}:null;},
    },
    {
      key: 'roofQualityHandoverMissing', severity: 'warning', test: (_m, d) => {const project=readRoofProject(d.roofProject);if(!project||project.mode!=='pro'||!project.items.some((item)=>roofItemQuantity(item,project.zones)>0))return null;const missing=[project.hiddenWorksRecordsIncluded,project.materialCertificatesIncluded,project.watertightnessTestIncluded,project.handoverIncluded].filter((value)=>!value).length;return missing?{message:`Controale/documente de predare neconfirmate: ${missing}.`,params:{count:missing}}:null;},
    },
  ],
  constructii: [
    {
      key: 'constructionProjectEmpty', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        return project.phases.every((phase) => phase.items.every((item) => item.quantity <= 0)) ? 'Adăugați cel puțin o lucrare, un material, un utilaj sau un subcontract cu o cantitate mai mare decât zero.' : null;
      },
    },
    {
      key: 'constructionEmptyPhase', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const phases = project.phases.filter((phase) => phase.items.length === 0).map((phase) => phase.name || phase.type);
        return phases.length ? { message: `Etape fără poziții: ${phases.join(', ')}.`, params: { phases: phases.join(', ') } } : null;
      },
    },
    {
      key: 'constructionItemNameMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => !item.name).length;
        return count ? { message: `Poziții fără denumire: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionItemQuantityMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases
          .filter((phase) => phase.items.some((item) => item.quantity > 0))
          .flatMap((phase) => phase.items)
          .filter((item) => item.quantity <= 0).length;
        return count ? { message: `Poziții necompletate în etape active: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionItemPriceMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.quantity > 0 && item.unitPriceMdl <= 0).length;
        return count ? { message: `Poziții fără preț unitar: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionAcceptanceMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.quantity > 0 && !item.acceptanceCriteria).length;
        return count ? { message: `Poziții fără criteriu de acceptare: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionQuantitySourceMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.quantity > 0 && item.quantitySource === 'unknown').length;
        return count ? { message: `Poziții fără sursa cantității: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionPriceEvidenceMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.unitPriceMdl > 0 && (item.priceSource === 'unknown' || (item.priceSource === 'supplier_offer' && (!item.supplier || !item.quoteDate)))).length;
        return count ? { message: `Poziții fără sursă completă a prețului: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionForeignRateMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.sourceCurrency !== 'MDL' && item.sourceUnitPrice > 0 && item.sourceExchangeRate <= 0).length;
        return count ? { message: `Oferte în valută fără curs MDL: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionForeignPriceMismatch', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.sourceCurrency !== 'MDL' && item.sourceUnitPrice > 0 && item.sourceExchangeRate > 0 && Math.abs(item.sourceUnitPrice * item.sourceExchangeRate - item.unitPriceMdl) > 0.02).length;
        return count ? { message: `Prețuri finale MDL care nu corespund sursei valutare: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionHighReserve', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.flatMap((phase) => phase.items).filter((item) => item.resourceType === 'material' && item.reservePct > 20).length;
        return count ? { message: `Materiale cu rezervă peste 20%: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionScheduleMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); return project && project.totalDurationDays <= 0 ? 'Termenul total este stabilit de devizier și nu a fost completat.' : null;
      },
    },
    {
      key: 'constructionMilestonePercentMismatch', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.milestones.length === 0) return null;
        const total = Math.round(project.milestones.reduce((sum, item) => sum + item.paymentPct, 0) * 100) / 100;
        return Math.abs(total - 100) > 0.01 ? { message: `Plățile pe etape însumează ${total}% în loc de 100%.`, params: { total } } : null;
      },
    },
    {
      key: 'constructionMilestoneDurationMismatch', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.totalDurationDays <= 0 || project.milestones.length === 0) return null;
        const total = Math.round(project.milestones.reduce((sum, item) => sum + item.durationDays, 0) * 100) / 100;
        return Math.abs(total - project.totalDurationDays) > 0.01 ? { message: `Durata plăților este ${total} zile, iar termenul total este ${project.totalDurationDays} zile.`, params: { total, projectTotal: project.totalDurationDays } } : null;
      },
    },
    {
      key: 'constructionPhaseDurationMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const count = project.phases.filter((phase) => phase.items.some((item) => item.quantity > 0) && phase.durationDays <= 0).length;
        return count ? { message: `Etape active fără termen: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionDesignNotVerified', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const structural = new Set(['foundations','piles','basement','ground_floor','concrete_frame','slabs','precast','stairs','retaining_walls','roof_structure']);
        return project.phases.some((phase) => structural.has(phase.type) && phase.items.some((item) => item.quantity > 0)) && project.projectStatus !== 'verified' ? 'Pentru lucrările structurale proiectul de execuție verificat nu este confirmat.' : null;
      },
    },
    {
      key: 'constructionGeotechnicalMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const relevant = new Set(['excavation','foundations','piles','basement','retaining_walls']);
        return project.phases.some((phase) => relevant.has(phase.type) && phase.items.some((item) => item.quantity > 0)) && !['available','not_required'].includes(project.geotechnicalStatus) ? 'Studiul geotehnic nu este confirmat pentru lucrările de teren/fundații.' : null;
      },
    },
    {
      key: 'constructionTopographyMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const active = project.phases.some((phase) => phase.items.some((item) => item.quantity > 0));
        return active && project.workType !== 'repair' && !['available','not_required'].includes(project.topographicStatus) ? 'Ridicarea topografică nu este confirmată.' : null;
      },
    },
    {
      key: 'constructionAuthorizationIncomplete', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.workType === 'repair' || project.phases.every((phase) => phase.items.every((item) => item.quantity <= 0))) return null;
        const missing = [project.urbanismCertificateStatus, project.buildingPermitStatus].filter((status) => !['available','not_required'].includes(status)).length;
        return missing ? { message: `Decizii/acte de autorizare neconfirmate: ${missing}.`, params: { count: missing } } : null;
      },
    },
    {
      key: 'constructionLandRightsMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); return project && project.workType !== 'repair' && project.phases.some((phase) => phase.items.some((item) => item.quantity > 0)) && !project.landRightsConfirmed ? 'Dreptul asupra terenului/imobilului nu este confirmat.' : null;
      },
    },
    {
      key: 'constructionSupervisionMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.phases.every((phase) => phase.items.every((item) => item.quantity <= 0))) return null;
        const count = [project.technicalSupervisorAssigned, project.responsibleTechnicalExecutorAssigned].filter((value) => !value).length;
        return count ? { message: `Responsabili tehnici neconfirmați: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionAuthorSupervisionMissing', severity: 'info', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const structural = new Set(['foundations','piles','basement','ground_floor','concrete_frame','slabs','precast','stairs','retaining_walls','roof_structure']);
        const active = project.phases.some((phase) => structural.has(phase.type) && phase.items.some((item) => item.quantity > 0));
        return active && !project.authorSupervisionIncluded ? 'Supravegherea de autor nu este confirmată pentru lucrările structurale.' : null;
      },
    },
    {
      key: 'constructionSafetyPlanMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); return project && project.phases.some((phase) => phase.items.some((item) => item.quantity > 0)) && !project.healthSafetyPlanIncluded ? 'Planul de securitate și sănătate pentru șantier nu este confirmat.' : null;
      },
    },
    {
      key: 'constructionQualityDocumentsMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.phases.every((phase) => phase.items.every((item) => item.quantity <= 0))) return null;
        const count = [project.technicalBookIncluded, project.hiddenWorksRecordsIncluded, project.materialCertificatesIncluded].filter((value) => !value).length;
        return count ? { message: `Documente de calitate neconfirmate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionReceptionMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project || project.phases.every((phase) => phase.items.every((item) => item.quantity <= 0))) return null;
        const count = [project.receptionAtCompletionIncluded, project.finalReceptionIncluded].filter((value) => !value).length;
        return count ? { message: `Etape de recepție neconfirmate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'constructionConcreteQualityMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const concrete = new Set(['foundations','basement','ground_floor','concrete_frame','slabs','stairs','retaining_walls']);
        const hasConcrete = project.phases.some((phase) => concrete.has(phase.type) && phase.items.some((item) => item.quantity > 0));
        const hasQuality = project.phases.some((phase) => phase.type === 'quality_control' && phase.items.some((item) => item.quantity > 0));
        return hasConcrete && !hasQuality ? 'Sunt lucrări de beton, dar nu există poziții separate pentru probe/controlul calității.' : null;
      },
    },
    {
      key: 'constructionDemolitionWasteMissing', severity: 'warning', test: (_m, d) => {
        const project = readConstructionProject(d.constructionProject); if (!project) return null;
        const hasDemolition = project.phases.some((phase) => phase.type === 'demolition' && phase.items.some((item) => item.quantity > 0));
        const hasWaste = project.phases.some((phase) => phase.type === 'logistics' && phase.items.some((item) => item.quantity > 0 && /deșeu|deseu|мусор|waste/i.test(item.name)));
        return hasDemolition && !hasWaste ? 'Sunt demolări, dar evacuarea deșeurilor nu este inclusă explicit.' : null;
      },
    },
  ],
  'lucrari-finisaj': [
    {
      key: 'finishingProjectHasNoRooms',
      severity: 'warning',
      test: (_m, d) => {
        const project = readFinishingProject(d.finishingProject);
        return project && project.rooms.length === 0 ? 'Adăugați cel puțin o încăpere.' : null;
      },
    },
    {
      key: 'finishingEmptyRoom',
      severity: 'warning',
      test: (_m, d) => {
        const empty = readFinishingProject(d.finishingProject)?.rooms.filter((room) => room.works.length === 0) ?? [];
        return empty.length ? { message: `Încăperi fără lucrări: ${empty.map((room) => room.name).join(', ')}.`, params: { rooms: empty.map((room) => room.name).join(', ') } } : null;
      },
    },
    {
      key: 'finishingWorkWithoutQuantity',
      severity: 'warning',
      test: (_m, d) => {
        const count = readFinishingProject(d.finishingProject)?.rooms.flatMap((room) => room.works).filter((work) => work.quantity <= 0).length ?? 0;
        return count ? { message: `Lucrări fără cantitate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'finishingWallFinishOverlap',
      severity: 'warning',
      test: (_m, d) => {
        const rooms = readFinishingProject(d.finishingProject)?.rooms.filter((room) => {
          if (room.wallAreaM2 <= 0) return false;
          const finish = room.works.filter((work) => work.surface === 'walls' && ['paint','wallpaper','decorative_plaster'].includes(work.type)).reduce((sum, work) => sum + work.quantity, 0);
          return finish > room.wallAreaM2 * 1.02;
        }) ?? [];
        return rooms.length ? { message: `Finisajele finale ale pereților se suprapun în: ${rooms.map((room) => room.name).join(', ')}.`, params: { rooms: rooms.map((room) => room.name).join(', ') } } : null;
      },
    },
    {
      key: 'finishingFloorFinishOverlap',
      severity: 'warning',
      test: (_m, d) => {
        const rooms = readFinishingProject(d.finishingProject)?.rooms.filter((room) => {
          if (room.floorAreaM2 <= 0) return false;
          const finish = room.works.filter((work) => work.surface === 'floor' && ['tile','flooring','parquet'].includes(work.type)).reduce((sum, work) => sum + work.quantity, 0);
          return finish > room.floorAreaM2 * 1.02;
        }) ?? [];
        return rooms.length ? { message: `Finisajele finale ale pardoselii se suprapun în: ${rooms.map((room) => room.name).join(', ')}.`, params: { rooms: rooms.map((room) => room.name).join(', ') } } : null;
      },
    },
    {
      key: 'finishingBaseboardExceedsPerimeter',
      severity: 'info',
      test: (_m, d) => {
        const rooms = readFinishingProject(d.finishingProject)?.rooms.filter((room) => room.perimeterM > 0 && room.works.filter((work) => work.type === 'baseboards').reduce((sum, work) => sum + work.quantity, 0) > room.perimeterM * 1.1) ?? [];
        return rooms.length ? { message: `Lungimea plintelor depășește perimetrul măsurat în: ${rooms.map((room) => room.name).join(', ')}.`, params: { rooms: rooms.map((room) => room.name).join(', ') } } : null;
      },
    },
    {
      key: 'finishingWetRoomWithoutWaterproofing',
      severity: 'info',
      test: (_m, d) => {
        const rooms = readFinishingProject(d.finishingProject)?.rooms.filter((room) => room.type === 'bathroom' && room.works.some((work) => work.type === 'tile') && !room.works.some((work) => work.type === 'waterproofing')) ?? [];
        return rooms.length ? { message: `Placare în zone umede fără hidroizolație indicată: ${rooms.map((room) => room.name).join(', ')}.`, params: { rooms: rooms.map((room) => room.name).join(', ') } } : null;
      },
    },
  ],
  'it-web': [
    {
      key: 'webProjectEmpty', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        return project.pages.length === 0 && project.features.length === 0 && project.integrations.length === 0 && project.expenses.length === 0 && project.supportHours <= 0 ? 'Adăugați cel puțin o pagină, funcție, integrare sau serviciu.' : null;
      },
    },
    {
      key: 'webScopeNameMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const count = [...project.pages, ...project.features, ...project.integrations].filter((item) => !item.name).length;
        return count ? { message: `Poziții fără denumire: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webScopePriceMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const count = [...project.pages, ...project.features, ...project.integrations].filter((item) => item.quantity > 0 && (item.pricingMode === 'fixed' ? item.fixedPriceMdl <= 0 : Object.values(item.effort).every((hours) => hours <= 0))).length;
        return count ? { message: `Poziții fără preț fix sau ore estimate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webRoleRateMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const scoped = [...project.pages, ...project.features, ...project.integrations].filter((item) => item.quantity > 0 && item.pricingMode === 'hours');
        const roles = Object.keys(project.rates).filter((role) => project.rates[role as keyof typeof project.rates] <= 0 && scoped.some((item) => item.effort[role as keyof typeof item.effort] > 0));
        return roles.length ? { message: `Roluri utilizate fără tarif orar: ${roles.join(', ')}.`, params: { roles: roles.join(', ') } } : null;
      },
    },
    {
      key: 'webAcceptanceMissing', severity: 'info', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const count = [...project.pages, ...project.features, ...project.integrations].filter((item) => item.quantity > 0 && !item.acceptanceCriteria).length;
        return count ? { message: `Poziții fără criteriu de acceptare: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webEcommercePaymentMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || !['ecommerce','marketplace'].includes(project.type)) return null;
        return project.paymentMethodConfirmed || project.integrations.some((item) => item.type === 'payment') ? null : 'Magazinul online nu are o metodă de plată sau o integrare de plată definită.';
      },
    },
    {
      key: 'webEcommerceLegalMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || !['ecommerce','marketplace'].includes(project.type)) return null;
        const count = [project.sellerInfoConfirmed, project.termsIncluded, project.deliveryPolicyIncluded, project.returnPolicyIncluded, project.fiscalizationDecisionConfirmed].filter((value) => !value).length;
        return count ? { message: `Decizii juridice/comerciale neconfirmate pentru magazin: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webPrivacyIncomplete', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || !project.processesPersonalData) return null;
        const count = [project.controllerDefined, project.legalBasisDefined, project.retentionDefined, project.processorsRecorded, project.privacyPolicyIncluded].filter((value) => !value).length;
        return count ? { message: `Decizii privind datele cu caracter personal neconfirmate: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webPrivacyDecisionMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const likelyPersonalData = ['ecommerce','marketplace','portal','crm','saas'].includes(project.type) || project.features.some((item) => ['authentication','ecommerce','user_portal'].includes(item.type));
        return likelyPersonalData && !project.processesPersonalData ? 'Proiectul probabil prelucrează date personale; decizia trebuie confirmată.' : null;
      },
    },
    {
      key: 'webSensitiveDataInconsistent', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        return (project.sensitiveData || project.childrenData) && !project.processesPersonalData ? 'Sunt indicate date sensibile/ale copiilor, dar prelucrarea datelor personale nu este bifată.' : null;
      },
    },
    {
      key: 'webCookieConsentMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        return project.integrations.some((item) => item.type === 'analytics') && !project.cookieConsentIncluded ? 'Analytics este inclus, dar mecanismul de consimțământ cookie nu este confirmat.' : null;
      },
    },
    {
      key: 'webIntegrationDocumentationMissing', severity: 'info', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const names = project.integrations.filter((item) => !item.documentationAvailable).map((item) => item.name || item.provider || 'Integrare');
        return names.length ? { message: `Integrări fără documentație API confirmată: ${names.join(', ')}.`, params: { integrations: names.join(', ') } } : null;
      },
    },
    {
      key: 'webMigrationScopeMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || project.engagement !== 'migration') return null;
        return project.features.some((item) => item.type === 'migration') ? null : 'Proiectul este o migrare, dar nu conține o poziție de migrare/import.';
      },
    },
    {
      key: 'webDomainOwnershipRisk', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || project.domainStatus === 'not_needed') return null;
        return project.domainRegistrant !== 'client' ? 'Registrantul domeniului nu este confirmat ca fiind clientul.' : null;
      },
    },
    {
      key: 'webBackupMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const needsBackend = project.features.length > 0 || project.integrations.length > 0 || project.pages.some((item) => ['dashboard','admin','checkout'].includes(item.type));
        return needsBackend && !project.backupsIncluded ? 'Aplicația dinamică nu are backup confirmat.' : null;
      },
    },
    {
      key: 'webScheduleMissing', severity: 'info', test: (_m, d) => {
        const project = readWebProject(d.webProject); return project && project.totalDurationDays <= 0 ? 'Termenul total de realizare nu este indicat.' : null;
      },
    },
    {
      key: 'webMilestonePercentMismatch', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project || project.milestones.length === 0) return null;
        const total = Math.round(project.milestones.reduce((sum, item) => sum + item.paymentPct, 0) * 100) / 100;
        return Math.abs(total - 100) > 0.01 ? { message: `Plățile etapelor însumează ${total}% în loc de 100%.`, params: { total } } : null;
      },
    },
    {
      key: 'webForeignRateMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        const count = project.expenses.filter((item) => item.paidBy === 'provider' && item.currency !== 'MDL' && item.amount > 0 && item.exchangeRate <= 0 && item.saleAmountMdl <= 0).length;
        return count ? { message: `Cheltuieli în valută fără curs sau preț MDL: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'webSupportPriceMissing', severity: 'warning', test: (_m, d) => {
        const project = readWebProject(d.webProject); if (!project) return null;
        return project.supportHours > 0 && project.supportRateMdl <= 0 ? 'Sunt incluse ore de suport fără tarif.' : null;
      },
    },
  ],
  'it-hardware': [
    {
      key: 'itProjectEmpty', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        return project.devices.length === 0 && project.generalServices.length === 0 ? 'Adăugați cel puțin un echipament sau serviciu IT.' : null;
      },
    },
    {
      key: 'itEmptyDevice', severity: 'warning', test: (_m, d) => {
        const names = readItProject(d.itProject)?.devices.filter((device) => device.equipment.length === 0 && device.services.length === 0).map((device) => device.name) ?? [];
        return names.length ? { message: `Echipamente fără poziții sau servicii: ${names.join(', ')}.`, params: { devices: names.join(', ') } } : null;
      },
    },
    {
      key: 'itEquipmentIdentityMissing', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        const count = project.devices.flatMap((device) => device.equipment).filter((item) => item.source === 'provider' && !item.model && !item.name).length;
        return count ? { message: `Poziții furnizate fără model sau denumire: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'itEquipmentPriceMissing', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        const count = project.devices.flatMap((device) => device.equipment).filter((item) => item.source === 'provider' && item.quantity > 0 && equipmentSaleUnitMdl(item) <= 0).length;
        return count ? { message: `Poziții furnizate fără preț de vânzare: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'itForeignExchangeRateMissing', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        const count = project.devices.flatMap((device) => device.equipment).filter((item) => item.source === 'provider' && item.purchaseCurrency !== 'MDL' && item.purchaseUnitPrice > 0 && item.exchangeRate <= 0).length;
        return count ? { message: `Poziții în valută fără curs de schimb: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'itWarrantyMissing', severity: 'info', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project || project.customerType !== 'private') return null;
        const count = project.devices.flatMap((device) => device.equipment).filter((item) => item.source === 'provider' && item.quantity > 0 && item.warrantyMonths <= 0).length;
        return count ? { message: `Poziții B2C fără termen de garanție indicat: ${count}.`, params: { count } } : null;
      },
    },
    {
      key: 'itAssemblyIncomplete', severity: 'warning', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => {
          if (!device.services.some((service) => service.type === 'assembly' && service.quantity > 0)) return false;
          const types = new Set(device.equipment.map((item) => item.type));
          const coreComplete = types.has('cpu') && types.has('motherboard') && types.has('ram') && types.has('psu') && types.has('case');
          const hasStorage = types.has('nvme') || types.has('sata_ssd') || types.has('hdd');
          return !coreComplete || !hasStorage;
        }).map((device) => device.name) ?? [];
        return devices.length ? { message: `Configurații pentru asamblare fără componentele de bază: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itCompatibilityUnconfirmed', severity: 'warning', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => device.services.some((service) => ['assembly','component_installation'].includes(service.type) && service.quantity > 0) && !device.compatibilityConfirmed).map((device) => device.name) ?? [];
        return devices.length ? { message: `Compatibilitatea componentelor nu este confirmată: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itPowerSizingUnconfirmed', severity: 'info', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => device.services.some((service) => service.type === 'assembly' && service.quantity > 0) && !device.powerSizingConfirmed).map((device) => device.name) ?? [];
        return devices.length ? { message: `Alimentarea și răcirea nu sunt confirmate: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itNetworkTestingUnconfirmed', severity: 'info', test: (_m, d) => {
        const networkTypes = new Set(['router','firewall','switch','access_point','controller','rack','patch_panel','network_cable','fiber_cable','data_outlet','patch_cord','sfp']);
        const devices = readItProject(d.itProject)?.devices.filter((device) => (device.type === 'network' || device.services.some((service) => service.type === 'network' && service.quantity > 0) || device.equipment.some((item) => networkTypes.has(item.type))) && !device.networkTestingConfirmed).map((device) => device.name) ?? [];
        return devices.length ? { message: `Testarea liniilor/rețelei nu este confirmată: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itRepairApprovalMissing', severity: 'info', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => device.services.some((service) => service.type === 'repair' && service.quantity > 0) && !device.repairApproved).map((device) => device.name) ?? [];
        return devices.length ? { message: `Aprobarea reparației după diagnosticare nu este confirmată: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itLicenseStatusMissing', severity: 'warning', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => device.services.some((service) => service.type === 'os_install' && service.quantity > 0) && device.licenseStatus === 'not_applicable').map((device) => device.name) ?? [];
        return devices.length ? { message: `Instalare sistem fără statutul licenței: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itDataAuthorizationMissing', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        const touchesData = [...project.devices.flatMap((device) => device.services), ...project.generalServices].some((service) => ['data_migration','backup','data_recovery','data_wipe'].includes(service.type) && service.quantity > 0);
        return touchesData && !project.dataAccessAuthorized ? 'Serviciile asupra datelor necesită autorizarea clientului.' : null;
      },
    },
    {
      key: 'itBackupDecisionMissing', severity: 'warning', test: (_m, d) => {
        const project = readItProject(d.itProject); if (!project) return null;
        const touchesData = [...project.devices.flatMap((device) => device.services), ...project.generalServices].some((service) => ['data_migration','data_recovery','repair'].includes(service.type) && service.quantity > 0);
        return touchesData && project.backupStatus === 'not_confirmed' ? 'Confirmați situația copiei de rezervă înainte de lucrul cu datele.' : null;
      },
    },
    {
      key: 'itRepairWithoutDiagnostic', severity: 'info', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => device.services.some((service) => service.type === 'repair' && service.quantity > 0) && !device.services.some((service) => service.type === 'diagnostic' && service.quantity > 0)).map((device) => device.name) ?? [];
        return devices.length ? { message: `Reparații fără diagnostic inclus: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
    {
      key: 'itServerProtectionReview', severity: 'info', test: (_m, d) => {
        const devices = readItProject(d.itProject)?.devices.filter((device) => ['server','nas'].includes(device.type) && !device.services.some((service) => service.type === 'backup') && !device.equipment.some((item) => item.type === 'ups')).map((device) => device.name) ?? [];
        return devices.length ? { message: `Server/NAS fără backup sau UPS confirmat: ${devices.join(', ')}.`, params: { devices: devices.join(', ') } } : null;
      },
    },
  ],
};

const UNIVERSAL_CHECKS: Check[] = [
  {
    // A module the estimator switched on deliberately but left without a quantity is
    // hidden by requiresQtyKeys and silently priced at nothing. Modules that are on by
    // default are excluded — an untouched default is not a mistake worth flagging.
    key: 'optionalModuleWithoutQuantity',
    severity: 'warning',
    test: (m, d, config) => {
      if (!config) return null;
      const enabled = readEnabledModules(d);
      if (!enabled) return null;

      const missing = (config.workModules ?? [])
        .filter(
          (module) =>
            module.defaultEnabled === false &&
            enabled.includes(module.key) &&
            (module.requiresQtyKeys?.length ?? 0) > 0 &&
            module.requiresQtyKeys!.every((key) => (m[key] ?? 0) <= 0),
        )
        .map((module) => module.label);

      if (!missing.length) return null;
      return {
        message: `Module activate fără cantitate introdusă: ${missing.join(', ')}. Completați cantitățile — altfel etapele nu apar în deviz.`,
        params: { modules: missing.join(', ') },
      };
    },
  },
  {
    key: 'requiresManualReview',
    severity: 'warning',
    test: (m) =>
      (m.requiresManualReview ?? 0) > 0
        ? 'Calculul de preț necesită verificare manuală (parametri în afara intervalului standard).'
        : null,
  },
];

export function runSanityChecks(
  categorySlug: string | null | undefined,
  measurements: MeasurementMap,
  diagnostic: Record<string, unknown> | null | undefined,
  config?: EstimateBlueprintConfig | null,
): SanityWarning[] {
  const diag = diagnostic ?? {};
  const warnings: SanityWarning[] = [];

  const universal = categorySlug && CATEGORIES_WITH_OWN_MODULE_QUANTITY_CHECK.has(categorySlug)
    ? UNIVERSAL_CHECKS.filter((check) => check.key !== 'optionalModuleWithoutQuantity')
    : UNIVERSAL_CHECKS;

  const all = [...universal, ...(categorySlug ? CHECKS_BY_SLUG[categorySlug] ?? [] : [])];
  for (const check of all) {
    const result = check.test(measurements, diag, config);
    if (!result) continue;
    warnings.push(
      typeof result === 'string'
        ? { key: check.key, severity: check.severity, message: result }
        : { key: check.key, severity: check.severity, message: result.message, params: result.params },
    );
  }
  return warnings;
}

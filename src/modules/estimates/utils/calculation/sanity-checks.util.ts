import type { MeasurementMap } from '../../pricing/pricing-engine.service';
import type { EstimateBlueprintConfig } from '../../../../../prisma/estimates/estimate-blueprint-config.types';
import { readPlumbingProject } from '../../pricing/category/plumbing/plumbing-project';
import { readElectricalProject } from '../../pricing/category/electrical/electrical-project';
import { readFinishingProject } from '../../pricing/category/finishing/finishing-project';
import { readFacadeProject } from '../../pricing/category/facade/facade-project';
import { readClimateProject } from '../../pricing/category/climate/climate-project';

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
]);

function readEnabledModules(d: Record<string, unknown>): string[] | null {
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
        if (!project || project.mode !== 'professional') return null;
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
      key: 'solarPowerConversionMissing',
      severity: 'warning',
      test: (m, d) => {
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
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => zone.openingsAreaM2 > zone.grossAreaM2 || zone.netAreaM2 > zone.grossAreaM2) ?? [];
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
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => zone.netAreaM2 <= 0 && zone.works.some((work) => areaWorks.has(work.type) && work.quantity > 0)) ?? [];
        return zones.length ? { message: `Sunt lucrări pe suprafață, dar lipsește suprafața netă măsurată: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } } : null;
      },
    },
    {
      key: 'facadeInsulationFixingsMissing',
      severity: 'warning',
      test: (_m, d) => {
        const zones = readFacadeProject(d.facadeProject)?.zones.filter((zone) => zone.works.some((work) => work.type === 'insulation' && work.quantity > 0) && zone.dowelQty <= 0) ?? [];
        return zones.length ? { message: `Nu este confirmat numărul diblurilor: ${zones.map((zone) => zone.name).join(', ')}.`, params: { zones: zones.map((zone) => zone.name).join(', ') } } : null;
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
            return zone.netAreaM2 > 0 && Math.max(decorative, painting) > zone.netAreaM2;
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
          const zones = project.zones.filter((zone) => zone.netAreaM2 > 0 && zone.works.filter((work) => work.type === 'repairs').reduce((sum, work) => sum + work.quantity, 0) > zone.netAreaM2);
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
  ],
  pavaj: [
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
  acoperis: [
    {
      key: 'interactiveRoofDrawingRequired',
      severity: 'warning',
      test: (m) => {
        if ((m.requiresInteractiveDrawing ?? 0) > 0) {
          return 'Acoperișul are geometrie cu risc (pantă, formă, dolii, coșuri sau ferestre) — completați/verificați desenul înainte de ofertă finală.';
        }
        return null;
      },
    },
    {
      key: 'steepSlopeNoteworthy',
      severity: 'info',
      test: (m) => {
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
        const enabled = Array.isArray(d.enabledWorkModules) ? d.enabledWorkModules : [];
        if (enabled.includes('valleys') && (m.valleyLengthM ?? 0) <= 0) {
          return 'Dolii (endova) este activată, dar lungimea este 0. Introduceți lungimea doliilor sau dezactivați modulul.';
        }
        return null;
      },
    },
  ],
  constructii: [],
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
  'it-web': [],
  'it-hardware': [],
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

import type { MeasurementMap } from '../../pricing/pricing-engine.service';
import type { EstimateBlueprintConfig } from '../../../../../prisma/estimates/estimate-blueprint-config.types';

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
  elektrika: [],
  santehnika: [],
  clima: [],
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
      key: 'facadeInsulationThicknessMissing',
      severity: 'warning',
      test: (m, d) => {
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
  'lucrari-finisaj': [],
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

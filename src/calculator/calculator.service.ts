import { BadRequestException, Injectable } from '@nestjs/common';
import { CATEGORY_BLUEPRINTS } from '../../prisma/estimates/estimate-blueprints/registry';
import { translateBlueprintText } from '../../prisma/estimates/i18n/blueprint-text';
import type { EstimateBlueprintConfig } from '../../prisma/estimates/estimate-blueprint-config.types';
import { applyBlueprintDefaults } from '../modules/estimates/utils/blueprint/apply-blueprint-defaults.util';
import { readEnabledWorkModulesForCategory } from '../modules/estimates/utils/blueprint/work-modules.util';
import {
  resolveAccessDifficultyLaborMultiplier,
  resolveAccessDifficultyMaterialMultiplier,
  resolveAccessDifficultyLevel,
} from '../modules/estimates/utils/calculation/access-difficulty.util';
import {
  normalizeUrgency,
  resolveUrgencyLaborMultiplier,
  resolveUrgencyMaterialMultiplier,
} from '../modules/estimates/utils/calculation/urgency.util';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import type { PricingRuleLine } from '../modules/estimates/pricing/engine/pricing-engine.types';
import { distributeCurrencyAmount } from '../modules/estimates/pricing/pricing-engine-utils';
import { round2 } from '../modules/estimates/estimate.constants';
import { runSanityChecks, type SanityWarning } from '../modules/estimates/utils/calculation/sanity-checks.util';
import { validateCustomFieldsAnswers } from '../modules/estimates/utils/blueprint/estimate-custom-fields-validation.util';
import type { CalculateDto, CustomEstimateItemDto } from './calculate.dto';
import { sanitizePlan2d, sanitizeRecord } from './input-limits';
import { CATEGORY_META, type CategorySlug } from './category-meta';
import { localizeBlueprint } from './blueprint-view';
import { applyEstimatorUnitPrices } from './estimator-pricing';
import { itProjectModules, readItProject } from '../modules/estimates/pricing/category/it-hardware/it-hardware-project';
import { readWebProject, webProjectModules } from '../modules/estimates/pricing/category/it-web/web-project';
import { constructionProjectModules, constructionStageDurations, readConstructionProject } from '../modules/estimates/pricing/category/constructii/construction-project';
import { readRoofProject, roofProjectModules } from '../modules/estimates/pricing/category/roofing/roof-project';
import { joineryArea, readWindowsDoorsProject, windowsDoorsProjectModules } from '../modules/estimates/pricing/category/windows-doors/windows-doors-project';
import { readSolarProject, solarAcPowerKw, solarBatteryUsableKwh, solarDcPowerKwp, solarProjectModules } from '../modules/estimates/pricing/category/solar/solar-project';
import { pavingProjectMeasurements, pavingProjectModules, readPavingProject } from '../modules/estimates/pricing/category/pavaj/paving-project';
import { effectiveFacadeAreas, readFacadeProject } from '../modules/estimates/pricing/category/facade/facade-project';

const PRICE_BOOK = {
  version: 'estimator-manual-v1',
  currency: 'MDL',
  status: 'estimator-input',
  region: 'Republica Moldova',
  pricedAt: null,
} as const;

const RU_PROJECT_UNITS: Record<string, string> = {
  buc: 'шт.',
  ore: 'ч',
  zi: 'дн.',
  'cursă': 'рейс',
  set: 'компл.',
  lot: 'лот',
};

type StageResult = {
  code: string;
  name: string;
  durationDays: number | null;
  laborTotal: number;
  materialTotal: number;
  total: number;
  lines: PricingRuleLine[];
};

type CustomStageLines = {
  code: string;
  name: string;
  lines: PricingRuleLine[];
};

@Injectable()
export class CalculatorService {
  constructor(private readonly pricing: EstimatePricingEngine) {}

  listCategories(locale: 'ro' | 'ru') {
    return Object.entries(CATEGORY_META).map(([slug, meta]) => {
      const config = CATEGORY_BLUEPRINTS[slug as CategorySlug];
      return {
        slug,
        name: meta[locale],
        image: meta.image,
        moduleCount: config.workModules?.length ?? 0,
        fieldCount: config.customFields?.length ?? 0,
      };
    });
  }

  getCategory(slug: string, locale: 'ro' | 'ru') {
    if (!(slug in CATEGORY_META)) return null;
    const typedSlug = slug as CategorySlug;
    const config = CATEGORY_BLUEPRINTS[typedSlug];
    const defaults = applyBlueprintDefaults(config, {
      enabledWorkModules: [],
    });
    return {
      slug,
      name: CATEGORY_META[typedSlug][locale],
      image: CATEGORY_META[typedSlug].image,
      config: localizeBlueprint(config, locale),
      defaults,
      priceBook: PRICE_BOOK,
    };
  }

  calculate(input: CalculateDto) {
    const slug = input.categorySlug as CategorySlug;
    const config = CATEGORY_BLUEPRINTS[slug];
    if (!config) throw new BadRequestException('Unsupported category');

    const locale = input.locale ?? 'ru';
    const rawDiagnostic = sanitizeRecord(input.diagnostic, 'diagnostic');
    const validation = validateCustomFieldsAnswers(config, rawDiagnostic, {
      strictUnknownKeys: true,
      ignoreRequired: true,
    });
    if (!validation.ok) {
      throw new BadRequestException({ message: 'Invalid diagnostic fields', fields: validation.fields });
    }
    const diagnostic = applyBlueprintDefaults(config, rawDiagnostic);
    const plan2d = sanitizePlan2d(input.plan2d);
    let measurements = this.pricing.deriveMeasurements(plan2d, diagnostic, slug, null);
    measurements = this.pricing.applyDiagnosticIncrements(config, measurements, diagnostic);

    const estimatorPricing = applyEstimatorUnitPrices(config, input.unitPrices);
    const customPricing = this.pricing.applyCustomPricingOverrides(
      config,
      measurements,
      diagnostic,
      estimatorPricing.rules,
      config.defaultStages,
      slug,
    );
    measurements = customPricing.measurements;

    const itProject = slug === 'it-hardware' ? readItProject(diagnostic.itProject) : null;
    const webProject = slug === 'it-web' ? readWebProject(diagnostic.webProject) : null;
    const constructionProject = slug === 'constructii' ? readConstructionProject(diagnostic.constructionProject) : null;
    const roofProject = slug === 'acoperis' ? readRoofProject(diagnostic.roofProject) : null;
    const windowsDoorsProject = slug === 'okna-dveri' ? readWindowsDoorsProject(diagnostic.windowsDoorsProject) : null;
    const solarProject = slug === 'panouri-solare' ? readSolarProject(diagnostic.solarProject) : null;
    const pavingProject = slug === 'pavaj' ? readPavingProject(diagnostic.pavingProject) : null;
    const facadeProject = slug === 'fatade' ? readFacadeProject(diagnostic.facadeProject) : null;
    const usesDirectProjectPricing = Boolean(itProject || webProject || constructionProject || roofProject || windowsDoorsProject || solarProject);
    const enabledModules = itProject
      ? itProjectModules(itProject)
      : webProject
        ? webProjectModules(webProject)
        : constructionProject
          ? constructionProjectModules(constructionProject)
          : roofProject
            ? roofProjectModules(roofProject)
            : windowsDoorsProject
            ? windowsDoorsProjectModules(windowsDoorsProject)
            : solarProject
              ? solarProjectModules(solarProject)
              : pavingProject
                ? pavingProjectModules(pavingProject)
                : readEnabledWorkModulesForCategory(slug, diagnostic, config);
    const accessLevel = resolveAccessDifficultyLevel(
      input.accessDifficulty,
      diagnostic,
      input.siteFloor,
    );
    const urgencyLevel = normalizeUrgency(input.urgency);
    // Structured builders contain final client-facing unit prices. Legacy
    // difficulty/urgency coefficients must not silently alter these prices,
    // nor may a stale legacy switch remove their material lines.
    const laborMultiplier = usesDirectProjectPricing
      ? 1
      : round2(
          resolveAccessDifficultyLaborMultiplier(config, accessLevel) *
            resolveUrgencyLaborMultiplier(config, urgencyLevel),
        );
    const materialMultiplier = usesDirectProjectPricing
      ? 1
      : round2(
          resolveAccessDifficultyMaterialMultiplier(config, accessLevel) *
            resolveUrgencyMaterialMultiplier(config, urgencyLevel),
        );
    const includeMaterials = usesDirectProjectPricing || diagnostic.materialIncluded !== false;
    const calculationRules = locale === 'ru'
      ? customPricing.rules.map((rule) => (rule.priceKey?.startsWith('it-project#') || rule.priceKey?.startsWith('web-project#') || rule.priceKey?.startsWith('construction-project#') || rule.priceKey?.startsWith('roof-project#') || rule.priceKey?.startsWith('windows-doors-project#')) && rule.descriptionRu ? { ...rule, description: rule.descriptionRu } : rule)
      : customPricing.rules;
    let lines = this.pricing.buildLinesFromRules(calculationRules, measurements, {
      enabledWorkModules: enabledModules,
      config,
      laborMultiplier,
      materialMultiplier,
      includeMaterials,
      diagnostic,
    });
    if (locale === 'ru') {
      lines = lines.map((line) => (line.ruleKey.startsWith('roof-project#') || line.ruleKey.startsWith('construction-project#'))
        ? { ...line, unit: RU_PROJECT_UNITS[line.unit] ?? line.unit }
        : line);
    }

    lines = this.appendDefaultLabor(
      config,
      lines,
      enabledModules,
      measurements,
      customPricing.customLaborTotal,
    );

    const customStages = this.buildCustomItemStages(
      input.customItems ?? [],
      laborMultiplier,
      materialMultiplier,
      includeMaterials,
    );
    lines = [...lines, ...customStages.flatMap((stage) => stage.lines)];

    const pricedByEstimator = (line: PricingRuleLine) => line.source === 'rule' || line.source.startsWith('custom-item');
    const missingPriceLines = lines.filter((line) => pricedByEstimator(line) && line.unitPrice <= 0);
    const missingRuleKeys = [...new Set(missingPriceLines.map((line) => line.ruleKey))];
    const requiredRuleKeys = [...new Set(lines
      .filter(pricedByEstimator)
      .map((line) => line.ruleKey))];

    const localizedConfig = localizeBlueprint(config, locale);
    const blueprintStages = localizedConfig.defaultStages.map<StageResult>((stage) => {
      const stageLines = lines
        .filter((line) => line.stageCode === stage.code)
        .map((line) => ({
          ...line,
          description: line.source === 'stage-default' || line.source === 'custom-total-override'
            ? `${locale === 'ru' ? 'Стоимость работ' : 'Cost manoperă'} — ${stage.name}`
            : translateBlueprintText(line.description, locale),
        }));
      const laborTotal = round2(
        stageLines.filter((line) => line.kind === 'labor').reduce((sum, line) => sum + line.lineTotal, 0),
      );
      const materialTotal = round2(
        stageLines.filter((line) => line.kind === 'material').reduce((sum, line) => sum + line.lineTotal, 0),
      );
      return {
        code: stage.code,
        name: stage.name,
        // The calculator must not invent a delivery schedule from blueprint defaults.
        // Only the estimator-provided total duration is authoritative.
        durationDays: null,
        laborTotal,
        materialTotal,
        total: round2(laborTotal + materialTotal),
        lines: stageLines,
      };
    }).filter((stage) => stage.lines.length > 0);

    const customStageResults = customStages.map<StageResult>((stage) => {
      const laborTotal = round2(
        stage.lines.filter((line) => line.kind === 'labor').reduce((sum, line) => sum + line.lineTotal, 0),
      );
      const materialTotal = round2(
        stage.lines.filter((line) => line.kind === 'material').reduce((sum, line) => sum + line.lineTotal, 0),
      );
      return {
        code: stage.code,
        name: stage.name,
        durationDays: null,
        laborTotal,
        materialTotal,
        total: round2(laborTotal + materialTotal),
        lines: stage.lines,
      };
    });
    let stages = [...blueprintStages, ...customStageResults];
    if (constructionProject) {
      const durations = constructionStageDurations(constructionProject);
      stages = stages.map((stage) => ({ ...stage, durationDays: durations.get(stage.code) ?? null }));
    }

    const laborTotal = round2(stages.reduce((sum, stage) => sum + stage.laborTotal, 0));
    const materialTotal = round2(stages.reduce((sum, stage) => sum + stage.materialTotal, 0));
    const resourceTotals = lines.reduce((totals, line) => {
      const resource = line.resourceType ?? line.kind;
      totals[resource] = round2(totals[resource] + line.lineTotal);
      return totals;
    }, { labor: 0, material: 0, equipment: 0, subcontract: 0 });
    const subtotal = round2(laborTotal + materialTotal);
    // Structured IT lines already contain their final client-facing sale price.
    // Applying the global margin again would charge it twice.
    const marginPct = usesDirectProjectPricing ? 0 : (input.marginPct ?? config.defaultMarginPct);
    const riskReservePct = input.riskReservePct ?? 0;
    const riskReserveAmount = round2(subtotal * (riskReservePct / 100));
    const marginAmount = round2((subtotal + riskReserveAmount) * (marginPct / 100));
    const grandTotal = round2(subtotal + riskReserveAmount + marginAmount);
    const vatRate = input.vatRate ?? 0;
    const vatAmount = round2(grandTotal * (vatRate / 100));

    const warnings = [
      ...validation.warnings.map((warning) => ({
        key: `field:${warning.key}`,
        severity: 'warning' as const,
        message: locale === 'ru' ? `Проверьте значение поля: ${warning.key}.` : warning.message,
      })),
      ...runSanityChecks(slug, measurements, diagnostic, config)
        .map((warning) => this.localizeWarning(warning, locale)),
      ...(lines.length === 0 ? [{
        key: 'emptyCalculation',
        severity: 'warning' as const,
        message: locale === 'ru' ? 'Заполните объёмы и выберите работы для расчёта.' : 'Completați cantitățile și selectați lucrările pentru calcul.',
      }] : []),
      ...(missingRuleKeys.length > 0 ? [{
        key: 'estimatorPricesMissing',
        severity: 'warning' as const,
        message: locale === 'ru'
          ? `Сметчик должен указать цены для используемых работ: ${missingRuleKeys.length}. Нулевые строки не образуют полный итог.`
          : `Devizierul trebuie să indice prețurile pentru lucrările utilizate: ${missingRuleKeys.length}. Liniile cu zero nu formează un total complet.`,
      }] : []),
    ];

    const hasActiveMaterialLines = includeMaterials && lines.some(
      (line) => line.kind === 'material' && line.qty > 0,
    );
    const qualityWarningCount = roofProject || windowsDoorsProject || solarProject || facadeProject
      ? warnings.filter((warning) => warning.severity === 'warning').length
      : warnings.length;
    let quality = this.buildQuality(config, diagnostic, hasActiveMaterialLines, qualityWarningCount, locale);
    if (lines.length === 0) {
      quality = { ...quality, score: 20, status: 'draft' as const };
    } else if (missingRuleKeys.length > 0) {
      quality = { ...quality, score: Math.min(60, quality.score), status: 'draft' as const };
    }
    if (quality.supplierQuotesMissing) {
      warnings.push({
        key: 'supplierQuotesMissing',
        severity: 'info' as const,
        message: locale === 'ru'
          ? 'Стоимость выбранного оборудования и материалов от поставщиков не введена и не включена в итог.'
          : 'Costul echipamentelor și materialelor selectate de la furnizori nu este introdus și nu este inclus în total.',
      });
    }

    return {
      category: { slug, name: CATEGORY_META[slug][locale] },
      priceBook: PRICE_BOOK,
      pricing: {
        source: 'estimator' as const,
        requiredRuleKeys,
        missingRuleKeys,
        requiredCount: requiredRuleKeys.length,
        filledCount: requiredRuleKeys.length - missingRuleKeys.length,
        complete: requiredRuleKeys.length > 0 && missingRuleKeys.length === 0,
      },
      assumptions: {
        accessDifficulty: accessLevel,
        urgency: urgencyLevel,
        laborMultiplier,
        materialMultiplier,
        includeMaterials,
        marginPct,
        riskReservePct,
        vatRate,
      },
      measurements,
      durationDays: customPricing.customDurationDays ?? null,
      projectSummary: constructionProject ? {
        type: 'construction' as const,
        title: constructionProject.title,
        location: constructionProject.location,
        objectType: constructionProject.objectType,
        workType: constructionProject.workType,
        customerType: constructionProject.customerType,
        grossAreaM2: constructionProject.grossAreaM2,
        floors: constructionProject.floors,
        quoteValidDays: constructionProject.quoteValidDays,
        phaseCount: constructionProject.phases.filter((phase) => phase.items.some((item) => item.quantity > 0)).length,
        documents: {
          projectStatus: constructionProject.projectStatus,
          geotechnicalStatus: constructionProject.geotechnicalStatus,
          topographicStatus: constructionProject.topographicStatus,
          urbanismCertificateStatus: constructionProject.urbanismCertificateStatus,
          buildingPermitStatus: constructionProject.buildingPermitStatus,
          landRightsConfirmed: constructionProject.landRightsConfirmed,
          technicalSupervisorAssigned: constructionProject.technicalSupervisorAssigned,
          responsibleTechnicalExecutorAssigned: constructionProject.responsibleTechnicalExecutorAssigned,
          authorSupervisionIncluded: constructionProject.authorSupervisionIncluded,
        },
        milestones: constructionProject.milestones.map((milestone) => ({
          name: milestone.name,
          paymentPct: milestone.paymentPct,
          durationDays: milestone.durationDays,
          acceptance: milestone.acceptance,
        })),
      } : roofProject ? {
        type: 'roof' as const,
        title: roofProject.title,
        location: roofProject.location,
        workType: roofProject.workType,
        roofSystem: roofProject.roofSystem,
        zoneCount: roofProject.zones.length,
        quoteValidDays: roofProject.quoteValidDays,
        warrantyMonths: roofProject.warrantyMonths,
        documents: {
          projectStatus: roofProject.projectStatus,
          permitStatus: roofProject.permitStatus,
          structuralAssessmentStatus: roofProject.structuralAssessmentStatus,
          asbestosSurveyStatus: roofProject.asbestosSurveyStatus,
        },
        milestones: roofProject.milestones.map((milestone) => ({
          name: milestone.name,
          paymentPct: milestone.paymentPct,
          durationDays: milestone.durationDays,
          acceptance: milestone.acceptance,
        })),
      } : windowsDoorsProject ? {
        type: 'windows_doors' as const,
        title: windowsDoorsProject.title,
        location: windowsDoorsProject.location,
        workType: windowsDoorsProject.workType,
        productCount: windowsDoorsProject.products.reduce((sum, product) => sum + product.quantity, 0),
        totalAreaM2: round2(windowsDoorsProject.products.reduce((sum, product) => sum + joineryArea(product), 0)),
        quoteValidDays: windowsDoorsProject.quoteValidDays,
        warrantyMonths: windowsDoorsProject.warrantyMonths,
        documents: {
          measurementStatus: windowsDoorsProject.measurementStatus,
          joinerySpecificationStatus: windowsDoorsProject.joinerySpecificationStatus,
          installationMethodStatus: windowsDoorsProject.installationMethodStatus,
          materialCertificatesIncluded: windowsDoorsProject.materialCertificatesIncluded,
          handoverIncluded: windowsDoorsProject.handoverIncluded,
        },
        products: windowsDoorsProject.products.map((product) => ({
          name: product.name,
          kind: product.kind,
          quantity: product.quantity,
          widthMm: product.widthMm,
          heightMm: product.heightMm,
          material: product.material,
          installationType: product.installationType,
          uwWm2k: product.uwWm2k,
        })),
      } : solarProject ? {
        type: 'solar' as const,
        title: solarProject.title,
        location: solarProject.location,
        connectionMode: solarProject.connectionMode,
        architecture: solarProject.architecture,
        dso: solarProject.dso,
        zoneCount: solarProject.zones.length,
        panelCount: solarProject.panels.reduce((sum, panel) => sum + panel.count, 0),
        dcPowerKwp: round2(solarDcPowerKwp(solarProject)),
        acPowerKw: round2(solarAcPowerKw(solarProject)),
        batteryUsableKwh: round2(solarBatteryUsableKwh(solarProject)),
        quoteValidDays: solarProject.quoteValidDays,
        warrantyMonths: solarProject.warrantyMonths,
        documents: {
          gridApplicationStatus: solarProject.gridApplicationStatus,
          connectionNoticeStatus: solarProject.connectionNoticeStatus,
          electricalProjectStatus: solarProject.electricalProjectStatus,
          structuralAssessmentStatus: solarProject.structuralAssessmentStatus,
          commissioningStatus: solarProject.commissioningStatus,
        },
        milestones: solarProject.milestones.map((milestone) => ({
          name: milestone.name,
          paymentPct: milestone.paymentPct,
          durationDays: milestone.durationDays,
          acceptance: milestone.acceptance,
        })),
      } : facadeProject ? {
        type: 'facade' as const,
        title: facadeProject.title ?? '',
        location: facadeProject.locality,
        workType: facadeProject.workType,
        objectType: facadeProject.objectType,
        zoneCount: facadeProject.zones.length,
        netAreaM2: round2(measurements.facadeArea ?? 0),
        grossAreaM2: round2(facadeProject.zones.reduce((sum, zone) => sum + effectiveFacadeAreas(zone).grossAreaM2, 0)),
        handoverIncluded: facadeProject.handoverIncluded,
        outsideCityKm: facadeProject.outsideCityKm,
      } : pavingProject ? {
        type: 'paving' as const,
        title: pavingProject.title,
        location: pavingProject.location || pavingProject.locality,
        workType: pavingProject.workType,
        zoneCount: pavingProject.zones.length,
        pavementAreaM2: round2(pavingProjectMeasurements(pavingProject).pavementAreaM2 ?? 0),
        outsideCityKm: pavingProject.outsideCityKm,
        handoverIncluded: pavingProject.handoverIncluded,
      } : null,
      stages,
      resourceTotals,
      totals: {
        laborTotal,
        materialTotal,
        subtotal,
        riskReserveAmount,
        marginAmount,
        grandTotal,
        vatAmount,
        grandTotalWithVat: round2(grandTotal + vatAmount),
        currency: 'MDL',
      },
      quality,
      warnings,
      disclaimer: locale === 'ru'
        ? 'Объёмы рассчитаны системой, цены указаны сметчиком. Документ требует проверки перед использованием как коммерческое предложение.'
        : 'Cantitățile sunt calculate de sistem, iar prețurile sunt indicate de devizier. Documentul trebuie verificat înainte de utilizare ca ofertă comercială.',
    };
  }

  private buildCustomItemStages(
    items: CustomEstimateItemDto[],
    laborMultiplier: number,
    materialMultiplier: number,
    includeMaterials: boolean,
  ): CustomStageLines[] {
    const ids = new Set<string>();
    const groups = new Map<string, CustomStageLines>();

    for (const item of items) {
      if (ids.has(item.id)) throw new BadRequestException(`Duplicate custom item id: ${item.id}`);
      ids.add(item.id);
      if (item.kind === 'material' && !includeMaterials) continue;

      const section = item.section.trim();
      let stage = groups.get(section);
      if (!stage) {
        stage = { code: `custom:${groups.size + 1}`, name: section, lines: [] };
        groups.set(section, stage);
      }

      const multiplier = item.kind === 'material' ? materialMultiplier : laborMultiplier;
      const adjustedUnitPriceMinor = Math.round(item.unitPriceMinor * multiplier);
      const lineTotalMinor = Math.round(item.quantity * adjustedUnitPriceMinor);
      if (!Number.isSafeInteger(lineTotalMinor)) {
        throw new BadRequestException(`Custom item total is too large: ${item.id}`);
      }

      const note = item.note?.trim();
      stage.lines.push({
        stageCode: stage.code,
        ruleKey: `custom:${item.id}`,
        description: note ? `${item.title.trim()} — ${note}` : item.title.trim(),
        qty: item.quantity,
        unit: item.unit,
        unitPrice: round2(adjustedUnitPriceMinor / 100),
        lineTotal: round2(lineTotalMinor / 100),
        source: item.kind === 'service' ? 'custom-item-service' : 'custom-item',
        kind: item.kind === 'material' ? 'material' : 'labor',
      });
    }

    return [...groups.values()];
  }

  private buildQuality(
    config: EstimateBlueprintConfig,
    diagnostic: Record<string, unknown>,
    hasActiveMaterialLines: boolean,
    warningCount: number,
    locale: 'ro' | 'ru',
  ) {
    const profile = config.professionalProfile;
    if (!profile) {
      return { score: 70, status: 'draft' as const, missingFields: [], supplierQuotesMissing: false };
    }

    const localized = localizeBlueprint(config, locale);
    const labels = new Map((localized.customFields ?? []).map((field) => [field.key, field.label]));
    const structuredRoof = Boolean(readRoofProject(diagnostic.roofProject));
    const structuredWindowsDoors = Boolean(readWindowsDoorsProject(diagnostic.windowsDoorsProject));
    const structuredSolar = Boolean(readSolarProject(diagnostic.solarProject));
    const structuredPaving = Boolean(readPavingProject(diagnostic.pavingProject));
    const structuredFacade = Boolean(readFacadeProject(diagnostic.facadeProject));
    const missingKeys = (structuredRoof || structuredWindowsDoors || structuredSolar || structuredPaving || structuredFacade ? [] : profile.criticalFieldKeys).filter((key) => {
      const value = diagnostic[key];
      if (typeof value === 'number') return !Number.isFinite(value) || value <= 0;
      return value === undefined || value === null || String(value).trim() === '';
    });
    // Structured plumbing rows are already priced line by line by the estimator;
    // a separate supplier lump sum would incorrectly suggest those materials are absent.
    const supplierQuotesMissing = !diagnostic.plumbingProject && !diagnostic.itProject && !diagnostic.webProject && !diagnostic.constructionProject && !structuredRoof && !structuredWindowsDoors && !structuredSolar && !structuredPaving && !structuredFacade && hasActiveMaterialLines && profile.supplierCostKeys.every((key) => {
      const value = Number(diagnostic[key] ?? 0);
      return !Number.isFinite(value) || value <= 0;
    });
    const score = Math.max(
      20,
      Math.min(100, 100 - missingKeys.length * 15 - (supplierQuotesMissing ? 15 : 0) - warningCount * 4),
    );

    return {
      score,
      status: score >= 90 ? 'ready' as const : score >= 65 ? 'review' as const : 'draft' as const,
      missingFields: missingKeys.map((key) => labels.get(key) ?? key),
      supplierQuotesMissing,
    };
  }

  private appendDefaultLabor(
    config: EstimateBlueprintConfig,
    ruleLines: PricingRuleLine[],
    enabledModules: string[],
    measurements: Record<string, number>,
    customLaborTotal?: number,
  ): PricingRuleLine[] {
    const output = [...ruleLines];
    const chargeableStages = this.chargeableStages(config, enabledModules, measurements);

    if (customLaborTotal && chargeableStages.length > 0) {
      const stageAmounts = distributeCurrencyAmount(customLaborTotal, chargeableStages.length);
      const allowed = new Set(chargeableStages.map((stage) => stage.code));
      return [
        ...output.filter((line) => line.kind === 'material'),
        ...chargeableStages.filter((stage) => allowed.has(stage.code)).map((stage, index) => ({
          stageCode: stage.code,
          ruleKey: `${stage.code}:custom-labor-total`,
          description: `Cost Lucrări — ${stage.name}`,
          qty: 1,
          unit: 'buc',
          unitPrice: stageAmounts[index]!,
          lineTotal: stageAmounts[index]!,
          source: 'custom-total-override',
          kind: 'labor' as const,
        })),
      ];
    }

    // No hidden fallback rate: the estimator must supply every commercial price.
    return output;
  }

  private chargeableStages(
    config: EstimateBlueprintConfig,
    enabledModules: string[],
    measurements: Record<string, number>,
  ) {
    return config.defaultStages.filter((stage) => {
      if (stage.moduleKey && !enabledModules.includes(stage.moduleKey)) return false;
      const module = stage.moduleKey
        ? config.workModules?.find((item) => item.key === stage.moduleKey)
        : undefined;
      return !module?.requiresQtyKeys?.length ||
        module.requiresQtyKeys.some((key) => (measurements[key] ?? 0) > 0);
    });
  }

  private localizeWarning(warning: SanityWarning, locale: 'ro' | 'ru') {
    if (locale === 'ro') return warning;
    const messages: Record<string, string> = {
      cableLengthLowForRoomCount: 'Длина кабеля выглядит недостаточной для указанного числа помещений.',
      noElectricPoints: 'Для помещений не указаны электрические точки.',
      electricalProjectHasNoRooms: 'Добавьте хотя бы одно помещение.',
      electricalEmptyRoom: `Пустые помещения: ${warning.params?.rooms ?? ''}. Добавьте точки либо удалите помещение.`,
      electricalPointsWithoutCable: 'Есть электрические точки, но измеренная длина кабеля равна 0.',
      electricalCircuitIncomplete: `Линии без подтверждённой длины, марки или сечения кабеля: ${warning.params?.count ?? 0}.`,
      electricalPanelModulesWithoutPanel: 'Указаны модули щита, но количество щитов равно 0.',
      electricalDeclaredLoadExceedsContract: 'Суммарная мощность оборудования выше разрешённой. Проверьте одновременность нагрузки и проект.',
      electricalOperatorScopeReview: 'Новое подключение или увеличение мощности требует условий и документов оператора электросети.',
      pipeShortForBathrooms: 'Длина труб выглядит недостаточной для указанного числа санузлов.',
      acUnitsZero: 'Количество климатических блоков равно нулю.',
      acUnitsPlanMismatch: 'Количество блоков в плане и параметрах различается.',
      climateProjectHasNoSystems: 'Добавьте хотя бы одну климатическую систему.',
      climateEmptySystem: `Системы без работ: ${warning.params?.systems ?? ''}.`,
      climateCapacityMissing: `Не указана подобранная мощность: ${warning.params?.systems ?? ''}.`,
      climateUnitConfigurationInvalid: `Проверьте конфигурацию внутренних и наружных блоков: ${warning.params?.systems ?? ''}.`,
      climateRouteMissing: `Не указана длина холодильной трассы: ${warning.params?.systems ?? ''}.`,
      climateDrainMissing: `Не указан отвод конденсата: ${warning.params?.systems ?? ''}.`,
      climateCommissioningMissing: `Не включена пусконаладка: ${warning.params?.systems ?? ''}.`,
      climateRefrigerantUnknown: `Не указан тип хладагента: ${warning.params?.systems ?? ''}.`,
      climateCertifiedOperatorMissing: `Не подтверждён аттестованный специалист по F-газам: ${warning.params?.systems ?? ''}.`,
      climateCommissioningChecksIncomplete: `Не подтверждены герметичность или вакуумирование: ${warning.params?.systems ?? ''}.`,
      climateDrainTestMissing: `Не подтверждено испытание дренажа: ${warning.params?.systems ?? ''}.`,
      climatePlacementReviewMissing: `Не проверены размещение наружного блока и необходимость согласования: ${warning.params?.systems ?? ''}.`,
      climatePowerSupplyUnconfirmed: `Электропитание и защита не подтверждены: ${warning.params?.systems ?? ''}.`,
      climateHeightAccessIncomplete: `Выбран высотный доступ, но не указаны часы работ: ${warning.params?.systems ?? ''}.`,
      routeShortForUnits: 'Длина трассы выглядит недостаточной для указанного числа блоков.',
      batteryConfigurationIncomplete: 'Для накопителя укажите количество аккумуляторных модулей и общую полезную ёмкость в кВт⋅ч.',
      solarPowerConversionMissing: 'Указаны фотомодули, но не указан ни один инвертор или микроинвертор для преобразования энергии.',
      solarMountingSystemMissing: 'Указаны фотомодули, но не заполнена монтажная система. Проверьте направляющие, анкеры или балластные опоры по проекту.',
      solarDcCircuitIncomplete: 'Для строкового или гибридного инвертора укажите DC-строки и измеренную длину DC-кабеля.',
      solarCommissioningIncomplete: 'Для пусконаладки отдельно укажите часы измерений/испытаний и часы финальной настройки.',
      solarProjectEmpty: 'Добавьте панели, инверторы, аккумуляторы или работы в проект.',
      solarPanelSpecificationMissing: `Неполная спецификация панелей: ${warning.params?.count ?? 0}.`,
      solarProjectPowerConversionMissing: 'Указаны панели, но отсутствует инвертор или микроинвертор.',
      solarArchitectureMismatch: 'Выбранная архитектура не соответствует добавленным типам инверторов.',
      solarZoneMissing: 'Добавьте хотя бы одну зону размещения панелей.',
      solarPanelZoneMissing: `Партии панелей без действующей зоны: ${warning.params?.count ?? 0}.`,
      solarStructuralReviewMissing: 'Для установки на здании не подтверждена проверка несущей конструкции.',
      solarStringConfigurationMissing: 'Для string-архитектуры укажите распределение панелей по string и MPPT.',
      solarStringPanelMismatch: `В string указано ${warning.params?.configured ?? 0} панелей, а в оборудовании ${warning.params?.installed ?? 0}.`,
      solarStringElectricalLimits: `String с неполными данными или выходом за пределы инвертора: ${warning.params?.count ?? 0}.`,
      solarCableDesignIncomplete: `Отсутствующие или неполные кабельные трассы: ${warning.params?.count ?? 0}.`,
      solarProtectionMissing: 'Не заполнены необходимые электрические защиты DC/AC.',
      solarBatteryCompatibilityMissing: `Неполные или неподтверждённые конфигурации хранения: ${warning.params?.count ?? 0}.`,
      solarGridLimitReview: 'Запрошенная мощность экспорта превышает договорную. Проверьте aviz и применимый лимит.',
      solarGridDocumentsMissing: 'Не заполнены статусы документов подключения/prosumator.',
      solarSafetyReviewMissing: 'Не подтверждены все проверки пожарной безопасности, молниезащиты и заземления.',
      solarHandoverMissing: 'Неполный комплект сдачи: протоколы, as-built или гарантии.',
      solarPriceMissing: `Активные позиции без цены: ${warning.params?.count ?? 0}.`,
      solarScheduleMissing: 'Общий срок должен указать сметчик.',
      solarMilestonePercentMismatch: `Этапы оплаты составляют ${warning.params?.total ?? 0}% вместо 100%.`,
      facadeInsulationThicknessMissing: 'Для теплоизоляции укажите проектную толщину — система не подставляет её автоматически.',
      facadeReinforcementMissing: 'Включено утепление, но армирующий слой не покрывает площадь теплоизоляции.',
      facadeFinishAreaExceedsFacade: 'Площадь финишной отделки превышает чистую площадь фасада. Проверьте, не посчитаны ли зоны дважды.',
      facadeRepairAreaExceedsFacade: 'Площадь локального ремонта превышает чистую площадь фасада.',
      facadeProjectHasNoZones: 'Добавьте хотя бы одну сторону или зону фасада.',
      facadeEmptyZone: `Зоны без работ: ${warning.params?.zones ?? ''}.`,
      facadeInvalidGeometry: `Проёмы или чистая площадь превышают валовую площадь в зонах: ${warning.params?.zones ?? ''}.`,
      facadeWorkWithoutQuantity: `Фасадные работы без указанного объёма: ${warning.params?.count ?? 0}.`,
      facadeInsulationFixingsMissing: `Не подтверждено количество фасадных дюбелей: ${warning.params?.zones ?? ''}.`,
      facadeWorkWithoutMeasuredArea: `Есть площадные работы, но не указана чистая площадь зоны: ${warning.params?.zones ?? ''}.`,
      facadeRepeatedZoneQuantity: `Одинаковое количество записано в нескольких зонах и будет просуммировано: ${warning.params?.keys ?? ''}. Для общего итога укажите количество один раз.`,
      paverSupplyDeficit: 'Заказанное количество брусчатки меньше площади укладки.',
      bordersMissingConcrete: 'Для выбранных бордюров не указан бетон основания или упора.',
      gravelSupplyBelowCompacted: 'Объём щебня к поставке меньше объёма в уплотнённом слое.',
      subgradeAreaBelowPaving: 'Площадь подготовленного основания меньше площади укладки.',
      finalCompactionBelowPaving: 'Финишное уплотнение не покрывает всю площадь укладки.',
      pavingProjectHasNoZones: 'Добавьте хотя бы одну зону мощения.',
      pavingZoneHasNoWork: `Зоны без выбранных работ: ${warning.params?.zones ?? ''}.`,
      pavingZoneModuleWithoutQuantity: `Выбранные этапы без измеренного объёма: ${warning.params?.count ?? 0}.`,
      pavingZoneAreaMissing: `Зоны без подтверждённой площади укладки: ${warning.params?.zones ?? ''}.`,
      pavingLoadBearingBaseReview: `Проверьте несущее основание для зон с транспортной нагрузкой: ${warning.params?.zones ?? ''}.`,
      pavingDrainageOutletMissing: `Лотки без подтверждённой точки отвода воды: ${warning.params?.zones ?? ''}.`,
      pavingProSpecificationMissing: `Не заполнена спецификация брусчатки или источник объёмов: ${warning.params?.zones ?? ''}.`,
      pavingProHandoverMissing: `Не подтверждены контроль или документы сдачи: ${warning.params?.count ?? 0}.`,
      pavingDoubleMaterialRisk: 'Указана и оферта на брусчатку (MDL), и площадь к заказу в m². Используйте либо цену за m², либо сумму оферты — не оба способа сразу.',
      pavingRepeatedZoneQuantity: `Одинаковое количество в нескольких зонах будет просуммировано: ${warning.params?.keys ?? ''}. Для общего итога укажите объём один раз.`,
      pavingConflictingBaseLayers: `Бетонное основание вместе со щебнем/песком в одной зоне — проверьте технологию: ${warning.params?.zones ?? ''}.`,
      noFenestration: 'Добавьте хотя бы одно окно или дверь.',
      joineryProjectEmpty: 'Добавьте хотя бы одно изделие: окно, дверь или сервис.',
      joineryScopeMissing: `Позиции без включённых работ: ${warning.params?.products ?? ''}.`,
      joineryDimensionsMissing: `Не заполнены размеры изделия, проёма или количество: ${warning.params?.products ?? ''}.`,
      joineryOpeningTooSmall: `Проём меньше изделия: ${warning.params?.products ?? ''}.`,
      joineryInstallationGapReview: `Монтажный зазор больше 100 мм, нужна проверка: ${warning.params?.products ?? ''}.`,
      joineryPriceMissing: `Позиции без цены для включённой поставки или монтажа: ${warning.params?.count ?? 0}.`,
      joinerySealingMissing: `Герметизация без количества или цены: ${warning.params?.products ?? ''}.`,
      joineryWarmTapeMissing: `Тёплый монтаж без внутренней или наружной ленты: ${warning.params?.products ?? ''}.`,
      joineryInstallationConsumablesMissing: `Не указана пена или механический крепёж: ${warning.params?.products ?? ''}.`,
      joinerySubstrateMissing: `Не указано основание крепления: ${warning.params?.products ?? ''}.`,
      joinerySlopeQuantityMissing: `Откосы без глубины/площади или цены: ${warning.params?.products ?? ''}.`,
      joineryAccessoryQuantityMissing: `Комплектующие без количества или цены: ${warning.params?.products ?? ''}.`,
      joineryRemovalDisposalMissing: `Демонтаж без включённого вывоза — подтвердите ответственного: ${warning.params?.products ?? ''}.`,
      joineryHighAccessCostMissing: 'Указан сложный доступ или высота, но нет отдельной позиции доступа/подъёма.',
      joineryExtraIncomplete: `Дополнительные позиции без названия, количества или цены: ${warning.params?.count ?? 0}.`,
      joineryDuplicateProducts: `Возможные дубликаты изделий: ${warning.params?.count ?? 0}.`,
      joineryProEvidenceMissing: `Позиции Pro без полного источника цены или критерия приёмки: ${warning.params?.count ?? 0}.`,
      joineryForeignPriceMismatch: `Цена MDL не соответствует валютной цене и курсу: ${warning.params?.count ?? 0}.`,
      joineryTechnicalSpecMissing: `Неполная спецификация профиля, стекла, открывания или фурнитуры: ${warning.params?.products ?? ''}.`,
      joineryEnvelopePerformanceMissing: `Не заполнены Uw и классы воздух/вода/ветер: ${warning.params?.products ?? ''}.`,
      joineryProductDocumentsMissing: `Не подтверждены документы изделий: ${warning.params?.count ?? 0}.`,
      joineryMeasurementMissing: 'Не подтверждены обмеры проёмов.',
      joineryMethodMissing: 'Не подтверждён узел или метод монтажа.',
      joineryQualityHandoverMissing: `Не подтверждены контроль или документы сдачи: ${warning.params?.count ?? 0}.`,
      noFurniture: 'Укажите количество корпусов или погонные метры мебели.',
      plumbingProjectHasNoZones: 'Добавьте хотя бы одно помещение или сантехническую зону.',
      plumbingEmptyZone: `Пустые помещения: ${warning.params?.zones ?? ''}. Добавьте приборы или трассы либо удалите помещение.`,
      plumbingWaterConnectionsWithoutRoute: 'Есть точки воды, но не добавлена ни одна водопроводная трасса.',
      plumbingDrainConnectionsWithoutRoute: 'Есть выпуски канализации, но не добавлена ни одна канализационная трасса.',
      plumbingRouteMissingDiameter: `Не подтверждён диаметр трасс: ${warning.params?.count ?? 0}.`,
      plumbingMeterRequiresOperatorCheck: 'Для счётчика проверьте требования оператора, пломбирование и необходимые согласования.',
      plumbingWellOrSepticNeedsManualReview: 'Автономный источник воды или септик требует ручной проверки схемы и оборудования.',
      finishingProjectHasNoRooms: 'Добавьте хотя бы одно помещение.',
      finishingEmptyRoom: `Помещения без работ: ${warning.params?.rooms ?? ''}.`,
      finishingWorkWithoutQuantity: `Работы без указанного объёма: ${warning.params?.count ?? 0}.`,
      finishingWallFinishOverlap: `Финишные покрытия стен пересекаются в помещениях: ${warning.params?.rooms ?? ''}.`,
      finishingFloorFinishOverlap: `Финишные покрытия пола пересекаются в помещениях: ${warning.params?.rooms ?? ''}.`,
      finishingBaseboardExceedsPerimeter: `Длина плинтуса больше измеренного периметра в помещениях: ${warning.params?.rooms ?? ''}.`,
      finishingWetRoomWithoutWaterproofing: `В мокрой зоне указана плитка без гидроизоляции: ${warning.params?.rooms ?? ''}.`,
      interactiveRoofDrawingRequired: 'Геометрия кровли требует ручной проверки перед финальным предложением.',
      steepSlopeNoteworthy: 'Крутой уклон кровли требует ручной проверки.',
      snowGuardMissingLength: 'Включён снегозадержатель, но его длина не указана.',
      valleysMissingLength: 'Включены ендовы, но их длина не указана.',
      roofProjectEmpty: 'Добавьте хотя бы одну работу, материал, технику или субподряд.',
      roofZoneAreaMissing: `Кровельные зоны без подтверждённой площади: ${warning.params?.zones ?? ''}.`,
      roofItemNameMissing: `Позиции без названия: ${warning.params?.count ?? 0}.`,
      roofItemQuantityMissing: `Позиции без подтверждённого количества: ${warning.params?.count ?? 0}.`,
      roofItemPriceMissing: `Позиции без цены за единицу: ${warning.params?.count ?? 0}.`,
      roofAcceptanceMissing: `Позиции без критерия приёмки: ${warning.params?.count ?? 0}.`,
      roofQuantitySourceMissing: `Позиции без источника количества: ${warning.params?.count ?? 0}.`,
      roofPriceEvidenceMissing: `Позиции без полного источника цены: ${warning.params?.count ?? 0}.`,
      roofForeignRateMissing: `Предложения в валюте без курса MDL: ${warning.params?.count ?? 0}.`,
      roofHighReserve: `Материалы с запасом выше 25%: ${warning.params?.count ?? 0}.`,
      roofScheduleMissing: 'Общий срок задаёт сметчик; сейчас он не указан.',
      roofMilestonePercentMismatch: `Оплата по этапам составляет ${warning.params?.total ?? 0}% вместо 100%.`,
      roofSteepOrComplexReview: `Нужна ручная проверка геометрии: ${warning.params?.zones ?? ''}.`,
      roofStructuralAssessmentMissing: 'Не подтверждено обследование или проект несущей конструкции.',
      roofSnowWindMissing: 'Не подтверждена проверка снеговых и ветровых нагрузок.',
      roofThermalDesignMissing: 'Не подтверждено теплотехническое и влажностное решение слоёв кровли.',
      roofDrainageDesignMissing: 'Не подтверждено решение по отводу дождевой воды.',
      roofSafetyMissing: 'Не подтверждены безопасный доступ и защита от падения.',
      roofTemporaryProtectionMissing: 'Не подтверждена временная защита здания от осадков во время демонтажа.',
      roofSystemCompatibilityMissing: 'Не подтверждены совместимость слоёв или инструкции выбранной кровельной системы.',
      roofSubstrateMissing: 'До закрытия слоёв не подтверждены состояние и влажность основания.',
      roofPitchedLayerRisk: `Для утеплённых скатных зон отдельно не подтверждены пароизоляция и вентиляция: ${warning.params?.zones ?? ''}.`,
      roofFlatDrainMissing: `Плоские зоны без измеренной воронки или желоба: ${warning.params?.zones ?? ''}.`,
      roofOrphanItems: `Позиции привязаны к несуществующей зоне: ${warning.params?.count ?? 0}.`,
      roofDuplicateItems: `Возможные дубли позиций в смете: ${warning.params?.count ?? 0}.`,
      roofSystemZoneMismatch: `Тип зон не соответствует общей системе крыши: ${warning.params?.zones ?? ''}.`,
      roofRepairAreaMissing: `Не указана площадь локального ремонта: ${warning.params?.zones ?? ''}.`,
      roofRepairAreaExceedsZone: `Площадь ремонта превышает площадь кровельной зоны: ${warning.params?.zones ?? ''}.`,
      roofPitchedSlopeMissing: `Не подтверждён уклон скатных зон: ${warning.params?.zones ?? ''}.`,
      roofFlatSlopeMissing: `Не подтверждён проектный уклон плоских зон: ${warning.params?.zones ?? ''}.`,
      roofFlatWaterproofingMissing: `В плоских зонах нет позиции гидроизоляционной системы: ${warning.params?.zones ?? ''}.`,
      roofFlatOverflowUnconfirmed: `Не подтверждён аварийный перелив для зон: ${warning.params?.zones ?? ''}. Проверьте проектное решение.`,
      roofInsulationSpecificationMissing: `Для утеплённых зон не указаны толщина и теплопроводность λ: ${warning.params?.zones ?? ''}.`,
      roofAsbestosAreaMissing: `Не указана площадь асбестоцементного покрытия: ${warning.params?.zones ?? ''}.`,
      roofAsbestosProfessionalReview: 'Асбестоцемент требует отдельного плана демонтажа, упаковки, перевозки и законной передачи. Переключитесь в режим Pro.',
      roofAsbestosControlsMissing: `Не подтверждены меры или документы по асбестоцементу: ${warning.params?.count ?? 0}.`,
      roofFireSolutionMissing: 'Не подтверждено решение по пожарной безопасности кровли.',
      roofHighAccessCostMissing: 'Для здания высотой не менее 6 м нет отдельной позиции доступа, защиты или подъёма материалов.',
      roofForeignPriceMismatch: `Конечные цены в MDL не соответствуют исходной валютной цене и курсу: ${warning.params?.count ?? 0}.`,
      roofMilestoneDurationMismatch: `Сумма сроков этапов — ${warning.params?.total ?? 0} дн., общий срок — ${warning.params?.projectTotal ?? 0} дн.`,
      roofQualityHandoverMissing: `Не подтверждены контроль или документы сдачи: ${warning.params?.count ?? 0}.`,
      enabledModuleWithoutQuantity: 'Некоторые включённые работы не имеют количества и не попадут в смету.',
      postConstructionWithoutArea: 'Для послестроительной уборки необходимо указать площадь.',
      finishingModuleWithoutQuantity: 'Некоторые отделочные работы включены без площади или длины.',
      constructionProjectEmpty: 'Добавьте хотя бы одну работу, материал, технику или субподряд.',
      constructionEmptyPhase: `Этапы без позиций: ${warning.params?.phases ?? ''}.`,
      constructionItemNameMissing: `Позиции без названия: ${warning.params?.count ?? 0}.`,
      constructionItemQuantityMissing: `Незаполненные позиции в активных этапах: ${warning.params?.count ?? 0}.`,
      constructionItemPriceMissing: `Позиции без цены за единицу: ${warning.params?.count ?? 0}.`,
      constructionAcceptanceMissing: `Позиции без критерия приёмки: ${warning.params?.count ?? 0}.`,
      constructionQuantitySourceMissing: `Позиции без источника объёма: ${warning.params?.count ?? 0}.`,
      constructionPriceEvidenceMissing: `Позиции без полного источника цены: ${warning.params?.count ?? 0}.`,
      constructionForeignRateMissing: `Предложения в валюте без курса MDL: ${warning.params?.count ?? 0}.`,
      constructionForeignPriceMismatch: `Цены в MDL не соответствуют исходной валютной цене и курсу: ${warning.params?.count ?? 0}.`,
      constructionHighReserve: `Материалы с запасом выше 20%: ${warning.params?.count ?? 0}.`,
      constructionScheduleMissing: 'Общий срок задаёт сметчик; сейчас он не указан.',
      constructionMilestonePercentMismatch: `Оплата по этапам составляет ${warning.params?.total ?? 0}% вместо 100%.`,
      constructionMilestoneDurationMismatch: `Сумма сроков платежей — ${warning.params?.total ?? 0} дн., общий срок — ${warning.params?.projectTotal ?? 0} дн.`,
      constructionPhaseDurationMissing: `Активные этапы без срока: ${warning.params?.count ?? 0}.`,
      constructionDesignNotVerified: 'Для конструктивных работ не подтверждён проверенный рабочий проект.',
      constructionGeotechnicalMissing: 'Для земляных работ или фундаментов не подтверждена геология.',
      constructionTopographyMissing: 'Топографическая съёмка не подтверждена.',
      constructionAuthorizationIncomplete: `Не подтверждены решения или документы по разрешению строительства: ${warning.params?.count ?? 0}.`,
      constructionLandRightsMissing: 'Не подтверждено право на участок или объект.',
      constructionSupervisionMissing: `Не подтверждены ответственные специалисты: ${warning.params?.count ?? 0}.`,
      constructionAuthorSupervisionMissing: 'Для конструктивных работ не подтверждён авторский надзор.',
      constructionSafetyPlanMissing: 'Не подтверждён план безопасности и охраны здоровья на площадке.',
      constructionQualityDocumentsMissing: `Не подтверждены документы качества: ${warning.params?.count ?? 0}.`,
      constructionReceptionMissing: `Не подтверждены этапы приёмки: ${warning.params?.count ?? 0}.`,
      constructionConcreteQualityMissing: 'Есть бетонные работы, но отсутствуют отдельные позиции испытаний и контроля качества.',
      constructionDemolitionWasteMissing: 'Есть демонтаж, но вывоз отходов не включён отдельной позицией.',
      webPagesMissing: 'Для дизайна или frontend-разработки укажите число страниц.',
      webProjectEmpty: 'Добавьте хотя бы одну страницу, функцию, интеграцию или услугу.',
      webScopeNameMissing: `Позиции без названия: ${warning.params?.count ?? 0}.`,
      webScopePriceMissing: `Позиции без фиксированной цены или оценки часов: ${warning.params?.count ?? 0}.`,
      webRoleRateMissing: `Для используемых ролей не указана почасовая ставка: ${warning.params?.roles ?? ''}.`,
      webAcceptanceMissing: `Позиции без критерия приёмки: ${warning.params?.count ?? 0}.`,
      webEcommercePaymentMissing: 'Для интернет-магазина не определён способ оплаты или платёжная интеграция.',
      webEcommerceLegalMissing: `Для магазина не подтверждены юридические/коммерческие решения: ${warning.params?.count ?? 0}.`,
      webPrivacyIncomplete: `Не подтверждены решения по персональным данным: ${warning.params?.count ?? 0}.`,
      webPrivacyDecisionMissing: 'Проект, вероятно, обрабатывает персональные данные — это решение нужно подтвердить.',
      webSensitiveDataInconsistent: 'Указаны чувствительные данные или данные детей, но обработка персональных данных не отмечена.',
      webCookieConsentMissing: 'Подключена аналитика, но механизм согласия на cookie не подтверждён.',
      webIntegrationDocumentationMissing: `Нет подтверждённой API-документации: ${warning.params?.integrations ?? ''}.`,
      webMigrationScopeMissing: 'Выбрана миграция, но в проекте нет отдельной работы по миграции/импорту.',
      webDomainOwnershipRisk: 'Не подтверждено, что владельцем/регистрантом домена является клиент.',
      webBackupMissing: 'Для динамического приложения не подтверждено резервное копирование.',
      webScheduleMissing: 'Общий срок выполнения проекта не указан.',
      webMilestonePercentMismatch: `Платежи по этапам дают ${warning.params?.total ?? 0}% вместо 100%.`,
      webForeignRateMissing: `Расходы в валюте без курса или конечной цены MDL: ${warning.params?.count ?? 0}.`,
      webSupportPriceMissing: 'Указаны часы поддержки, но не указана ставка.',
      networksMissingQuantity: 'Для выбранных сетевых работ не указано количество оборудования.',
      hardwareMissingQuantity: 'Для выбранных IT-работ не указано количество устройств.',
      itProjectEmpty: 'Добавьте хотя бы одно устройство или IT-услугу.',
      itEmptyDevice: `Устройства без позиций и услуг: ${warning.params?.devices ?? ''}.`,
      itEquipmentIdentityMissing: `Поставляемые позиции без модели или названия: ${warning.params?.count ?? 0}.`,
      itEquipmentPriceMissing: `Поставляемые позиции без цены продажи: ${warning.params?.count ?? 0}.`,
      itForeignExchangeRateMissing: `Валютные позиции без курса: ${warning.params?.count ?? 0}.`,
      itWarrantyMissing: `Позиции B2C без указанного срока гарантии: ${warning.params?.count ?? 0}.`,
      itAssemblyIncomplete: `Сборки без обязательных компонентов: ${warning.params?.devices ?? ''}.`,
      itCompatibilityUnconfirmed: `Совместимость компонентов не подтверждена: ${warning.params?.devices ?? ''}.`,
      itPowerSizingUnconfirmed: `Расчёт питания и охлаждения не подтверждён: ${warning.params?.devices ?? ''}.`,
      itNetworkTestingUnconfirmed: `Тестирование линий/сети не подтверждено: ${warning.params?.devices ?? ''}.`,
      itRepairApprovalMissing: `Согласование ремонта после диагностики не подтверждено: ${warning.params?.devices ?? ''}.`,
      itLicenseStatusMissing: `Установка ОС без статуса лицензии: ${warning.params?.devices ?? ''}.`,
      itDataAuthorizationMissing: 'Для операций с данными необходимо разрешение клиента.',
      itBackupDecisionMissing: 'Перед работой с данными укажите состояние резервной копии.',
      itRepairWithoutDiagnostic: `Ремонт без включённой диагностики: ${warning.params?.devices ?? ''}.`,
      itServerProtectionReview: `Сервер/NAS без подтверждённого backup или UPS: ${warning.params?.devices ?? ''}.`,
      optionalModuleWithoutQuantity: 'Включён дополнительный модуль без необходимого количества.',
      requiresManualReview: 'Параметры выходят за стандартный диапазон, нужна ручная проверка.',
    };
    return { ...warning, message: messages[warning.key] ?? 'Проверьте введённые параметры перед использованием сметы.' };
  }
}

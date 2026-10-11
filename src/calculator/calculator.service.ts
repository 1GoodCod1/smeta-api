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
import { distributeCurrencyAmount, distributeDurationDays } from '../modules/estimates/pricing/pricing-engine-utils';
import { round2 } from '../modules/estimates/estimate.constants';
import { runSanityChecks, type SanityWarning } from '../modules/estimates/utils/calculation/sanity-checks.util';
import { validateCustomFieldsAnswers } from '../modules/estimates/utils/blueprint/estimate-custom-fields-validation.util';
import type { CalculateDto, CustomEstimateItemDto } from './calculate.dto';
import { sanitizePlan2d, sanitizeRecord } from './input-limits';
import { CATEGORY_META, type CategorySlug } from './category-meta';
import { localizeBlueprint } from './blueprint-view';
import { applyEstimatorUnitPrices } from './estimator-pricing';

const PRICE_BOOK = {
  version: 'estimator-manual-v1',
  currency: 'MDL',
  status: 'estimator-input',
  region: 'Republica Moldova',
  pricedAt: null,
} as const;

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
      // Live calculations remain available while the form is incomplete. Required
      // fields lower the quality score and will gate final document export later.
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

    const enabledModules = readEnabledWorkModulesForCategory(slug, diagnostic, config);
    const accessLevel = resolveAccessDifficultyLevel(
      input.accessDifficulty,
      diagnostic,
      input.siteFloor,
    );
    const urgencyLevel = normalizeUrgency(input.urgency);
    const laborMultiplier = round2(
      resolveAccessDifficultyLaborMultiplier(config, accessLevel) *
        resolveUrgencyLaborMultiplier(config, urgencyLevel),
    );
    const materialMultiplier = round2(
      resolveAccessDifficultyMaterialMultiplier(config, accessLevel) *
        resolveUrgencyMaterialMultiplier(config, urgencyLevel),
    );
    const includeMaterials = diagnostic.materialIncluded !== false;
    let lines = this.pricing.buildLinesFromRules(customPricing.rules, measurements, {
      enabledWorkModules: enabledModules,
      config,
      laborMultiplier,
      materialMultiplier,
      includeMaterials,
      diagnostic,
    });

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
    const chargeableStages = localizedConfig.defaultStages.filter((stage) =>
      lines.some((line) => line.stageCode === stage.code),
    );
    const customDurations = customPricing.customDurationDays
      ? new Map(distributeDurationDays(
          customPricing.customDurationDays,
          chargeableStages.map((stage) => ({ id: stage.code, durationDays: stage.durationDays ?? null })),
        ).map((item) => [item.id, item.durationDays]))
      : new Map<string, number>();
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
        durationDays: customDurations.get(stage.code) ?? stage.durationDays ?? null,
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
    const stages = [...blueprintStages, ...customStageResults];

    const laborTotal = round2(stages.reduce((sum, stage) => sum + stage.laborTotal, 0));
    const materialTotal = round2(stages.reduce((sum, stage) => sum + stage.materialTotal, 0));
    const subtotal = round2(laborTotal + materialTotal);
    const marginPct = input.marginPct ?? config.defaultMarginPct;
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
        message: locale === 'ru' ? 'Заполните объёмы и выберите работы для расчёта.' : 'Completati cantitatile si selectati lucrarile pentru calcul.',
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
    let quality = this.buildQuality(config, diagnostic, hasActiveMaterialLines, warnings.length, locale);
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
      stages,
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
    const missingKeys = profile.criticalFieldKeys.filter((key) => {
      const value = diagnostic[key];
      if (typeof value === 'number') return !Number.isFinite(value) || value <= 0;
      return value === undefined || value === null || String(value).trim() === '';
    });
    const supplierQuotesMissing = hasActiveMaterialLines && profile.supplierCostKeys.every((key) => {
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
      pipeShortForBathrooms: 'Длина труб выглядит недостаточной для указанного числа санузлов.',
      acUnitsZero: 'Количество климатических блоков равно нулю.',
      acUnitsPlanMismatch: 'Количество блоков в плане и параметрах различается.',
      routeShortForUnits: 'Длина трассы выглядит недостаточной для указанного числа блоков.',
      batteryConfigurationIncomplete: 'Для накопителя укажите количество аккумуляторных модулей и общую полезную ёмкость в кВт⋅ч.',
      solarPowerConversionMissing: 'Указаны фотомодули, но не указан ни один инвертор или микроинвертор для преобразования энергии.',
      solarMountingSystemMissing: 'Указаны фотомодули, но не заполнена монтажная система. Проверьте направляющие, анкеры или балластные опоры по проекту.',
      solarDcCircuitIncomplete: 'Для строкового или гибридного инвертора укажите DC-строки и измеренную длину DC-кабеля.',
      solarCommissioningIncomplete: 'Для пусконаладки отдельно укажите часы измерений/испытаний и часы финальной настройки.',
      facadeInsulationThicknessMissing: 'Для теплоизоляции укажите проектную толщину — система не подставляет её автоматически.',
      facadeReinforcementMissing: 'Включено утепление, но армирующий слой не покрывает площадь теплоизоляции.',
      facadeFinishAreaExceedsFacade: 'Площадь финишной отделки превышает чистую площадь фасада. Проверьте, не посчитаны ли зоны дважды.',
      facadeRepairAreaExceedsFacade: 'Площадь локального ремонта превышает чистую площадь фасада.',
      paverSupplyDeficit: 'Заказанное количество брусчатки меньше площади укладки.',
      bordersMissingConcrete: 'Для выбранных бордюров не указан бетон основания или упора.',
      gravelSupplyBelowCompacted: 'Объём щебня к поставке меньше объёма в уплотнённом слое.',
      subgradeAreaBelowPaving: 'Площадь подготовленного основания меньше площади укладки.',
      finalCompactionBelowPaving: 'Финишное уплотнение не покрывает всю площадь укладки.',
      noFenestration: 'Добавьте хотя бы одно окно или дверь.',
      noFurniture: 'Укажите количество корпусов или погонные метры мебели.',
      interactiveRoofDrawingRequired: 'Геометрия кровли требует ручной проверки перед финальным предложением.',
      steepSlopeNoteworthy: 'Крутой уклон кровли требует ручной проверки.',
      snowGuardMissingLength: 'Включён снегозадержатель, но его длина не указана.',
      valleysMissingLength: 'Включены ендовы, но их длина не указана.',
      enabledModuleWithoutQuantity: 'Некоторые включённые работы не имеют количества и не попадут в смету.',
      postConstructionWithoutArea: 'Для послестроительной уборки необходимо указать площадь.',
      finishingModuleWithoutQuantity: 'Некоторые отделочные работы включены без площади или длины.',
      webPagesMissing: 'Для дизайна или frontend-разработки укажите число страниц.',
      networksMissingQuantity: 'Для выбранных сетевых работ не указано количество оборудования.',
      hardwareMissingQuantity: 'Для выбранных IT-работ не указано количество устройств.',
      optionalModuleWithoutQuantity: 'Включён дополнительный модуль без необходимого количества.',
      requiresManualReview: 'Параметры выходят за стандартный диапазон, нужна ручная проверка.',
    };
    return { ...warning, message: messages[warning.key] ?? 'Проверьте введённые параметры перед использованием сметы.' };
  }
}

import type { EstimateBlueprintConfig } from '../../prisma/estimates/estimate-blueprint-config.types';
import { translateBlueprintText, type BlueprintLocale } from '../../prisma/estimates/i18n/blueprint-text';
import { buildEstimatorPriceKey } from './estimator-pricing';

const tr = (value: string | undefined, locale: BlueprintLocale) =>
  value ? translateBlueprintText(value, locale) : value;

export function localizeBlueprint(
  config: EstimateBlueprintConfig,
  locale: BlueprintLocale,
): EstimateBlueprintConfig {
  return {
    ...config,
    siteTypes: config.siteTypes.map((item) => ({ ...item, label: tr(item.label, locale)! })),
    planPointTypes: config.planPointTypes.map((item) => ({ ...item, label: tr(item.label, locale)! })),
    workModules: config.workModules?.map((item) => ({
      ...item,
      label: tr(item.label, locale)!,
      helpText: tr(item.helpText, locale),
      section: tr(item.section, locale),
    })),
    customFields: config.customFields?.map((item) => ({
      ...item,
      label: locale === 'ru' && item.labelRu ? item.labelRu : tr(item.label, locale)!,
      helpText: locale === 'ru' && item.helpTextRu ? item.helpTextRu : tr(item.helpText, locale),
      section: locale === 'ru' && item.sectionRu ? item.sectionRu : tr(item.section, locale),
      placeholder: tr(item.placeholder, locale),
    })),
    diagnosticQuestions: config.diagnosticQuestions.map((item) => ({
      ...item,
      label: tr(item.label, locale)!,
    })),
    defaultStages: config.defaultStages.map((item) => ({
      ...item,
      name: tr(item.name, locale)!,
      description: tr(item.description, locale),
      checklist: item.checklist?.map((value) => tr(value, locale)!),
    })),
    pricingRules: config.pricingRules.map((item, index) => ({
      ...item,
      priceKey: buildEstimatorPriceKey(item, index),
      description: locale === 'ru' && item.descriptionRu ? item.descriptionRu : tr(item.description, locale)!,
    })),
    professionalProfile: config.professionalProfile
      ? {
          ...config.professionalProfile,
          summary: locale === 'ru'
            ? config.professionalProfile.summaryRu
            : config.professionalProfile.summary,
        }
      : undefined,
  };
}

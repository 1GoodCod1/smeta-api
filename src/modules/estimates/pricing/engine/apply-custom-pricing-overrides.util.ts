import type { BlueprintPricingRule, EstimateBlueprintConfig } from '../pricing.types';
import { isEstimateServiceCategorySlug } from '../../../../common/constants/estimate-category-slugs.constants';
import { CUSTOM_PRICING_KEYS, readOptionalPositiveNumber } from '../shared/pricing-shared.util';
import type { CustomPricingOverrideResult, MeasurementMap } from './pricing-engine.types';
import { buildItProjectPricingRules, readItProject } from '../category/it-hardware/it-hardware-project';
import { appendWebProjectPricing, readWebProject } from '../category/it-web/web-project';
import { buildConstructionProjectPricingRules, readConstructionProject } from '../category/constructii/construction-project';
import { appendRoofProjectPricing, readRoofProject } from '../category/roofing/roof-project';
import { appendWindowsDoorsProjectPricing, readWindowsDoorsProject } from '../category/windows-doors/windows-doors-project';
import { appendSolarProjectPricing, readSolarProject } from '../category/solar/solar-project';

function resolveCustomSqmStageCode(stages: Array<{ code: string }>): string {
  return (
    stages.find((stage) => stage.code === 'executie')?.code ??
    stages.find((stage) => stage.code === 'finisaj')?.code ??
    stages[0]?.code ??
    'executie'
  );
}

function resolveCustomLaborHoursStageCode(stages: Array<{ code: string }>): string {
  return (
    stages.find((stage) => stage.code === 'lucrari')?.code ??
    stages.find((stage) => stage.code === 'executie')?.code ??
    stages[0]?.code ??
    'executie'
  );
}

function applyCustomUnitPriceSqm(
  measurements: MeasurementMap,
  rules: BlueprintPricingRule[],
  stages: Array<{ code: string }>,
  categorySlug: string | null | undefined,
  customUnitPriceSqm: number,
): BlueprintPricingRule[] {
  const isServiceCategory = categorySlug != null && isEstimateServiceCategorySlug(categorySlug);
  const nextRules = [...rules];

  if (isServiceCategory) {
    const hourlyLaborRules = nextRules.filter((rule) => rule.unit === 'ore' && rule.kind === 'labor');
    if (hourlyLaborRules.length) {
      return nextRules.map((rule) =>
        rule.unit === 'ore' && rule.kind === 'labor'
          ? { ...rule, unitPrice: customUnitPriceSqm }
          : rule,
      );
    }
    return nextRules;
  }

  measurements.totalFloorArea ??=
    measurements.finishArea ?? measurements.cleanArea ?? measurements.tileFloorArea ?? 12;

  const sqmLaborRules = nextRules.filter((rule) => rule.unit === 'm²' && rule.kind === 'labor');
  if (sqmLaborRules.length) {
    return nextRules.map((rule) =>
      rule.unit === 'm²' && rule.kind === 'labor'
        ? { ...rule, unitPrice: customUnitPriceSqm }
        : rule,
    );
  }

  nextRules.push({
    stageCode: resolveCustomSqmStageCode(stages),
    description: 'Cost Lucrări personalizat / m²',
    unit: 'm²',
    qtyKey: 'totalFloorArea',
    unitPrice: customUnitPriceSqm,
    kind: 'labor',
  });

  return nextRules;
}

function applyCustomLaborHoursRule(
  config: EstimateBlueprintConfig,
  rules: BlueprintPricingRule[],
  stages: Array<{ code: string }>,
): BlueprintPricingRule[] {
  const laborHourRules = rules.filter((rule) => rule.qtyKey === 'laborHours');
  if (laborHourRules.length) {
    return rules;
  }

  return [
    ...rules,
    {
      stageCode: resolveCustomLaborHoursStageCode(stages),
      description: 'Cost Lucrări personalizat',
      unit: 'ore',
      qtyKey: 'laborHours',
      unitPrice: config.defaultLaborRate,
      kind: 'labor',
    },
  ];
}

export function applyCustomPricingOverrides(
  config: EstimateBlueprintConfig,
  measurements: MeasurementMap,
  diagnosticAnswers: Record<string, unknown> | null | undefined,
  rules: BlueprintPricingRule[],
  stages: Array<{ code: string }>,
  categorySlug?: string | null,
): CustomPricingOverrideResult {
  const estimatorOnly = config.estimatorOnlyPricing === true;
  const customUnitPriceSqm = estimatorOnly
    ? undefined
    : readOptionalPositiveNumber(diagnosticAnswers, CUSTOM_PRICING_KEYS.unitPriceSqm);
  let customDurationDays = readOptionalPositiveNumber(
    diagnosticAnswers,
    CUSTOM_PRICING_KEYS.durationDays,
  );
  const customLaborHours = estimatorOnly
    ? undefined
    : readOptionalPositiveNumber(diagnosticAnswers, CUSTOM_PRICING_KEYS.laborHours);
  const customLaborTotal = estimatorOnly
    ? undefined
    : readOptionalPositiveNumber(diagnosticAnswers, CUSTOM_PRICING_KEYS.laborTotal);

  const nextMeasurements = { ...measurements };
  let nextRules = [...rules];

  if (categorySlug === 'it-hardware') {
    const project = readItProject(diagnosticAnswers?.itProject);
    if (project) {
      // Structured IT rows replace the legacy catalogue completely.
      nextRules = buildItProjectPricingRules(nextMeasurements, project);
    }
  }
  if (categorySlug === 'it-web') {
    const project = readWebProject(diagnosticAnswers?.webProject);
    if (project) {
      nextRules = appendWebProjectPricing(nextMeasurements, nextRules, project);
      // The structured project is authoritative; do not reuse a hidden legacy
      // duration left in an older saved estimate.
      customDurationDays = project.totalDurationDays > 0 ? project.totalDurationDays : undefined;
    }
  }
  if (categorySlug === 'constructii') {
    const project = readConstructionProject(diagnosticAnswers?.constructionProject);
    if (project) {
      // Structured construction rows replace the legacy catalogue completely.
      nextRules = buildConstructionProjectPricingRules(nextMeasurements, project);
      customDurationDays = project.totalDurationDays > 0 ? project.totalDurationDays : undefined;
    }
  }
  if (categorySlug === 'acoperis') {
    const project = readRoofProject(diagnosticAnswers?.roofProject);
    if (project) {
      // Structured roof rows replace the legacy catalogue completely: every
      // quantity and final unit price is visible in the roof constructor.
      nextRules = appendRoofProjectPricing(nextMeasurements, project);
      customDurationDays = project.totalDurationDays > 0 ? project.totalDurationDays : undefined;
    }
  }
  if (categorySlug === 'okna-dveri') {
    const project = readWindowsDoorsProject(diagnosticAnswers?.windowsDoorsProject);
    if (project) {
      nextRules = appendWindowsDoorsProjectPricing(nextMeasurements, project);
      customDurationDays = project.totalDurationDays > 0 ? project.totalDurationDays : undefined;
    }
  }
  if (categorySlug === 'panouri-solare') {
    const project = readSolarProject(diagnosticAnswers?.solarProject);
    if (project) {
      // Structured solar rows are authoritative: equipment, installation,
      // routes, protection and services all carry explicit final prices.
      nextRules = appendSolarProjectPricing(nextMeasurements, project);
      customDurationDays = project.totalDurationDays > 0 ? project.totalDurationDays : undefined;
    }
  }

  if (customLaborHours) {
    nextMeasurements.laborHours = customLaborHours;
  }

  if (customUnitPriceSqm) {
    nextRules = applyCustomUnitPriceSqm(
      nextMeasurements,
      nextRules,
      stages,
      categorySlug,
      customUnitPriceSqm,
    );
  }

  if (customLaborHours) {
    nextRules = applyCustomLaborHoursRule(config, nextRules, stages);
  }

  return {
    measurements: nextMeasurements,
    rules: nextRules,
    customDurationDays,
    customLaborHours,
    customLaborTotal,
  };
}

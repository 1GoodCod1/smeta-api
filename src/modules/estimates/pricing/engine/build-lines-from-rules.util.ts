import type { BlueprintPricingRule } from '../pricing.types';
import { isPricingRuleActive, getDefaultEnabledWorkModules } from '../../utils/blueprint/work-modules.util';
import { round2 } from '../shared/pricing-shared.util';
import { buildRuleKey } from '../../utils/calculation/estimate-line-key.util';
import type {
  BuildLinesFromRulesOptions,
  MeasurementMap,
  PricingRuleLine,
} from './pricing-engine.types';

function formatScaffoldingRentalDescription(
  measurements: MeasurementMap,
  diagnostic: Record<string, unknown> | null | undefined,
): string {
  const scaffoldingArea = measurements.scaffoldingArea ?? measurements.facadeArea ?? 0;
  const duration = Number(diagnostic?.scaffoldingRentalDuration ?? 1);
  const period = String(diagnostic?.scaffoldingRentalPeriod ?? 'months').toLowerCase();

  let durationInMonths = duration;
  let label = 'luni';
  if (period === 'days') {
    durationInMonths = duration / 30;
    label = `zile (${round2(durationInMonths)} luni)`;
  } else if (period === 'weeks') {
    durationInMonths = (duration * 7) / 30;
    label = `săpt. (${round2(durationInMonths)} luni)`;
  } else {
    label = duration === 1 ? 'lună' : 'luni';
  }

  const formattedDuration = duration === 1 && period === 'months' ? '1 lună' : `${duration} ${label}`;
  return `Închiriere schelă (${scaffoldingArea} m² × ${formattedDuration})`;
}

export function buildLinesFromRules(
  rules: BlueprintPricingRule[],
  measurements: MeasurementMap,
  options?: BuildLinesFromRulesOptions,
): PricingRuleLine[] {
  const lines: PricingRuleLine[] = [];
  const laborMult = options?.laborMultiplier ?? 1;
  const materialMult = options?.materialMultiplier ?? 1;
  const includeMaterials = options?.includeMaterials ?? true;
  const config = options?.config;
  const hasWorkModules = Boolean(config?.workModules?.length);
  const enabledModules = hasWorkModules && config
    ? (options?.enabledWorkModules ?? getDefaultEnabledWorkModules(config))
    : undefined;
  const enabledModuleSet = enabledModules ? new Set(enabledModules) : undefined;

  for (const rule of rules) {
    if (!includeMaterials && (rule.kind ?? 'material') === 'material') {
      continue;
    }

    if (hasWorkModules && enabledModuleSet && config) {
      if (!isPricingRuleActive(rule, enabledModuleSet, measurements, config)) {
        continue;
      }
    }

    const rawQty = measurements[rule.qtyKey] ?? 0;
    if (rawQty <= 0) continue;

    const waste = rule.wastePct ? 1 + rule.wastePct / 100 : 1;
    // Waste is extra material actually bought, which only reads as a quantity for a
    // measured unit. On a countable one it would invoice "2.3 components", so there it
    // rides the unit price instead — the line total is the same either way.
    const countable = rule.unit === 'buc';
    const qty = round2(rawQty * (countable ? 1 : waste));
    const kind = rule.kind ?? 'material';
    const ruleLaborMult =
      kind === 'labor' && rule.laborUnitPriceMultiplierKey
        ? (measurements[rule.laborUnitPriceMultiplierKey] ?? 1)
        : 1;
    const ruleMaterialMult =
      kind === 'material' && rule.materialUnitPriceMultiplierKey
        ? (measurements[rule.materialUnitPriceMultiplierKey] ?? 1)
        : 1;
    const mult = kind === 'labor' ? laborMult * ruleLaborMult : materialMult * ruleMaterialMult;
    const unitPrice = round2(rule.unitPrice * mult * (countable ? waste : 1));
    const lineTotal = round2(qty * unitPrice);

    let description = rule.description;
    if (rule.qtyKey === 'scaffoldingRentalArea') {
      description = formatScaffoldingRentalDescription(measurements, options?.diagnostic);
    }

    lines.push({
      stageCode: rule.stageCode,
      ruleKey: rule.priceKey ?? buildRuleKey(rule.stageCode, rule.qtyKey),
      description,
      qty,
      unit: rule.unit,
      unitPrice,
      lineTotal,
      source: 'rule',
      kind,
      resourceType: rule.resourceType,
    });
  }

  return lines;
}

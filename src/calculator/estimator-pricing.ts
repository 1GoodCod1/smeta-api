import { BadRequestException } from '@nestjs/common';
import type { EstimateBlueprintConfig, BlueprintPricingRule } from '../../prisma/estimates/estimate-blueprint-config.types';
import { buildRuleKey } from '../modules/estimates/utils/calculation/estimate-line-key.util';

const MAX_PRICE = 100_000_000;
const MAX_PRICE_ENTRIES = 300;

export function buildEstimatorPriceKey(rule: BlueprintPricingRule, index: number): string {
  return `${buildRuleKey(rule.stageCode, rule.qtyKey)}#${rule.kind ?? 'material'}#${index}`;
}

export function applyEstimatorUnitPrices(
  config: EstimateBlueprintConfig,
  input: Record<string, unknown> | undefined,
): { rules: BlueprintPricingRule[]; submittedKeys: Set<string> } {
  const raw = input ?? {};
  if (Object.getPrototypeOf(raw) !== Object.prototype || Object.keys(raw).length > MAX_PRICE_ENTRIES) {
    throw new BadRequestException('Invalid estimator unit prices');
  }

  const allowedKeys = new Set(config.pricingRules.map(buildEstimatorPriceKey));
  const supplierKeys = new Set(config.professionalProfile?.supplierCostKeys ?? []);
  const normalized = new Map<string, number>();

  for (const [key, value] of Object.entries(raw)) {
    if (!allowedKeys.has(key)) throw new BadRequestException(`Unknown estimator price: ${key}`);
    const price = typeof value === 'number' ? value : Number.NaN;
    if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
      throw new BadRequestException(`Invalid estimator price: ${key}`);
    }
    normalized.set(key, Math.round(price * 100) / 100);
  }

  return {
    rules: config.pricingRules.map((rule, index) => {
      const priceKey = buildEstimatorPriceKey(rule, index);
      if (supplierKeys.has(rule.qtyKey)) return { ...rule, priceKey, unitPrice: 1 };
      return { ...rule, priceKey, unitPrice: normalized.get(priceKey) ?? 0 };
    }),
    submittedKeys: new Set(normalized.keys()),
  };
}

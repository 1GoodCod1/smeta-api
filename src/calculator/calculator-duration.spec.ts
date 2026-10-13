import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import { CalculatorService } from './calculator.service';

describe('CalculatorService delivery duration', () => {
  const buildInput = (customDurationDays?: number) => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const category = calculator.getCategory('santehnika', 'ru')!;
    const testingRule = category.config.pricingRules.find((rule) => rule.moduleKey === 'testing')!;
    const priceKey = testingRule.priceKey!;

    return {
      calculator,
      input: {
        categorySlug: 'santehnika',
        locale: 'ru' as const,
        diagnostic: {
          ...category.defaults,
          enabledWorkModules: ['testing'],
          ...(customDurationDays === undefined ? {} : { customDurationDays }),
        },
        unitPrices: { [priceKey]: 250 },
      },
    };
  };

  it('does not derive a delivery duration from blueprint stage defaults', () => {
    const { calculator, input } = buildInput();
    const result = calculator.calculate(input);

    expect(result.durationDays).toBeNull();
    expect(result.stages.length).toBeGreaterThan(0);
    expect(result.stages.every((stage) => stage.durationDays === null)).toBe(true);
  });

  it('uses only the total duration entered by the estimator', () => {
    const { calculator, input } = buildInput(6.5);
    const result = calculator.calculate(input);

    expect(result.durationDays).toBe(6.5);
    expect(result.stages.every((stage) => stage.durationDays === null)).toBe(true);
  });
});

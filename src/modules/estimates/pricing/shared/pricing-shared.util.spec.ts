import { distributeCurrencyAmount, distributeDurationDays } from './pricing-shared.util';

describe('pricing shared distribution helpers', () => {
  it('distributes a custom labor total without losing cents', () => {
    const amounts = distributeCurrencyAmount(100, 3);

    expect(amounts).toEqual([33.34, 33.33, 33.33]);
    expect(amounts.reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it('preserves the requested duration even when it is shorter than the stage count', () => {
    const stages = Array.from({ length: 5 }, (_, index) => ({
      id: `stage-${index + 1}`,
      durationDays: 1,
    }));
    const result = distributeDurationDays(2, stages);

    expect(result.reduce((sum, stage) => sum + stage.durationDays, 0)).toBe(2);
    expect(result.every((stage) => stage.durationDays >= 0)).toBe(true);
  });

  it('keeps fractional-day precision and the exact weighted total', () => {
    const result = distributeDurationDays(10.5, [
      { id: 'a', durationDays: 3 },
      { id: 'b', durationDays: 2 },
    ]);

    expect(result).toEqual([
      { id: 'a', durationDays: 6.3 },
      { id: 'b', durationDays: 4.2 },
    ]);
  });
});

import { CATEGORY_BLUEPRINTS } from '../../../../../prisma/estimates/estimate-blueprints/registry';
import { validateCustomFieldsAnswers } from './estimate-custom-fields-validation.util';

describe('estimate custom field validation', () => {
  const plumbing = CATEGORY_BLUEPRINTS.santehnika;

  it('rejects numeric strings that the measurement engine would otherwise ignore', () => {
    const result = validateCustomFieldsAnswers(plumbing, {
      enabledWorkModules: ['water_pipes'],
      waterConnectionCount: '2',
    });

    expect(result.ok).toBe(false);
    expect(result.fields?.waterConnectionCount).toBeDefined();
  });

  it('rejects fractional quantities for countable units', () => {
    const result = validateCustomFieldsAnswers(plumbing, {
      enabledWorkModules: ['water_pipes'],
      waterConnectionCount: 1.5,
    });

    expect(result.ok).toBe(false);
    expect(result.fields?.waterConnectionCount).toContain('întreg');
  });

  it('validates global custom pricing fields that are not blueprint fields', () => {
    const result = validateCustomFieldsAnswers(plumbing, {
      enabledWorkModules: [],
      customDurationDays: 4_000,
    });

    expect(result.ok).toBe(false);
    expect(result.fields?.customDurationDays).toBeDefined();
  });
});

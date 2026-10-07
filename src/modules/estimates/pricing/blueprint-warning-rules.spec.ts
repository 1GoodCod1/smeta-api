import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';

const STRING_EQ = /^(\w+)\s*===\s*'([^']+)'$/;
const COMPARISON = /^(\w+)\s*(>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)$/;

describe('blueprint warningRules (D-02)', () => {
  it('only uses expressions the evaluator can parse', () => {
    const broken: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      for (const field of config.customFields ?? []) {
        for (const rule of field.warningRules ?? []) {
          const when = rule.when.trim();
          if (!STRING_EQ.test(when) && !COMPARISON.test(when)) {
            broken.push(`${slug}.${field.key}: ${JSON.stringify(when)}`);
          }
        }
      }
    }

    expect(broken).toEqual([]);
  });

  it('references field keys that exist in the same blueprint', () => {
    const unknown: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const keys = new Set((config.customFields ?? []).map((f) => f.key));
      for (const field of config.customFields ?? []) {
        for (const rule of field.warningRules ?? []) {
          const match = STRING_EQ.exec(rule.when.trim()) ?? COMPARISON.exec(rule.when.trim());
          if (match && !keys.has(match[1])) {
            unknown.push(`${slug}.${field.key} -> ${match[1]}`);
          }
        }
      }
    }

    expect(unknown).toEqual([]);
  });
});

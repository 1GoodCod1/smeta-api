import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';
import { EstimatePricingEngine } from './pricing-engine.service';

const CATEGORY_DIR = join(__dirname, 'category');

/**
 * A pricing multiplier belongs on the unit price, never on the quantity: the quantity is
 * what the client is told they are buying. Baking a rate into it produced quotes like
 * "10.8 windows" for eight openings and "114 m of cable" for a 61 m run.
 *
 * There are no category exceptions: design quantities and pricing adjustments stay separate.
 */
const QUANTITY_MAY_CARRY_A_MULTIPLIER: string[] = [];

const derivationSourceBySlug = (() => {
  const registry = readFileSync(join(CATEGORY_DIR, 'category-measurement.registry.ts'), 'utf8');
  const fileByFn = new Map<string, string>();
  for (const m of registry.matchAll(/import\s*\{\s*(\w+)\s*\}\s*from\s*'\.\/([^']+)'/g)) {
    fileByFn.set(m[1], m[2]);
  }
  const bySlug = new Map<string, string>();
  for (const m of registry.matchAll(/slug:\s*'([^']+)',\s*deriveMeasurements:\s*(\w+)/g)) {
    const file = fileByFn.get(m[2]);
    if (file) bySlug.set(m[1], readFileSync(join(CATEGORY_DIR, `${file}.ts`), 'utf8'));
  }
  return bySlug;
})();

function assignmentOf(source: string, key: string): string | null {
  const match = source.match(new RegExp(String.raw`\.${key}\s*=\s*([\s\S]*?);`));
  return match ? match[1].replace(/\s+/g, ' ').trim() : null;
}

/** Follows `a = b` aliases so an indirect assignment is not missed. */
function resolvedAssignment(source: string, key: string): string | null {
  let rhs = assignmentOf(source, key);
  for (let hop = 0; rhs && hop < 3; hop++) {
    const alias = rhs.match(/^(?:measurements|m)\.(\w+)$/);
    if (!alias) break;
    const next = assignmentOf(source, alias[1]);
    if (!next) break;
    rhs = next;
  }
  return rhs;
}

describe('blueprint quantity honesty', () => {
  it('never derives a rule quantity by applying a pricing multiplier', () => {
    const offenders: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const source = derivationSourceBySlug.get(slug);
      if (!source) continue;

      const checked = new Set<string>();
      for (const rule of config.pricingRules) {
        if (checked.has(rule.qtyKey)) continue;
        checked.add(rule.qtyKey);
        if (QUANTITY_MAY_CARRY_A_MULTIPLIER.includes(`${slug}.${rule.qtyKey}`)) continue;

        const rhs = resolvedAssignment(source, rule.qtyKey);
        if (rhs && /Multiplier\b/.test(rhs)) offenders.push(`${slug}.${rule.qtyKey}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('never invoices a fraction of a countable thing', () => {
    // wastePct rides the unit price for `buc` rules, so the quantity stays whole.
    const fractional: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      for (const rule of config.pricingRules) {
        if (rule.unit !== 'buc' || !rule.wastePct) continue;
        const lines = new EstimatePricingEngine().buildLinesFromRules([rule], { [rule.qtyKey]: 3 }, {
          enabledWorkModules: (config.workModules ?? []).map((m) => m.key),
          config,
        });
        for (const line of lines) {
          if (!Number.isInteger(line.qty)) fractional.push(`${slug}.${rule.qtyKey} = ${line.qty}`);
        }
      }
    }

    expect(fractional).toEqual([]);
  });
});

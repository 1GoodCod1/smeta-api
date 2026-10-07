import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';

const CATEGORY_DIR = join(__dirname, 'category');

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

function derivationReads(slug: string, key: string): boolean {
  const source = derivationSourceBySlug.get(slug);
  if (!source) return false;
  return source.includes(`'${key}'`) || new RegExp(String.raw`\.${key}\b`).test(source);
}

type Blueprint = (typeof CATEGORY_BLUEPRINTS)[keyof typeof CATEGORY_BLUEPRINTS];

function defaultModules(config: Blueprint): Set<string> {
  return new Set((config.workModules ?? []).filter((m) => m.defaultEnabled).map((m) => m.key));
}

function modulesOwningField(config: Blueprint, key: string): string[] {
  return (config.workModules ?? [])
    .filter((m) => (m.fieldKeys ?? []).includes(key))
    .map((m) => m.key);
}

// Read by the calculation pipeline itself rather than by a category derivation.
const ENGINE_FIELDS: readonly string[] = ['materialIncluded'];

// Recorded on the estimate but priced at nothing. Adding to this list is a product
// decision: either the field earns a rule, or it is knowingly informational.
const INFORMATIONAL_FIELDS: readonly string[] = [
  'acoperis.coveringType',
  'acoperis.membraneType',
];

describe('blueprint field gating', () => {
  it('never shows a priced field whose rule cannot fire in the same module state', () => {
    const broken: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const enabled = defaultModules(config);

      for (const field of config.customFields ?? []) {
        const owners = modulesOwningField(config, field.key);
        const visible = owners.length === 0 || owners.some((m) => enabled.has(m));
        if (!visible) continue;

        const rules = config.pricingRules.filter((r) => r.qtyKey === field.key);
        if (!rules.length) continue;

        const anyRuleCanFire = rules.some((rule) => {
          if (rule.moduleKey && !enabled.has(rule.moduleKey)) return false;
          const gate = rule.enabledWhen?.moduleEnabled;
          if (gate && !enabled.has(gate)) return false;
          return true;
        });

        if (!anyRuleCanFire) {
          broken.push(`${slug}.${field.key}`);
        }
      }
    }

    expect(broken).toEqual([]);
  });

  it('keeps every field key referenced by a module defined in customFields', () => {
    const unknown: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const defined = new Set((config.customFields ?? []).map((f) => f.key));
      for (const module of config.workModules ?? []) {
        for (const key of module.fieldKeys ?? []) {
          if (!defined.has(key)) unknown.push(`${slug}.${module.key} → ${key}`);
        }
      }
    }

    expect(unknown).toEqual([]);
  });

  it('binds every stage to a module that actually claims it', () => {
    const inconsistent: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      for (const stage of config.defaultStages) {
        if (!stage.moduleKey) continue;
        const owner = (config.workModules ?? []).find((m) => m.key === stage.moduleKey);
        if (!owner) {
          inconsistent.push(`${slug}.${stage.code} → unknown module ${stage.moduleKey}`);
          continue;
        }
        if (!(owner.stageCodes ?? []).includes(stage.code)) {
          inconsistent.push(`${slug}.${stage.code} → ${stage.moduleKey} does not list it`);
        }
      }
    }

    expect(inconsistent).toEqual([]);
  });

  it('keeps the set of fields that drive no number explicitly declared', () => {
    const informational: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const consumed = new Set<string>();
      for (const rule of config.pricingRules) {
        for (const key of [
          rule.qtyKey,
          (rule as { laborUnitPriceMultiplierKey?: string }).laborUnitPriceMultiplierKey,
          (rule as { materialUnitPriceMultiplierKey?: string }).materialUnitPriceMultiplierKey,
        ]) {
          if (key) consumed.add(key);
        }
        for (const key of rule.enabledWhen?.anyQtyKeys ?? []) consumed.add(key);
      }
      for (const module of config.workModules ?? []) {
        for (const key of module.requiresQtyKeys ?? []) consumed.add(key);
      }

      // Field warningRules live on the fields themselves, so this covers gating too.
      const gating = JSON.stringify(config.customFields ?? []);

      for (const field of config.customFields ?? []) {
        if (consumed.has(field.key)) continue;
        if (ENGINE_FIELDS.includes(field.key)) continue;
        if (derivationReads(slug, field.key)) continue;
        if (gating.split(`"key":"${field.key}"`).join('').includes(field.key)) continue;
        informational.push(`${slug}.${field.key}`);
      }
    }

    expect(informational.sort()).toEqual([...INFORMATIONAL_FIELDS].sort());
  });
});

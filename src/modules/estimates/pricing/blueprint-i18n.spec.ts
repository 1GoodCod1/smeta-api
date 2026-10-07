import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';
import { translateBlueprintLine, translateBlueprintText } from '../../../../prisma/estimates/i18n/blueprint-text';
import { BLUEPRINT_RU } from '../../../../prisma/estimates/i18n/blueprint-ru';

function collect(pick: (config: (typeof CATEGORY_BLUEPRINTS)[keyof typeof CATEGORY_BLUEPRINTS]) => string[]) {
  const out = new Set<string>();
  for (const config of Object.values(CATEGORY_BLUEPRINTS)) {
    for (const value of pick(config)) if (value) out.add(value);
  }
  return out;
}

describe('blueprint i18n (I-04)', () => {
  it('translates every client-facing string that reaches the PDF', () => {
    const clientFacing = new Set([
      ...collect((c) => c.pricingRules.map((r) => r.description)),
      ...collect((c) => c.defaultStages.map((s) => s.name)),
    ]);

    const missing = [...clientFacing].filter((text) => !BLUEPRINT_RU[text]).sort();

    expect(missing).toEqual([]);
  });

  it('translates every label and hint shown in the wizard', () => {
    const uiStrings = new Set([
      ...collect((c) => (c.customFields ?? []).map((f) => f.label)),
      ...collect((c) => c.diagnosticQuestions.map((q) => q.label)),
      ...collect((c) => (c.workModules ?? []).map((m) => m.label)),
      ...collect((c) => (c.customFields ?? []).map((f) => f.section ?? '')),
      ...collect((c) => (c.workModules ?? []).map((m) => m.section ?? '')),
      ...collect((c) => (c.customFields ?? []).map((f) => f.helpText ?? '')),
      ...collect((c) => (c.workModules ?? []).map((m) => m.helpText ?? '')),
      ...collect((c) => c.defaultStages.map((s) => s.description ?? '')),
    ]);

    const missing = [...uiStrings].filter((text) => !BLUEPRINT_RU[text]).sort();

    expect(missing).toEqual([]);
  });

  it('falls back to the Romanian source for unknown text', () => {
    expect(translateBlueprintText('Ceva necunoscut', 'ru')).toBe('Ceva necunoscut');
    expect(translateBlueprintText('Acoperiș', 'ro')).toBe('Acoperiș');
  });

  it('translates both halves of a bracketed quote line', () => {
    expect(translateBlueprintLine('[Acoperiș] Jgheaburi metalice', 'ru')).toBe(
      '[Кровля] Металлические водостоки',
    );
    expect(translateBlueprintLine('[Acoperiș] Ceva necunoscut', 'ru')).toBe(
      '[Кровля] Ceva necunoscut',
    );
  });

  it('keeps blueprint source strings monolingual', () => {
    // Blueprints are authored in Romanian and translated by dictionary. A label carrying
    // both languages shows both to everyone, whichever language they picked.
    const cyrillic = /[Ѐ-ӿ]/;
    const bilingual: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const check = (where: string, text: unknown) => {
        if (typeof text === 'string' && cyrillic.test(text)) bilingual.push(`${slug}.${where}`);
      };
      for (const field of config.customFields ?? []) {
        check(`${field.key}.label`, field.label);
        check(`${field.key}.helpText`, field.helpText);
        check(`${field.key}.placeholder`, field.placeholder);
        for (const option of field.options ?? []) check(`${field.key}.option`, option);
      }
      for (const module of config.workModules ?? []) {
        check(`${module.key}.label`, module.label);
        check(`${module.key}.helpText`, module.helpText);
      }
      for (const stage of config.defaultStages) check(`${stage.code}.name`, stage.name);
      for (const rule of config.pricingRules) check(`${rule.qtyKey}.description`, rule.description);
    }

    expect(bilingual).toEqual([]);
  });
});

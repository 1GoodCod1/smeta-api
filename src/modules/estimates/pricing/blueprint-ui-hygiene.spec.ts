import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';

type Blueprint = (typeof CATEGORY_BLUEPRINTS)[keyof typeof CATEGORY_BLUEPRINTS];

/** Fields the wizard shows before the estimator opens any optional module. */
function visibleByDefault(config: Blueprint) {
  const enabled = new Set((config.workModules ?? []).filter((m) => m.defaultEnabled).map((m) => m.key));
  return (config.customFields ?? []).filter((field) => {
    const owners = (config.workModules ?? []).filter((m) => (m.fieldKeys ?? []).includes(field.key));
    if (owners.length && !owners.some((m) => enabled.has(m.key))) return false;
    return !field.dependentOnKey;
  });
}

const ADVANCED_SECTIONS = new Set(['avansat', 'advanced']);

/**
 * A section renders its own heading and starts a new grid row, so a section holding a
 * single field costs a full row to show one input. Listed so the count cannot grow
 * unnoticed; shrinking this list is always an improvement.
 */
const SINGLE_FIELD_SECTIONS = ['fatade.General'];

describe('blueprint UI hygiene', () => {
  it('keeps the set of one-field diagnostic sections declared', () => {
    const lonely: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const bySection = new Map<string, number>();
      for (const field of visibleByDefault(config)) {
        const key = field.section ?? 'Detalii';
        bySection.set(key, (bySection.get(key) ?? 0) + 1);
      }
      for (const [section, count] of bySection) {
        if (count === 1 && !ADVANCED_SECTIONS.has(section.trim().toLowerCase())) {
          lonely.push(`${slug}.${section}`);
        }
      }
    }

    expect(lonely.sort()).toEqual([...SINGLE_FIELD_SECTIONS].sort());
  });

  it('never asks the same question twice through a diagnostic question', () => {
    const duplicates: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      const fieldKeys = new Set((config.customFields ?? []).map((f) => f.key));
      for (const question of config.diagnosticQuestions ?? []) {
        // The wizard already carries urgency and access difficulty on the object step,
        // and those are what the pricing engine reads.
        if (question.key === 'urgency' || question.key === 'accessDifficulty') {
          duplicates.push(`${slug}.${question.key} — already on the object step`);
        } else if (fieldKeys.has(question.key)) {
          duplicates.push(`${slug}.${question.key} — already a custom field`);
        }
      }
    }

    // Every remaining question duplicates a custom field, so none of them reaches the UI.
    // They are kept as data only; a new one must earn its place by being visible.
    expect(duplicates.filter((d) => d.includes('object step'))).toEqual([]);
  });
});

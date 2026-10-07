import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';

/**
 * planPointTypes only reach the UI through the `plan` wizard step. These
 * categories declare point types they cannot show — either the step should be
 * enabled for them or the config should be dropped. Listed so the gap is
 * explicit and cannot grow silently (X-05).
 */
const KNOWN_PLAN_CONFIG_WITHOUT_STEP = [
  'elektrika',
  'santehnika',
];

describe('blueprint plan step consistency (X-05)', () => {
  it('does not add new categories with unreachable planPointTypes', () => {
    const unreachable = Object.entries(CATEGORY_BLUEPRINTS)
      .filter(
        ([, config]) =>
          !config.wizardSteps.includes('plan') && (config.planPointTypes?.length ?? 0) > 0,
      )
      .map(([slug]) => slug)
      .sort();

    expect(unreachable).toEqual(KNOWN_PLAN_CONFIG_WITHOUT_STEP);
  });

  /**
   * lucrari-finisaj drives the plan through rooms alone: the indoor context maps
   * room area to finishArea/cleanArea and wall height straight into diagnostic,
   * so it needs no point types.
   */
  const ROOMS_ONLY_PLAN = ['lucrari-finisaj'];

  it('every category with a plan step either defines point types or is rooms-only', () => {
    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      if (!config.wizardSteps.includes('plan')) continue;
      if (ROOMS_ONLY_PLAN.includes(slug)) {
        expect([slug, config.planPointTypes.length]).toEqual([slug, 0]);
        continue;
      }
      expect([slug, config.planPointTypes.length > 0]).toEqual([slug, true]);
    }
  });
});

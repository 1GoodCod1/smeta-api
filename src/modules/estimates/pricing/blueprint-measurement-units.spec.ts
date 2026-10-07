import { CATEGORY_BLUEPRINTS } from '../../../../prisma/estimates/estimate-blueprints/registry';
import { guessUnit } from '../estimate.constants';

/**
 * Stored measurements carry a guessed unit and reach the client through the line
 * explanations in the portal. When the guess disagrees with the unit the rule prints on
 * the estimate line, the same number is labelled two different ways — 480 m of cable was
 * shown as "480 buc".
 */
describe('measurement units', () => {
  it('guesses the same unit the pricing rule prints', () => {
    const mismatches: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      for (const rule of config.pricingRules) {
        if (!rule.unit) continue;
        const guessed = guessUnit(rule.qtyKey);
        if (guessed !== rule.unit) {
          mismatches.push(`${slug}.${rule.qtyKey}: rule ${rule.unit} vs trace ${guessed}`);
        }
      }
    }

    expect(mismatches).toEqual([]);
  });

  it('reads the common key shapes', () => {
    expect(guessUnit('networkCableM')).toBe('m');
    expect(guessUnit('wallChasingM')).toBe('m');
    expect(guessUnit('foundationConcreteM3')).toBe('m³');
    expect(guessUnit('insulationVolumeM3')).toBe('m³');
    expect(guessUnit('protectionMembraneM2')).toBe('m²');
    expect(guessUnit('roofArea')).toBe('m²');
    expect(guessUnit('demolitionHours')).toBe('ore');
    expect(guessUnit('batteryCapacity')).toBe('kWh');
    expect(guessUnit('socketCount')).toBe('buc');
    expect(guessUnit('rebarKg')).toBe('kg');
  });

  it('keeps semantic units correct in the audited categories', () => {
    const audited = new Set(['santehnika', 'elektrika', 'clima', 'lucrari-finisaj', 'acoperis']);
    const mismatches: string[] = [];

    for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
      if (!audited.has(slug)) continue;

      for (const rule of config.pricingRules) {
        const key = rule.qtyKey;
        let expected: string | undefined;
        if (/Cost$/.test(key)) expected = 'MDL';
        else if (/M3$/.test(key)) expected = 'm³';
        else if (/Area|M2/.test(key)) expected = 'm²';
        else if (/LengthM|TotalM$|CableM$|ChasingM$/.test(key)) expected = 'm';
        else if (/Count$|Points$|Qty$/.test(key)) expected = 'buc';

        if (expected && rule.unit !== expected) {
          mismatches.push(`${slug}.${key}: expected ${expected}, got ${rule.unit}`);
        }
      }
    }

    expect(mismatches).toEqual([]);
  });
});

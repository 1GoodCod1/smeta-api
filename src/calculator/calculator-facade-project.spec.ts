import { CalculatorService } from './calculator.service';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';

function zone(id: string, name: string, type: string, lengthM: number, openingsAreaM2: number, netAreaM2: number) {
  return {
    id, name, type, lengthM, heightM: 6, openingsAreaM2, grossAreaM2: lengthM * 6, netAreaM2,
    geometryMode: 'dimensions', insulationThicknessCm: 10, dowelQty: 0,
    works: [{ id: `insulation-${id}`, type: 'insulation', quantity: netAreaM2, note: '' }],
  };
}

describe('CalculatorService structured facade project', () => {
  const calculator = new CalculatorService(new EstimatePricingEngine());

  it('does not report a missing net area when zone geometry already has one', () => {
    const result = calculator.calculate({
      categorySlug: 'fatade',
      locale: 'ro',
      diagnostic: {
        facadeProject: {
          version: 1, mode: 'professional', objectType: 'house', workType: 'renovation', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
          fastenerMode: 'project', projectDowelQty: 1220,
          zones: [
            zone('n', 'Nord', 'north', 12, 13.5, 58.5),
            zone('s', 'Sud', 'south', 12, 17.2, 54.8),
            zone('e', 'Est', 'east', 9, 8.4, 45.6),
            zone('w', 'Vest', 'west', 9, 10.8, 43.2),
          ],
        },
        enabledWorkModules: ['insulation'],
      },
      unitPrices: {},
    });

    expect(result.quality.missingFields).not.toContain('Suprafață netă fațadă');
    expect(result.quality.supplierQuotesMissing).toBe(false);
    const lines = result.stages.flatMap((stage) => stage.lines);
    expect(lines.find((line) => line.ruleKey.includes('dowelQty'))?.qty).toBe(1220);
    expect(lines.find((line) => line.ruleKey.includes('insulationVolumeM3'))?.qty).toBe(20.21);
  });

  it('classifies special materials, scaffolding and disposal separately', () => {
    const result = calculator.calculate({
      categorySlug: 'fatade',
      locale: 'ru',
      diagnostic: {
        facadeProject: {
          version: 1, mode: 'simple', objectType: 'house', workType: 'renovation', locality: 'Chișinău', outsideCityKm: 0, handoverIncluded: false,
          zones: [zone('n', 'Nord', 'north', 12, 13.5, 58.5)],
        },
        enabledWorkModules: ['insulation', 'scaffolding', 'facade_demolition'],
        facadeSystemQuoteCost: 8500,
        scaffoldingTransportCost: 1000,
        facadeDisposalCost: 500,
      },
      unitPrices: {},
    });
    const lines = result.stages.flatMap((stage) => stage.lines);
    expect(lines.find((line) => line.qty === 8500)?.resourceType).toBe('material');
    expect(lines.find((line) => line.qty === 1000)?.resourceType).toBe('equipment');
    expect(lines.find((line) => line.qty === 500)?.resourceType).toBe('subcontract');
    expect(result.resourceTotals.material).toBeGreaterThanOrEqual(8500);
    expect(result.resourceTotals.equipment).toBe(1000);
    expect(result.resourceTotals.subcontract).toBe(500);
    expect(result.totals.subtotal).toBeGreaterThanOrEqual(10000);
  });

  it('returns a facade project summary for structured projects', () => {
    const result = calculator.calculate({
      categorySlug: 'fatade',
      locale: 'ru',
      diagnostic: {
        facadeProject: {
          version: 1, mode: 'professional', objectType: 'house', workType: 'painting', locality: 'Chișinău', outsideCityKm: 12, handoverIncluded: true,
          zones: [{ ...zone('n', 'Nord', 'north', 6, 6, 18), heightM: 4 }],
        },
        enabledWorkModules: ['painting', 'preparation', 'handover'],
      },
      unitPrices: {},
    });

    expect(result.projectSummary).toMatchObject({
      type: 'facade',
      workType: 'painting',
      zoneCount: 1,
      netAreaM2: 18,
      handoverIncluded: true,
      outsideCityKm: 12,
    });
  });
});

import { CalculatorService } from './calculator.service';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import { pavajBlueprint } from '../../prisma/estimates/estimate-blueprints/categories/pavaj.blueprint';
import { buildEstimatorPriceKey } from './estimator-pricing';

function project() {
  return {
    version: 1,
    title: 'Curte test',
    location: 'Chișinău',
    workType: 'replacement',
    measurementStatus: 'available',
    specificationStatus: 'available',
    drainagePlanStatus: 'available',
    permitStatus: 'not_required',
    materialCertificatesIncluded: true,
    hiddenWorksRecordsIncluded: true,
    photoRecordsIncluded: true,
    handoverIncluded: true,
    zones: [{
      id: 'zone-1', name: 'Alee', usage: 'pedestrian', areaSource: 'measurement',
      enabledModules: ['paving', 'compaction'],
      quantities: { pavementAreaM2: 40, paverSupplyAreaM2: 38, paverCutLengthM: 8, jointSandAreaM2: 40, finalCompactionAreaM2: 40, cleaningAreaM2: 40, handoverHours: 2 },
      paverType: 'beton vibropresat', thicknessMm: 60, quantitySource: 'releveu',
    }],
  };
}

describe('CalculatorService structured paving project', () => {
  it('prices only structured zone quantities and ignores stale legacy values', () => {
    const unitPrices = Object.fromEntries(pavajBlueprint.pricingRules.map((rule, index) => [buildEstimatorPriceKey(rule, index), 10]));
    const result = new CalculatorService(new EstimatePricingEngine()).calculate({
      categorySlug: 'pavaj', locale: 'ru',
      diagnostic: { pavingProject: project(), enabledWorkModules: ['removal'], pavementAreaM2: 999, oldPavingRemovalAreaM2: 999 },
      unitPrices,
    });
    const lines = result.stages.flatMap((stage) => stage.lines);

    expect(lines.some((line) => line.qty === 999)).toBe(false);
    expect(lines.some((line) => line.ruleKey.includes('pavementAreaM2') && line.qty === 40)).toBe(true);
    expect(lines.some((line) => line.ruleKey.includes('oldPavingRemovalAreaM2'))).toBe(false);
    expect(result.warnings.map((warning) => warning.key)).toContain('paverSupplyDeficit');
    expect(result.pricing.complete).toBe(true);
    expect(result.quality.supplierQuotesMissing).toBe(false);
    expect(result.projectSummary).toMatchObject({ type: 'paving', zoneCount: 1, pavementAreaM2: 40, workType: 'replacement' });
  });
});

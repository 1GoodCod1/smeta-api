import { CalculatorService } from '../calculator/calculator.service';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import { EstimatePdfService } from './estimate-pdf.service';

describe('EstimatePdfService', () => {
  it('builds a real PDF with Cyrillic-ready embedded fonts', async () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const category = calculator.getCategory('constructii', 'ru');
    expect(category).not.toBeNull();

    const result = calculator.calculate({
      categorySlug: 'constructii',
      locale: 'ru',
      diagnostic: { ...category!.defaults, materialIncluded: true },
      plan2d: { rooms: [], points: [] },
      marginPct: 12,
      riskReservePct: 5,
      vatRate: 20,
      accessDifficulty: 'easy',
      urgency: 'normal',
      siteFloor: 0,
    });

    const logo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP8EKTPwMDAxAAGABI3AXUK+U74AAAAAElFTkSuQmCC', 'base64');
    const pdf = await new EstimatePdfService().build(result, 'ru', { companyName: 'Test Company', logo }, 'Бизнес-центр Nord');

    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(20_000);
    expect(pdf.toString('latin1')).toContain('/Type /Page');
  });

  it('renders every public category without corrupt output', async () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const pdfService = new EstimatePdfService();

    for (const summary of calculator.listCategories('ru')) {
      const category = calculator.getCategory(summary.slug, 'ru');
      expect(category).not.toBeNull();
      const result = calculator.calculate({
        categorySlug: summary.slug,
        locale: 'ru',
        diagnostic: { ...category!.defaults, materialIncluded: true },
        plan2d: { rooms: [], points: [] },
      });

      const pdf = await pdfService.build(result, 'ru');
      expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(pdf.length).toBeGreaterThan(15_000);
    }
  });
});
